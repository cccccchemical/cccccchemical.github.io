"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { prisma } from "@/lib/db";
import { requireRole } from "@/lib/rbac";
import { audit } from "@/lib/audit";
import { Role } from "@/lib/enums";
import { wouldCreateCycle } from "@/lib/bom";
import { type FormState, zodFieldErrors, str, num } from "@/lib/form";

const schema = z.object({
  parentPartId: z.string().min(1),
  childPartId: z.string().min(1, "Choose a component"),
  quantityPer: z.number().positive("Quantity must be > 0"),
  scrapFactor: z.number().min(0).max(1, "Scrap is a fraction 0–1"),
});

export async function addBomLine(
  _prev: FormState,
  formData: FormData,
): Promise<FormState> {
  const actor = await requireRole(Role.ADMIN, Role.PLANNER);

  const parsed = schema.safeParse({
    parentPartId: str(formData.get("parentPartId")),
    childPartId: str(formData.get("childPartId")),
    quantityPer: num(formData.get("quantityPer")),
    scrapFactor: num(formData.get("scrapFactor")) || 0,
  });
  if (!parsed.success) return { fieldErrors: zodFieldErrors(parsed.error) };
  const data = parsed.data;

  if (await wouldCreateCycle(data.parentPartId, data.childPartId)) {
    return { fieldErrors: { childPartId: "This would create a BOM cycle." } };
  }

  const dupe = await prisma.bomLine.findUnique({
    where: { parentPartId_childPartId: { parentPartId: data.parentPartId, childPartId: data.childPartId } },
  });
  if (dupe) return { fieldErrors: { childPartId: "Component already in this BOM." } };

  await prisma.bomLine.create({ data });
  await audit({ actor, action: "BOM_ADD", entityType: "BomLine", entityId: data.parentPartId, summary: "Added BOM component" });
  revalidatePath(`/bom/${data.parentPartId}`);
  return {};
}

export async function updateBomLine(formData: FormData): Promise<void> {
  await requireRole(Role.ADMIN, Role.PLANNER);
  const id = str(formData.get("id"));
  const parentPartId = str(formData.get("parentPartId"));
  const quantityPer = num(formData.get("quantityPer"));
  const scrapFactor = num(formData.get("scrapFactor")) || 0;
  if (!id || !(quantityPer > 0)) return;
  await prisma.bomLine.update({ where: { id }, data: { quantityPer, scrapFactor } });
  revalidatePath(`/bom/${parentPartId}`);
}

export async function deleteBomLine(formData: FormData): Promise<void> {
  await requireRole(Role.ADMIN, Role.PLANNER);
  const id = str(formData.get("id"));
  const parentPartId = str(formData.get("parentPartId"));
  if (id) {
    await prisma.bomLine.delete({ where: { id } });
    revalidatePath(`/bom/${parentPartId}`);
  }
}
