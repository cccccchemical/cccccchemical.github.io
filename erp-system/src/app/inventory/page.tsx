import Link from "next/link";
import { requireRole } from "@/lib/rbac";
import { prisma } from "@/lib/db";
import { Role } from "@/lib/enums";
import AppShell from "@/components/AppShell";
import PageHeader from "@/components/PageHeader";

export default async function InventoryPage() {
  const user = await requireRole(Role.ADMIN, Role.PLANNER);
  const rows = await prisma.inventory.findMany({
    include: { part: true },
    orderBy: { part: { partNumber: "asc" } },
  });

  return (
    <AppShell user={user}>
      <PageHeader title="Inventory" subtitle="On-hand, allocated and safety stock per part" />
      <div className="card overflow-x-auto p-0">
        <table className="min-w-full divide-y divide-slate-100">
          <thead className="bg-slate-50">
            <tr>
              <th className="table-th">Part</th>
              <th className="table-th">On hand</th>
              <th className="table-th">Allocated</th>
              <th className="table-th">Available</th>
              <th className="table-th">Safety stock</th>
              <th className="table-th">Location</th>
              <th className="table-th"></th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {rows.map((r) => {
              const available = r.onHandQty - r.allocatedQty;
              const low = r.onHandQty <= r.safetyStockQty;
              return (
                <tr key={r.id} className="hover:bg-slate-50">
                  <td className="table-td">
                    <span className="font-medium">{r.part.partNumber}</span>
                    <span className="ml-2 text-slate-400">{r.part.name}</span>
                  </td>
                  <td className="table-td">{r.onHandQty}</td>
                  <td className="table-td">{r.allocatedQty}</td>
                  <td className="table-td">{available}</td>
                  <td className="table-td">
                    {r.safetyStockQty}
                    {low && <span className="badge ml-2 bg-amber-100 text-amber-700">at/below</span>}
                  </td>
                  <td className="table-td">{r.location}</td>
                  <td className="table-td text-right">
                    <Link href={`/inventory/${r.id}`} className="text-brand-600 hover:underline">Adjust</Link>
                  </td>
                </tr>
              );
            })}
            {rows.length === 0 && (
              <tr><td colSpan={7} className="table-td text-center text-slate-400">No inventory records.</td></tr>
            )}
          </tbody>
        </table>
      </div>
    </AppShell>
  );
}
