"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { z } from "zod";
import { prisma } from "@/lib/db";
import { requireRole } from "@/lib/rbac";
import { audit } from "@/lib/audit";
import { Role } from "@/lib/enums";
import {
  type FormState,
  zodFieldErrors,
  str,
  optStr,
  num,
  bool,
} from "@/lib/form";

const schema = z.object({
  id: z.string().optional(),
  partId: z.string().min(1, "Part is required"),
  supplierId: z.string().min(1, "Supplier is required"),
  unitPrice: z.number().min(0, "Must be ≥ 0"),
  currency: z.string().min(1).max(3),
  minOrderQty: z.number().min(0, "Must be ≥ 0"),
  leadTimeDays: z.number().int().min(0).max(365),
  isPreferred: z.boolean(),
});

export async function savePartSupplier(
  _prev: FormState,
  formData: FormData,
): Promise<FormState> {
  const actor = await requireRole(Role.ADMIN, Role.PURCHASING);

  const parsed = schema.safeParse({
    id: optStr(formData.get("id")) ?? undefined,
    partId: str(formData.get("partId")),
    supplierId: str(formData.get("supplierId")),
    unitPrice: num(formData.get("unitPrice")),
    currency: (str(formData.get("currency")) || "USD").toUpperCase(),
    minOrderQty: num(formData.get("minOrderQty")),
    leadTimeDays: num(formData.get("leadTimeDays")),
    isPreferred: bool(formData.get("isPreferred")),
  });
  if (!parsed.success) return { fieldErrors: zodFieldErrors(parsed.error) };
  const { id, ...data } = parsed.data;

  // One mapping per (part, supplier).
  const dupe = await prisma.partSupplier.findUnique({
    where: { partId_supplierId: { partId: data.partId, supplierId: data.supplierId } },
  });
  if (dupe && dupe.id !== id) {
    return { error: "A mapping for this part and supplier already exists." };
  }

  // Enforce a single preferred supplier per part.
  if (data.isPreferred) {
    await prisma.partSupplier.updateMany({
      where: { partId: data.partId, NOT: id ? { id } : undefined },
      data: { isPreferred: false },
    });
  }

  if (id) {
    await prisma.partSupplier.update({ where: { id }, data });
    await audit({ actor, action: "PARTSUPPLIER_UPDATE", entityType: "PartSupplier", entityId: id, summary: "Updated part–supplier mapping" });
  } else {
    const c = await prisma.partSupplier.create({ data });
    await audit({ actor, action: "PARTSUPPLIER_CREATE", entityType: "PartSupplier", entityId: c.id, summary: "Created part–supplier mapping" });
  }

  revalidatePath("/part-suppliers");
  redirect("/part-suppliers");
}

export async function deletePartSupplier(formData: FormData): Promise<void> {
  await requireRole(Role.ADMIN, Role.PURCHASING);
  const id = str(formData.get("id"));
  if (id) {
    await prisma.partSupplier.delete({ where: { id } });
    revalidatePath("/part-suppliers");
  }
}
