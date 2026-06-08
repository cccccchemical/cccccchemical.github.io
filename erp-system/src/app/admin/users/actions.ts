"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { z } from "zod";
import { prisma } from "@/lib/db";
import { requireRole } from "@/lib/rbac";
import { audit } from "@/lib/audit";
import { hashPassword } from "@/lib/password";
import { Role, ALL_ROLES } from "@/lib/enums";
import { type FormState, zodFieldErrors, str, optStr } from "@/lib/form";

const schema = z.object({
  email: z.string().email("Invalid email"),
  name: z.string().min(1, "Name is required").max(120),
  role: z.enum(ALL_ROLES as [string, ...string[]]),
  password: z.string().min(8, "Password must be at least 8 characters"),
  supplierId: z.string().nullable(),
}).refine((d) => d.role !== Role.SUPPLIER || !!d.supplierId, {
  message: "Supplier users must be linked to a supplier",
  path: ["supplierId"],
});

export async function createUser(
  _prev: FormState,
  formData: FormData,
): Promise<FormState> {
  const actor = await requireRole(Role.ADMIN);

  const parsed = schema.safeParse({
    email: str(formData.get("email")).toLowerCase(),
    name: str(formData.get("name")),
    role: str(formData.get("role")),
    password: str(formData.get("password")),
    supplierId: optStr(formData.get("supplierId")),
  });
  if (!parsed.success) return { fieldErrors: zodFieldErrors(parsed.error) };
  const { password, supplierId, role, ...rest } = parsed.data;

  const dupe = await prisma.user.findUnique({ where: { email: rest.email } });
  if (dupe) return { fieldErrors: { email: "A user with this email already exists" } };

  const u = await prisma.user.create({
    data: {
      ...rest,
      role,
      supplierId: role === Role.SUPPLIER ? supplierId : null,
      passwordHash: await hashPassword(password),
    },
  });
  await audit({ actor, action: "USER_CREATE", entityType: "User", entityId: u.id, summary: `Created user ${rest.email} (${role})` });

  revalidatePath("/admin/users");
  redirect("/admin/users");
}

export async function toggleUserActive(formData: FormData): Promise<void> {
  const actor = await requireRole(Role.ADMIN);
  const id = str(formData.get("id"));
  const u = await prisma.user.findUnique({ where: { id } });
  if (!u || u.id === actor.id) return; // don't let an admin disable themselves
  await prisma.user.update({ where: { id }, data: { active: !u.active } });
  await audit({ actor, action: "USER_TOGGLE", entityType: "User", entityId: id, summary: `${u.active ? "Deactivated" : "Activated"} ${u.email}` });
  revalidatePath("/admin/users");
}
