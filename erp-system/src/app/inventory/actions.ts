"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { z } from "zod";
import { prisma } from "@/lib/db";
import { requireRole } from "@/lib/rbac";
import { audit } from "@/lib/audit";
import { Role } from "@/lib/enums";
import { type FormState, zodFieldErrors, str, num, optStr } from "@/lib/form";

const schema = z.object({
  id: z.string().min(1),
  onHandQty: z.number().min(0, "Cannot be negative"),
  allocatedQty: z.number().min(0, "Cannot be negative"),
  safetyStockQty: z.number().min(0, "Cannot be negative"),
  reorderPoint: z.number().min(0).nullable(),
  location: z.string().min(1).max(40),
});

export async function saveInventory(
  _prev: FormState,
  formData: FormData,
): Promise<FormState> {
  const actor = await requireRole(Role.ADMIN, Role.PLANNER);

  const reorderRaw = optStr(formData.get("reorderPoint"));
  const parsed = schema.safeParse({
    id: str(formData.get("id")),
    onHandQty: num(formData.get("onHandQty")),
    allocatedQty: num(formData.get("allocatedQty")),
    safetyStockQty: num(formData.get("safetyStockQty")),
    reorderPoint: reorderRaw === null ? null : Number(reorderRaw),
    location: str(formData.get("location")) || "MAIN",
  });
  if (!parsed.success) return { fieldErrors: zodFieldErrors(parsed.error) };
  const { id, ...data } = parsed.data;

  const before = await prisma.inventory.findUnique({ where: { id }, include: { part: true } });
  if (!before) return { error: "Inventory record not found" };

  await prisma.inventory.update({ where: { id }, data });
  await audit({
    actor,
    action: "INVENTORY_ADJUST",
    entityType: "Inventory",
    entityId: id,
    summary: `Adjusted inventory for ${before.part.partNumber}`,
    metadata: { before: { onHand: before.onHandQty, safety: before.safetyStockQty }, after: data },
  });

  revalidatePath("/inventory");
  redirect("/inventory");
}
