"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { z } from "zod";
import { prisma } from "@/lib/db";
import { requireRole } from "@/lib/rbac";
import { audit } from "@/lib/audit";
import { Role, ALL_PART_TYPES } from "@/lib/enums";
import {
  type FormState,
  zodFieldErrors,
  str,
  optStr,
  bool,
} from "@/lib/form";

const schema = z.object({
  id: z.string().optional(),
  partNumber: z.string().min(1, "Part number is required").max(40),
  name: z.string().min(1, "Name is required").max(120),
  type: z.enum(ALL_PART_TYPES as [string, ...string[]]),
  unitOfMeasure: z.string().min(1).max(10),
  active: z.boolean(),
});

export async function savePart(
  _prev: FormState,
  formData: FormData,
): Promise<FormState> {
  const actor = await requireRole(Role.ADMIN, Role.PLANNER, Role.PURCHASING);

  const parsed = schema.safeParse({
    id: optStr(formData.get("id")) ?? undefined,
    partNumber: str(formData.get("partNumber")),
    name: str(formData.get("name")),
    type: str(formData.get("type")),
    unitOfMeasure: str(formData.get("unitOfMeasure")) || "EA",
    active: bool(formData.get("active")),
  });
  if (!parsed.success) {
    return { fieldErrors: zodFieldErrors(parsed.error) };
  }
  const { id, ...data } = parsed.data;

  // Enforce unique part number.
  const existing = await prisma.part.findUnique({
    where: { partNumber: data.partNumber },
  });
  if (existing && existing.id !== id) {
    return { fieldErrors: { partNumber: "Part number already exists" } };
  }

  if (id) {
    await prisma.part.update({ where: { id }, data });
    await audit({
      actor,
      action: "PART_UPDATE",
      entityType: "Part",
      entityId: id,
      summary: `Updated part ${data.partNumber}`,
    });
  } else {
    const created = await prisma.part.create({
      data: { ...data, inventory: { create: {} } },
    });
    await audit({
      actor,
      action: "PART_CREATE",
      entityType: "Part",
      entityId: created.id,
      summary: `Created part ${data.partNumber}`,
    });
  }

  revalidatePath("/parts");
  redirect("/parts");
}
