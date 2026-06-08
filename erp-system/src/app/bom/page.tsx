import Link from "next/link";
import { requireRole } from "@/lib/rbac";
import { prisma } from "@/lib/db";
import { Role, PartType } from "@/lib/enums";
import AppShell from "@/components/AppShell";
import PageHeader from "@/components/PageHeader";

export default async function BomPage() {
  const user = await requireRole(Role.ADMIN, Role.PLANNER);
  // Parts that can be a BOM parent: anything that is built, not a leaf raw material.
  const parts = await prisma.part.findMany({
    where: { type: { not: PartType.RAW_MATERIAL } },
    orderBy: { partNumber: "asc" },
    include: { _count: { select: { bomAsParent: true } } },
  });

  return (
    <AppShell user={user}>
      <PageHeader title="Bill of Materials" subtitle="Multi-level BOM — pick a part to edit its components" />
      <div className="card overflow-x-auto p-0">
        <table className="min-w-full divide-y divide-slate-100">
          <thead className="bg-slate-50">
            <tr>
              <th className="table-th">Part</th>
              <th className="table-th">Type</th>
              <th className="table-th">Direct components</th>
              <th className="table-th"></th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {parts.map((p) => (
              <tr key={p.id} className="hover:bg-slate-50">
                <td className="table-td">
                  <span className="font-medium">{p.partNumber}</span>
                  <span className="ml-2 text-slate-400">{p.name}</span>
                </td>
                <td className="table-td"><span className="badge bg-slate-100 text-slate-600">{p.type}</span></td>
                <td className="table-td">{p._count.bomAsParent}</td>
                <td className="table-td text-right">
                  <Link href={`/bom/${p.id}`} className="text-brand-600 hover:underline">Edit BOM</Link>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </AppShell>
  );
}
