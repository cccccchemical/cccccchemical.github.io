"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { z } from "zod";
import { prisma } from "@/lib/db";
import { requireRole } from "@/lib/rbac";
import { audit } from "@/lib/audit";
import { Role, DemandStatus } from "@/lib/enums";
import { type FormState, zodFieldErrors, str, optStr, num } from "@/lib/form";

const ALL_DEMAND_STATUS = Object.values(DemandStatus);

const schema = z.object({
  id: z.string().optional(),
  customerId: z.string().min(1, "Customer is required"),
  partId: z.string().min(1, "Part is required"),
  quantity: z.number().positive("Quantity must be > 0"),
  dueDate: z.string().min(1, "Due date is required"),
  status: z.enum(ALL_DEMAND_STATUS as [string, ...string[]]),
  notes: z.string().max(500).nullable(),
});

export async function saveDemand(
  _prev: FormState,
  formData: FormData,
): Promise<FormState> {
  const actor = await requireRole(Role.ADMIN, Role.PLANNER);

  const parsed = schema.safeParse({
    id: optStr(formData.get("id")) ?? undefined,
    customerId: str(formData.get("customerId")),
    partId: str(formData.get("partId")),
    quantity: num(formData.get("quantity")),
    dueDate: str(formData.get("dueDate")),
    status: str(formData.get("status")) || DemandStatus.OPEN,
    notes: optStr(formData.get("notes")),
  });
  if (!parsed.success) return { fieldErrors: zodFieldErrors(parsed.error) };
  const { id, dueDate, ...rest } = parsed.data;
  const data = { ...rest, dueDate: new Date(dueDate) };

  if (id) {
    await prisma.customerDemand.update({ where: { id }, data });
    await audit({ actor, action: "DEMAND_UPDATE", entityType: "CustomerDemand", entityId: id, summary: "Updated customer demand" });
  } else {
    const d = await prisma.customerDemand.create({ data });
    await audit({ actor, action: "DEMAND_CREATE", entityType: "CustomerDemand", entityId: d.id, summary: "Created customer demand" });
  }

  revalidatePath("/demand");
  redirect("/demand");
}
