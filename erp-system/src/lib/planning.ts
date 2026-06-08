import { randomUUID } from "crypto";
import { prisma } from "./db";
import { explodeBom } from "./bom";
import { PartType, PoStatus } from "./enums";
import type { SessionUser } from "./auth";
import { audit } from "./audit";

// ---------------------------------------------------------------------------
// Types
// ---------------------------------------------------------------------------

export type PlanLineStatus =
  | "PURCHASE" // positive net requirement, has a supplier → goes on a draft PO
  | "MAKE" // positive net requirement, built in-house (no supplier) → work order
  | "NO_SUPPLIER" // positive net requirement but no approved supplier (warning)
  | "COVERED"; // inventory (above safety stock) already covers the requirement

export type PlanLine = {
  partId: string;
  partNumber: string;
  name: string;
  type: string;
  grossQty: number;
  onHand: number;
  safetyStock: number;
  allocated: number;
  netQty: number; // before MOQ rounding
  status: PlanLineStatus;
  supplierId?: string;
  supplierName?: string;
  unitPrice?: number;
  currency?: string;
  moq?: number;
  orderQty?: number; // MOQ-adjusted quantity to order
  leadTimeDays?: number;
};

export type PoGroup = {
  supplierId: string;
  supplierName: string;
  currency: string;
  lines: PlanLine[];
  total: number;
};

export type PlanResult = {
  demandIds: string[];
  lines: PlanLine[];
  poGroups: PoGroup[];
  warnings: string[];
};

// ---------------------------------------------------------------------------
// Compute
// ---------------------------------------------------------------------------

/**
 * Run requirements planning for the given customer-demand records.
 *
 * Per the spec's gross-to-net rule, every demanded part is fully exploded to
 * gross requirements, then each required part is netted independently against
 * its own inventory while preserving safety stock:
 *
 *   netRequirement = grossRequirement − (onHand − safetyStock) + allocated
 *
 * clamped at 0 (never plan inventory below safety stock).
 */
export async function computePlan(demandIds: string[]): Promise<PlanResult> {
  const warnings: string[] = [];

  const demands = await prisma.customerDemand.findMany({
    where: { id: { in: demandIds } },
    include: { part: true },
  });
  if (demands.length === 0) {
    return { demandIds, lines: [], poGroups: [], warnings: ["No demand selected."] };
  }

  // 1–2. Aggregate gross requirements across all selected demands.
  const gross = new Map<string, { partId: string; partNumber: string; name: string; type: string; grossQty: number }>();
  for (const d of demands) {
    const exploded = await explodeBom(d.partId, d.quantity);
    for (const [partId, line] of exploded) {
      const cur = gross.get(partId);
      if (cur) cur.grossQty += line.grossQty;
      else gross.set(partId, { partId, partNumber: line.partNumber, name: line.name, type: line.type, grossQty: line.grossQty });
    }
  }

  // Inventory + preferred supplier lookups for all required parts.
  const partIds = [...gross.keys()];
  const [inventories, supplierLinks] = await Promise.all([
    prisma.inventory.findMany({ where: { partId: { in: partIds } } }),
    prisma.partSupplier.findMany({
      where: { partId: { in: partIds } },
      include: { supplier: true },
    }),
  ]);
  const invByPart = new Map(inventories.map((i) => [i.partId, i]));
  const linksByPart = new Map<string, typeof supplierLinks>();
  for (const l of supplierLinks) {
    const list = linksByPart.get(l.partId) ?? [];
    list.push(l);
    linksByPart.set(l.partId, list);
  }

  // 3–4. Net against inventory/safety stock and pick a supplier.
  const lines: PlanLine[] = [];
  for (const g of gross.values()) {
    const inv = invByPart.get(g.partId);
    const onHand = inv?.onHandQty ?? 0;
    const safety = inv?.safetyStockQty ?? 0;
    const allocated = inv?.allocatedQty ?? 0;

    const net = Math.max(0, g.grossQty - (onHand - safety) + allocated);

    const base: PlanLine = {
      partId: g.partId,
      partNumber: g.partNumber,
      name: g.name,
      type: g.type,
      grossQty: g.grossQty,
      onHand,
      safetyStock: safety,
      allocated,
      netQty: net,
      status: "COVERED",
    };

    if (net <= 0) {
      lines.push(base);
      continue;
    }

    const links = linksByPart.get(g.partId) ?? [];
    const chosen = links.find((l) => l.isPreferred) ?? links[0];

    if (chosen) {
      // Round up to MOQ: order at least the MOQ, otherwise the net requirement.
      const orderQty = Math.max(net, chosen.minOrderQty);
      lines.push({
        ...base,
        status: "PURCHASE",
        supplierId: chosen.supplierId,
        supplierName: chosen.supplier.name,
        unitPrice: chosen.unitPrice,
        currency: chosen.currency,
        moq: chosen.minOrderQty,
        orderQty,
        leadTimeDays: chosen.leadTimeDays,
      });
    } else if (g.type === PartType.FINISHED || g.type === PartType.SUB_ASSEMBLY) {
      lines.push({ ...base, status: "MAKE" });
    } else {
      lines.push({ ...base, status: "NO_SUPPLIER" });
      warnings.push(`No approved supplier for ${g.partNumber} (${g.name}); net requirement ${net.toFixed(2)}.`);
    }
  }

  lines.sort((a, b) => a.partNumber.localeCompare(b.partNumber));

  // 5. Group purchase lines by supplier.
  const groupMap = new Map<string, PoGroup>();
  for (const l of lines) {
    if (l.status !== "PURCHASE" || !l.supplierId) continue;
    const grp = groupMap.get(l.supplierId) ?? {
      supplierId: l.supplierId,
      supplierName: l.supplierName!,
      currency: l.currency ?? "USD",
      lines: [],
      total: 0,
    };
    grp.lines.push(l);
    grp.total += (l.orderQty ?? 0) * (l.unitPrice ?? 0);
    groupMap.set(l.supplierId, grp);
  }

  return {
    demandIds,
    lines,
    poGroups: [...groupMap.values()].sort((a, b) => a.supplierName.localeCompare(b.supplierName)),
    warnings,
  };
}

