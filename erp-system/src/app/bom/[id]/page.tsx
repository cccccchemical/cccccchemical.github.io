import { notFound } from "next/navigation";
import Link from "next/link";
import { requireRole } from "@/lib/rbac";
import { prisma } from "@/lib/db";
import { Role, PartType } from "@/lib/enums";
import { explodeBom } from "@/lib/bom";
import AppShell from "@/components/AppShell";
import PageHeader from "@/components/PageHeader";
import AddComponentForm from "../AddComponentForm";
import { updateBomLine, deleteBomLine } from "../actions";

export default async function BomEditorPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const user = await requireRole(Role.ADMIN, Role.PLANNER);
  const { id } = await params;

  const part = await prisma.part.findUnique({
    where: { id },
    include: { bomAsParent: { include: { childPart: true }, orderBy: { childPart: { partNumber: "asc" } } } },
  });
  if (!part) notFound();

  // Components available to add: any active part except this one and current children.
  const usedChildIds = new Set(part.bomAsParent.map((l) => l.childPartId));
  const candidates = await prisma.part.findMany({
    where: { active: true, id: { not: id } },
    orderBy: { partNumber: "asc" },
  });
  const options = candidates
    .filter((c) => !usedChildIds.has(c.id))
    .map((c) => ({ id: c.id, label: `${c.partNumber} — ${c.name}` }));

  // Full explosion preview for one unit.
  const exploded = [...(await explodeBom(id, 1)).values()].sort((a, b) =>
    a.depth - b.depth || a.partNumber.localeCompare(b.partNumber),
  );

  return (
    <AppShell user={user}>
      <PageHeader
        title={`BOM · ${part.partNumber}`}
        subtitle={`${part.name} (${part.type})`}
      />
      <Link href="/bom" className="mb-4 inline-block text-sm text-brand-600 hover:underline">← All BOMs</Link>

      {part.type === PartType.RAW_MATERIAL && (
        <p className="mb-4 rounded-md bg-amber-50 px-3 py-2 text-sm text-amber-700">
          Raw materials are leaf parts and normally have no BOM.
        </p>
      )}

      <div className="card mb-6">
        <h2 className="mb-3 font-semibold">Direct components</h2>
        <table className="min-w-full divide-y divide-slate-100">
          <thead>
            <tr>
              <th className="table-th">Component</th>
              <th className="table-th">Qty per</th>
              <th className="table-th">Scrap</th>
              <th className="table-th"></th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {part.bomAsParent.map((l) => (
              <tr key={l.id}>
                <td className="table-td">
                  <span className="font-medium">{l.childPart.partNumber}</span>
                  <span className="ml-2 text-slate-400">{l.childPart.name}</span>
                </td>
                <td className="table-td" colSpan={2}>
                  <form action={updateBomLine} className="flex items-center gap-2">
                    <input type="hidden" name="id" value={l.id} />
                    <input type="hidden" name="parentPartId" value={id} />
                    <input name="quantityPer" type="number" step="any" min="0"
                      defaultValue={l.quantityPer} className="input w-24" />
                    <input name="scrapFactor" type="number" step="any" min="0" max="1"
                      defaultValue={l.scrapFactor} className="input w-24" />
                    <button className="btn-secondary">Update</button>
                  </form>
                </td>
                <td className="table-td text-right">
                  <form action={deleteBomLine}>
                    <input type="hidden" name="id" value={l.id} />
                    <input type="hidden" name="parentPartId" value={id} />
                    <button className="text-red-600 hover:underline">Remove</button>
                  </form>
                </td>
              </tr>
            ))}
            {part.bomAsParent.length === 0 && (
              <tr><td colSpan={4} className="table-td text-center text-slate-400">No components yet.</td></tr>
            )}
          </tbody>
        </table>

        <div className="mt-5 border-t border-slate-100 pt-4">
          <AddComponentForm parentPartId={id} options={options} />
        </div>
      </div>

      <div className="card">
        <h2 className="mb-3 font-semibold">Full explosion (per 1 unit)</h2>
        {exploded.length > 0 ? (
          <table className="min-w-full divide-y divide-slate-100">
            <thead>
              <tr>
                <th className="table-th">Part</th>
                <th className="table-th">Type</th>
                <th className="table-th">Qty (incl. scrap)</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {exploded.map((e) => (
                <tr key={e.partId}>
                  <td className="table-td" style={{ paddingLeft: `${e.depth * 16 + 12}px` }}>
                    <span className="font-medium">{e.partNumber}</span>
                    <span className="ml-2 text-slate-400">{e.name}</span>
                  </td>
                  <td className="table-td"><span className="badge bg-slate-100 text-slate-600">{e.type}</span></td>
                  <td className="table-td">{e.grossQty.toFixed(3)} {e.unitOfMeasure}</td>
                </tr>
              ))}
            </tbody>
          </table>
        ) : (
          <p className="text-sm text-slate-500">No sub-components to explode.</p>
        )}
      </div>
    </AppShell>
  );
}
