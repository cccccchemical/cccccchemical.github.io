"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { prisma } from "@/lib/db";
import { requireRole } from "@/lib/rbac";
import { audit } from "@/lib/audit";
import { notifyPurchasing } from "@/lib/notify";
import { Role, PoStatus } from "@/lib/enums";
import { str } from "@/lib/form";

/** Issue a DRAFT PO to its supplier. */
export async function issuePO(formData: FormData): Promise<void> {
  const actor = await requireRole(Role.ADMIN, Role.PURCHASING);
  const id = str(formData.get("id"));
  const po = await prisma.purchaseOrder.findUnique({ where: { id }, include: { supplier: true } });
  if (!po || po.status !== PoStatus.DRAFT) return;

  await prisma.purchaseOrder.update({
    where: { id },
    data: { status: PoStatus.ISSUED, issuedDate: new Date() },
  });
  await audit({ actor, action: "PO_ISSUE", entityType: "PurchaseOrder", entityId: id, summary: `Issued ${po.poNumber} to ${po.supplier.name}` });
  await notifyPurchasing(`PO ${po.poNumber} issued`, `Purchase order ${po.poNumber} was issued to ${po.supplier.name}.`);

  revalidatePath("/purchase-orders");
  revalidatePath(`/purchase-orders/${id}`);
}

/** Close a fully-received (or finished) PO. */
export async function closePO(formData: FormData): Promise<void> {
  const actor = await requireRole(Role.ADMIN, Role.PURCHASING);
  const id = str(formData.get("id"));
  const po = await prisma.purchaseOrder.findUnique({ where: { id } });
  if (!po) return;
  await prisma.purchaseOrder.update({ where: { id }, data: { status: PoStatus.CLOSED } });
  await audit({ actor, action: "PO_CLOSE", entityType: "PurchaseOrder", entityId: id, summary: `Closed ${po.poNumber}` });
  revalidatePath("/purchase-orders");
  revalidatePath(`/purchase-orders/${id}`);
}

/** Delete a DRAFT PO (only drafts can be removed). */
export async function deleteDraftPO(formData: FormData): Promise<void> {
  const actor = await requireRole(Role.ADMIN, Role.PURCHASING);
  const id = str(formData.get("id"));
  const po = await prisma.purchaseOrder.findUnique({ where: { id } });
  if (!po || po.status !== PoStatus.DRAFT) return;
  await prisma.purchaseOrder.delete({ where: { id } });
  await audit({ actor, action: "PO_DELETE", entityType: "PurchaseOrder", entityId: id, summary: `Deleted draft ${po.poNumber}` });
  revalidatePath("/purchase-orders");
  redirect("/purchase-orders");
}
