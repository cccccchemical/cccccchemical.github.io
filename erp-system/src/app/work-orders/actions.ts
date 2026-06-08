"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { z } from "zod";
import { prisma } from "@/lib/db";
import { requireRole } from "@/lib/rbac";
import { audit } from "@/lib/audit";
import { Role, WorkOrderStatus } from "@/lib/enums";
import { type FormState, zodFieldErrors, str, num } from "@/lib/form";

const createSchema = z.object({
  partId: z.string().min(1, "Part is required"),
  quantity: z.number().positive("Quantity must be > 0"),
});

export async function createWorkOrder(
  _prev: FormState,
  formData: FormData,
): Promise<FormState> {
  const actor = await requireRole(Role.ADMIN, Role.PLANNER);
  const parsed = createSchema.safeParse({
    partId: str(formData.get("partId")),
    quantity: num(formData.get("quantity")),
  });
  if (!parsed.success) return { fieldErrors: zodFieldErrors(parsed.error) };

  const stamp = new Date().toISOString().slice(0, 10).replace(/-/g, "");
  const seq = (await prisma.workOrder.count()) + 1;
  const woNumber = `WO-${stamp}-${seq.toString().padStart(4, "0")}`;

  const wo = await prisma.workOrder.create({
    data: { woNumber, partId: parsed.data.partId, quantity: parsed.data.quantity, status: WorkOrderStatus.PLANNED },
  });
  await audit({ actor, action: "WO_CREATE", entityType: "WorkOrder", entityId: wo.id, summary: `Created work order ${woNumber}` });

  revalidatePath("/work-orders");
  redirect("/work-orders");
}

const FLOW: Record<string, string> = {
  PLANNED: WorkOrderStatus.RELEASED,
  RELEASED: WorkOrderStatus.IN_PROGRESS,
  IN_PROGRESS: WorkOrderStatus.COMPLETED,
};

/** Advance a work order to the next status; backflush on completion. */
export async function advanceWorkOrder(formData: FormData): Promise<void> {
  const actor = await requireRole(Role.ADMIN, Role.PLANNER);
  const id = str(formData.get("id"));
  const wo = await prisma.workOrder.findUnique({ where: { id }, include: { part: true } });
  if (!wo) return;

  const next = FLOW[wo.status];
  if (!next) return;

  if (next === WorkOrderStatus.IN_PROGRESS) {
    await prisma.workOrder.update({ where: { id }, data: { status: next, startTime: new Date() } });
  } else if (next === WorkOrderStatus.COMPLETED) {
    await completeWithBackflush(id);
    await audit({ actor, action: "WO_COMPLETE", entityType: "WorkOrder", entityId: id, summary: `Completed ${wo.woNumber} (backflushed)` });
    revalidatePath("/inventory");
  } else {
    await prisma.workOrder.update({ where: { id }, data: { status: next } });
  }

  await audit({ actor, action: "WO_ADVANCE", entityType: "WorkOrder", entityId: id, summary: `${wo.woNumber}: ${wo.status} → ${next}` });
  revalidatePath("/work-orders");
}

/**
 * Complete a work order and backflush: decrement each direct BOM component's
 * on-hand by quantityPer*(1+scrap)*qty, and increment the produced part's
 * on-hand by qty. Single transaction.
 */
async function completeWithBackflush(workOrderId: string): Promise<void> {
  const wo = await prisma.workOrder.findUnique({ where: { id: workOrderId } });
  if (!wo) return;

  const components = await prisma.bomLine.findMany({ where: { parentPartId: wo.partId } });

  await prisma.$transaction(async (tx) => {
    for (const c of components) {
      const consume = wo.quantity * c.quantityPer * (1 + c.scrapFactor);
      await tx.inventory.upsert({
        where: { partId: c.childPartId },
        update: { onHandQty: { decrement: consume } },
        create: { partId: c.childPartId, onHandQty: -consume },
      });
    }
    await tx.inventory.upsert({
      where: { partId: wo.partId },
      update: { onHandQty: { increment: wo.quantity } },
      create: { partId: wo.partId, onHandQty: wo.quantity },
    });
    await tx.workOrder.update({
      where: { id: workOrderId },
      data: { status: WorkOrderStatus.COMPLETED, endTime: new Date() },
    });
  });
}

export async function cancelWorkOrder(formData: FormData): Promise<void> {
  const actor = await requireRole(Role.ADMIN, Role.PLANNER);
  const id = str(formData.get("id"));
  const wo = await prisma.workOrder.findUnique({ where: { id } });
  if (!wo || wo.status === WorkOrderStatus.COMPLETED) return;
  await prisma.workOrder.update({ where: { id }, data: { status: WorkOrderStatus.CANCELLED } });
  await audit({ actor, action: "WO_CANCEL", entityType: "WorkOrder", entityId: id, summary: `Cancelled ${wo.woNumber}` });
  revalidatePath("/work-orders");
}
