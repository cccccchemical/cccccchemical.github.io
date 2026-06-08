"use server";

import { revalidatePath } from "next/cache";
import { prisma } from "@/lib/db";
import { requireSupplier } from "@/lib/rbac";
import { audit } from "@/lib/audit";
import { notifyPurchasing } from "@/lib/notify";
import { PoStatus } from "@/lib/enums";
import { str, optStr } from "@/lib/form";

/**
 * Load a PO by qrToken, enforcing that the current supplier owns it.
 * Returns null if not found or not owned (callers treat both as "no access").
 */
async function ownedPo(qrToken: string, supplierId: string) {
  const po = await prisma.purchaseOrder.findUnique({ where: { qrToken } });
  if (!po || po.supplierId !== supplierId) return null;
  return po;
}

export async function confirmOrder(formData: FormData): Promise<void> {
  const user = await requireSupplier();
  const qrToken = str(formData.get("qrToken"));
  const shipDateRaw = optStr(formData.get("shipDate"));

  const po = await ownedPo(qrToken, user.supplierId!);
  if (!po || (po.status !== PoStatus.ISSUED && po.status !== PoStatus.CONFIRMED)) return;

  await prisma.purchaseOrder.update({
    where: { id: po.id },
    data: {
      status: PoStatus.CONFIRMED,
      confirmedAt: new Date(),
      supplierShipDate: shipDateRaw ? new Date(shipDateRaw) : po.supplierShipDate,
    },
  });
  await audit({ actor: user, action: "PO_CONFIRM", entityType: "PurchaseOrder", entityId: po.id, summary: `Supplier confirmed ${po.poNumber}` });
  await notifyPurchasing(`PO ${po.poNumber} confirmed`, `Supplier confirmed ${po.poNumber}${shipDateRaw ? `, expected ship ${shipDateRaw}` : ""}.`);

  revalidatePath(`/supplier/po/${qrToken}`);
}

export async function markShipped(formData: FormData): Promise<void> {
  const user = await requireSupplier();
  const qrToken = str(formData.get("qrToken"));

  const po = await ownedPo(qrToken, user.supplierId!);
  if (!po || po.status !== PoStatus.CONFIRMED) return;

  await prisma.purchaseOrder.update({
    where: { id: po.id },
    data: { supplierShipDate: po.supplierShipDate ?? new Date() },
  });
  await audit({ actor: user, action: "PO_SHIP", entityType: "PurchaseOrder", entityId: po.id, summary: `Supplier marked ${po.poNumber} shipped` });
  await notifyPurchasing(`PO ${po.poNumber} shipped`, `Supplier marked ${po.poNumber} as shipped.`);

  revalidatePath(`/supplier/po/${qrToken}`);
}
