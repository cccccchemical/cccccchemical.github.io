import { prisma } from "./db";

export type ExplodedLine = {
  partId: string;
  partNumber: string;
  name: string;
  type: string;
  unitOfMeasure: string;
  grossQty: number;
  // Depth in the BOM tree from the demanded part (0 = the demanded part itself).
  depth: number;
};

type PartNode = {
  id: string;
  partNumber: string;
  name: string;
  type: string;
  unitOfMeasure: string;
};

type BomEdge = { childPartId: string; quantityPer: number; scrapFactor: number };

/**
 * Recursively explode a part's multi-level BOM and accumulate gross
 * requirements for every descendant.
 *
 * Effective quantity of a child per parent unit:
 *   quantityPer * (1 + scrapFactor)
 *
 * Quantities accumulate across all paths (a component used in two
 * sub-assemblies is summed). Cycles are guarded against per path.
 */
export async function explodeBom(
  rootPartId: string,
  quantity: number,
): Promise<Map<string, ExplodedLine>> {
  // Pre-load all parts and BOM edges once, then traverse in memory.
  const [parts, edges] = await Promise.all([
    prisma.part.findMany(),
    prisma.bomLine.findMany(),
  ]);

  const partById = new Map<string, PartNode>(
    parts.map((p) => [p.id, p]),
  );
  const childrenOf = new Map<string, BomEdge[]>();
  for (const e of edges) {
    const list = childrenOf.get(e.parentPartId) ?? [];
    list.push({
      childPartId: e.childPartId,
      quantityPer: e.quantityPer,
      scrapFactor: e.scrapFactor,
    });
    childrenOf.set(e.parentPartId, list);
  }

  const result = new Map<string, ExplodedLine>();

  const visit = (
    partId: string,
    qty: number,
    depth: number,
    path: Set<string>,
  ): void => {
    const part = partById.get(partId);
    if (!part) return;

    // Accumulate this requirement (skip the root itself at depth 0 — it is the
    // demanded item, not a requirement to be purchased/made beneath it).
    if (depth > 0) {
      const existing = result.get(partId);
      if (existing) {
        existing.grossQty += qty;
        existing.depth = Math.min(existing.depth, depth);
      } else {
        result.set(partId, {
          partId,
          partNumber: part.partNumber,
          name: part.name,
          type: part.type,
          unitOfMeasure: part.unitOfMeasure,
          grossQty: qty,
          depth,
        });
      }
    }

    if (path.has(partId)) return; // cycle guard
    const nextPath = new Set(path).add(partId);

    for (const edge of childrenOf.get(partId) ?? []) {
      const childQty = qty * edge.quantityPer * (1 + edge.scrapFactor);
      visit(edge.childPartId, childQty, depth + 1, nextPath);
    }
  };

  visit(rootPartId, quantity, 0, new Set());
  return result;
}

/** Direct children (one level) of a part, for the BOM editor and backflush. */
export async function directComponents(parentPartId: string) {
  return prisma.bomLine.findMany({
    where: { parentPartId },
    include: { childPart: true },
    orderBy: { childPart: { partNumber: "asc" } },
  });
}

/**
 * Would adding `childPartId` under `parentPartId` create a cycle?
 * True if parent is reachable from child (i.e. child is an ancestor of parent),
 * or they are the same part.
 */
export async function wouldCreateCycle(
  parentPartId: string,
  childPartId: string,
): Promise<boolean> {
  if (parentPartId === childPartId) return true;
  const edges = await prisma.bomLine.findMany();
  const childrenOf = new Map<string, string[]>();
  for (const e of edges) {
    const list = childrenOf.get(e.parentPartId) ?? [];
    list.push(e.childPartId);
    childrenOf.set(e.parentPartId, list);
  }
  // Walk down from the prospective child; if we reach the parent, it's a cycle.
  const stack = [childPartId];
  const seen = new Set<string>();
  while (stack.length) {
    const cur = stack.pop()!;
    if (cur === parentPartId) return true;
    if (seen.has(cur)) continue;
    seen.add(cur);
    for (const c of childrenOf.get(cur) ?? []) stack.push(c);
  }
  return false;
}