// ---------------------------------------------------------------------------
// Generate draft POs
// ---------------------------------------------------------------------------

export type GenerateResult = { createdPoNumbers: string[]; warnings: string[] };

/**
 * Recompute the plan and persist one DRAFT purchase order per supplier, each
 * with a unique qrToken and only that supplier's lines. Selected demands are
 * marked PLANNED. Runs in a single transaction.
 */
export async function generateDraftPOs(
  demandIds: string[],
  actor: SessionUser,
): Promise<GenerateResult> {
  const plan = await computePlan(demandIds);
  if (plan.poGroups.length === 0) {
    return { createdPoNumbers: [], warnings: ["Nothing to order — no purchasable net requirements."] };
  }

  const createdPoNumbers: string[] = [];

  await prisma.$transaction(async (tx) => {
    // Sequence base for human-readable PO numbers.
    let seq = await tx.purchaseOrder.count();
    const stamp = new Date().toISOString().slice(0, 10).replace(/-/g, "");

    for (const grp of plan.poGroups) {
      seq += 1;
      const poNumber = `PO-${stamp}-${seq.toString().padStart(4, "0")}`;
      const maxLead = Math.max(...grp.lines.map((l) => l.leadTimeDays ?? 0));
      const expected = new Date();
      expected.setDate(expected.getDate() + maxLead);

      const po = await tx.purchaseOrder.create({
        data: {
          poNumber,
          supplierId: grp.supplierId,
          status: PoStatus.DRAFT,
          qrToken: randomUUID(),
          expectedDeliveryDate: expected,
          lines: {
            create: grp.lines.map((l) => ({
              partId: l.partId,
              orderQty: l.orderQty!,
              unitPrice: l.unitPrice!,
              lineTotal: (l.orderQty ?? 0) * (l.unitPrice ?? 0),
            })),
          },
        },
      });
      createdPoNumbers.push(po.poNumber);
    }

    // Mark planned demands.
    await tx.customerDemand.updateMany({
      where: { id: { in: demandIds }, status: "OPEN" },
      data: { status: "PLANNED" },
    });
  });

  await audit({
    actor,
    action: "PLAN_GENERATE",
    entityType: "PurchaseOrder",
    summary: `Run Planning generated ${createdPoNumbers.length} draft PO(s): ${createdPoNumbers.join(", ")}`,
    metadata: { demandIds, poNumbers: createdPoNumbers },
  });

  return { createdPoNumbers, warnings: plan.warnings };
}
