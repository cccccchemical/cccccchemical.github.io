"use server";

import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { requireRole } from "@/lib/rbac";
import { Role } from "@/lib/enums";
import { computePlan, generateDraftPOs, type PlanResult } from "@/lib/planning";

export type PlanState = { result?: PlanResult; error?: string };

/** Compute (preview) the plan for the selected demand IDs. */
export async function runPlanning(
  _prev: PlanState,
  formData: FormData,
): Promise<PlanState> {
  await requireRole(Role.ADMIN, Role.PLANNER);
  const demandIds = formData.getAll("demandIds").map(String).filter(Boolean);
  if (demandIds.length === 0) {
    return { error: "Select at least one demand to plan." };
  }
  const result = await computePlan(demandIds);
  return { result };
}

/** Persist draft POs from the previously selected demand IDs. */
export async function generatePOs(formData: FormData): Promise<void> {
  const actor = await requireRole(Role.ADMIN, Role.PLANNER);
  const demandIds = String(formData.get("demandIds") ?? "")
    .split(",")
    .map((s) => s.trim())
    .filter(Boolean);
  if (demandIds.length === 0) redirect("/planning");

  await generateDraftPOs(demandIds, actor);
  revalidatePath("/purchase-orders");
  revalidatePath("/demand");
  redirect("/purchase-orders?generated=1");
}
