"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { z } from "zod";
import { prisma } from "@/lib/db";
import { requireRole } from "@/lib/rbac";
import { audit } from "@/lib/audit";
import { Role } from "@/lib/enums";
import { type FormState, zodFieldErrors, str, optStr } from "@/lib/form";

const schema = z.object({
  id: z.string().optional(),
  code: z.string().min(1, "Code is required").max(20),
  name: z.string().min(1, "Name is required").max(120),
  contact: z.string().max(120).nullable(),
  email: z.string().email("Invalid email").nullable().or(z.literal(null)),
  phone: z.string().max(40).nullable(),
});

export async function saveCustomer(
  _prev: FormState,
  formData: FormData,
): Promise<FormState> {
  const actor = await requireRole(Role.ADMIN, Role.PLANNER);

  const parsed = schema.safeParse({
    id: optStr(formData.get("id")) ?? undefined,
    code: str(formData.get("code")),
    name: str(formData.get("name")),
    contact: optStr(formData.get("contact")),
    email: optStr(formData.get("email")),
    phone: optStr(formData.get("phone")),
  });
  if (!parsed.success) return { fieldErrors: zodFieldErrors(parsed.error) };
  const { id, ...data } = parsed.data;

  const existing = await prisma.customer.findUnique({ where: { code: data.code } });
  if (existing && existing.id !== id) {
    return { fieldErrors: { code: "Code already exists" } };
  }

  if (id) {
    await prisma.customer.update({ where: { id }, data });
    await audit({ actor, action: "CUSTOMER_UPDATE", entityType: "Customer", entityId: id, summary: `Updated customer ${data.code}` });
  } else {
    const c = await prisma.customer.create({ data });
    await audit({ actor, action: "CUSTOMER_CREATE", entityType: "Customer", entityId: c.id, summary: `Created customer ${data.code}` });
  }

  revalidatePath("/customers");
  redirect("/customers");
}
