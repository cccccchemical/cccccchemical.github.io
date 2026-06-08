"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { prisma } from "@/lib/db";
import { requireRole } from "@/lib/rbac";
import { audit } from "@/lib/audit";
import { Role, PoStatus } from "@/lib/enums";
import { type FormState, zodFieldErrors, str, num } from "@/lib/form";

const schema = z.object({
  poLineId: z.string().min(1),
  receivedQty: z.number().positive("Quantity must be > 0"),
});

/**
 * Record a goods receipt against a PO line: create the receipt, increment the
 * line's receivedQty and the part's on-hand inventory, then recompute PO
 * status (PARTIALLY_RECEIVED / RECEIVED). All in one transaction.
 */
export async function receiveLine(
  _prev: FormState,
  formData: FormData,
): Promise<FormState> {
  const actor = await requireRole(Role.ADMIN, Role.PURCHASING, Role.PLANNER);

  const parsed = schema.safeParse({
    poLineId: str(formData.get("poLineId")),
    receivedQty: num(formData.get("receivedQty")),
  });
  if (!parsed.success) return { fieldErrors: zodFieldErrors(parsed.error) };
  const { poLineId, receivedQty } = parsed.data;

  const line = await prisma.purchaseOrderLine.findUnique({
    where: { id: poLineId },
    include: { po: true, part: true },
  });
  if (!line) return { error: "PO line not found." };

  await prisma.$transaction(async (tx) => {
    await tx.goodsReceipt.create({
      data: { poLineId, receivedQty, receivedBy: actor.name },
    });
    await tx.purchaseOrderLine.update({
      where: { id: poLineId },
      data: { receivedQty: { increment: receivedQty } },
    });
    // Increment on-hand inventory (create the record if missing).
    await tx.inventory.upsert({
      where: { partId: line.partId },
      update: { onHandQty: { increment: receivedQty } },
      create: { partId: line.partId, onHandQty: receivedQty },
    });

    // Recompute PO status across all its lines.
    const lines = await tx.purchaseOrderLine.findMany({ where: { poId: line.poId } });
    const allReceived = lines.every((l) => l.receivedQty >= l.orderQty);
    const anyReceived = lines.some((l) => l.receivedQty > 0);
    const status = allReceived
      ? PoStatus.RECEIVED
      : anyReceived
        ? PoStatus.PARTIALLY_RECEIVED
        : line.po.status;
    await tx.purchaseOrder.update({ where: { id: line.poId }, data: { status } });
  });

  await audit({
    actor,
    action: "RECEIPT_RECORD",
    entityType: "PurchaseOrderLine",
    entityId: poLineId,
    summary: `Received ${receivedQty} of ${line.part.partNumber} on ${line.po.poNumber}`,
  });

  revalidatePath(`/receiving/${line.poId}`);
  revalidatePath("/receiving");
  revalidatePath("/inventory");
  return {};
}
