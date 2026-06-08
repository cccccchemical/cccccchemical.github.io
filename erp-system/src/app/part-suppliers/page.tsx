import Link from "next/link";
import { requireRole } from "@/lib/rbac";
import { prisma } from "@/lib/db";
import { Role } from "@/lib/enums";
import AppShell from "@/components/AppShell";
import PageHeader from "@/components/PageHeader";
import { deletePartSupplier } from "./actions";

export default async function PartSuppliersPage() {
  const user = await requireRole(Role.ADMIN, Role.PURCHASING);
  const rows = await prisma.partSupplier.findMany({
    include: { part: true, supplier: true },
    orderBy: [{ part: { partNumber: "asc" } }, { isPreferred: "desc" }],
  });

  return (
    <AppShell user={user}>
      <PageHeader
        title="Part–Supplier mapping"
        subtitle="Approved sources, pricing, MOQ and lead time per part"
        action={{ href: "/part-suppliers/new", label: "New mapping" }}
      />
      <div className="card overflow-x-auto p-0">
        <table className="min-w-full divide-y divide-slate-100">
          <thead className="bg-slate-50">
            <tr>
              <th className="table-th">Part</th>
              <th className="table-th">Supplier</th>
              <th className="table-th">Price</th>
              <th className="table-th">MOQ</th>
              <th className="table-th">Lead</th>
              <th className="table-th">Preferred</th>
              <th className="table-th"></th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {rows.map((r) => (
              <tr key={r.id} className="hover:bg-slate-50">
                <td className="table-td font-medium">{r.part.partNumber}</td>
                <td className="table-td">{r.supplier.name}</td>
                <td className="table-td">{r.currency} {r.unitPrice.toFixed(2)}</td>
                <td className="table-td">{r.minOrderQty}</td>
                <td className="table-td">{r.leadTimeDays}d</td>
                <td className="table-td">
                  {r.isPreferred && <span className="badge bg-green-100 text-green-700">Preferred</span>}
                </td>
                <td className="table-td text-right">
                  <div className="flex justify-end gap-3">
                    <Link href={`/part-suppliers/${r.id}`} className="text-brand-600 hover:underline">Edit</Link>
                    <form action={deletePartSupplier}>
                      <input type="hidden" name="id" value={r.id} />
                      <button className="text-red-600 hover:underline">Delete</button>
                    </form>
                  </div>
                </td>
              </tr>
            ))}
            {rows.length === 0 && (
              <tr><td colSpan={7} className="table-td text-center text-slate-400">No mappings yet.</td></tr>
            )}
          </tbody>
        </table>
      </div>
    </AppShell>
  );
}
