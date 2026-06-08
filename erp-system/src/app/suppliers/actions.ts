"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { z } from "zod";
import { prisma } from "@/lib/db";
import { requireRole } from "@/lib/rbac";
import { audit } from "@/lib/audit";
import { Role, ALL_PAYMENT_TERMS } from "@/lib/enums";
import {
  type FormState,
  zodFieldErrors,
  str,
  optStr,
  num,
} from "@/lib/form";

const schema = z.object({
  id: z.string().optional(),
  code: z.string().min(1, "Code is required").max(20),
  name: z.string().min(1, "Name is required").max(120),
  contact: z.string().max(120).nullable(),
  email: z.string().email("Invalid email").nullable().or(z.literal(null)),
  phone: z.string().max(40).nullable(),
  paymentTerms: z.enum(ALL_PAYMENT_TERMS as [string, ...string[]]),
  defaultLeadTimeDays: z.number().int().min(0).max(365),
  reminderLeadDays: z.number().int().min(0).max(120).nullable(),
});

export async function saveSupplier(
  _prev: FormState,
  formData: FormData,
): Promise<FormState> {
  const actor = await requireRole(Role.ADMIN, Role.PURCHASING);

  const reminderRaw = optStr(formData.get("reminderLeadDays"));
  const parsed = schema.safeParse({
    id: optStr(formData.get("id")) ?? undefined,
    code: str(formData.get("code")),
    name: str(formData.get("name")),
    contact: optStr(formData.get("contact")),
    email: optStr(formData.get("email")),
    phone: optStr(formData.get("phone")),
    paymentTerms: str(formData.get("paymentTerms")),
    defaultLeadTimeDays: num(formData.get("defaultLeadTimeDays")),
    reminderLeadDays: reminderRaw === null ? null : Number(reminderRaw),
  });
  if (!parsed.success) return { fieldErrors: zodFieldErrors(parsed.error) };
  const { id, ...data } = parsed.data;

  const existing = await prisma.supplier.findUnique({ where: { code: data.code } });
  if (existing && existing.id !== id) {
    return { fieldErrors: { code: "Code already exists" } };
  }

  if (id) {
    await prisma.supplier.update({ where: { id }, data });
    await audit({ actor, action: "SUPPLIER_UPDATE", entityType: "Supplier", entityId: id, summary: `Updated supplier ${data.code}` });
  } else {
    const s = await prisma.supplier.create({ data });
    await audit({ actor, action: "SUPPLIER_CREATE", entityType: "Supplier", entityId: s.id, summary: `Created supplier ${data.code}` });
  }

  revalidatePath("/suppliers");
  redirect("/suppliers");
}
