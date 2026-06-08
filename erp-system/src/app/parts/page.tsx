import Link from "next/link";
import { requireRole } from "@/lib/rbac";
import { prisma } from "@/lib/db";
import { Role } from "@/lib/enums";
import AppShell from "@/components/AppShell";
import PageHeader from "@/components/PageHeader";

export default async function PartsPage() {
  const user = await requireRole(Role.ADMIN, Role.PLANNER, Role.PURCHASING);
  const parts = await prisma.part.findMany({
    orderBy: { partNumber: "asc" },
    include: { inventory: true },
  });

  return (
    <AppShell user={user}>
      <PageHeader
        title="Parts"
        subtitle="Item master — finished goods, sub-assemblies, components, raw materials"
        action={{ href: "/parts/new", label: "New part" }}
      />

      <div className="card overflow-x-auto p-0">
        <table className="min-w-full divide-y divide-slate-100">
          <thead className="bg-slate-50">
            <tr>
              <th className="table-th">Part number</th>
              <th className="table-th">Name</th>
              <th className="table-th">Type</th>
              <th className="table-th">UoM</th>
              <th className="table-th">On hand</th>
              <th className="table-th">Active</th>
              <th className="table-th"></th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {parts.map((p) => (
              <tr key={p.id} className="hover:bg-slate-50">
                <td className="table-td font-medium">{p.partNumber}</td>
                <td className="table-td">{p.name}</td>
                <td className="table-td">
                  <span className="badge bg-slate-100 text-slate-600">{p.type}</span>
                </td>
                <td className="table-td">{p.unitOfMeasure}</td>
                <td className="table-td">{p.inventory?.onHandQty ?? 0}</td>
                <td className="table-td">
                  {p.active ? (
                    <span className="badge bg-green-100 text-green-700">Active</span>
                  ) : (
                    <span className="badge bg-slate-200 text-slate-500">Inactive</span>
                  )}
                </td>
                <td className="table-td text-right">
                  <Link href={`/parts/${p.id}`} className="text-brand-600 hover:underline">
                    Edit
                  </Link>
                </td>
              </tr>
            ))}
            {parts.length === 0 && (
              <tr><td colSpan={7} className="table-td text-center text-slate-400">No parts yet.</td></tr>
            )}
          </tbody>
        </table>
      </div>
    </AppShell>
  );
}
