import Link from "next/link";
import { requireRole } from "@/lib/rbac";
import { prisma } from "@/lib/db";
import { Role } from "@/lib/enums";
import AppShell from "@/components/AppShell";
import PageHeader from "@/components/PageHeader";

export default async function SuppliersPage() {
  const user = await requireRole(Role.ADMIN, Role.PURCHASING, Role.FINANCE);
  const suppliers = await prisma.supplier.findMany({
    orderBy: { code: "asc" },
    include: { _count: { select: { partLinks: true, purchaseOrders: true } } },
  });
  const canEdit = user.role === Role.ADMIN || user.role === Role.PURCHASING;

  return (
    <AppShell user={user}>
      <PageHeader
        title="Suppliers"
        subtitle="Approved suppliers, payment terms and lead times"
        action={canEdit ? { href: "/suppliers/new", label: "New supplier" } : undefined}
      />
      <div className="card overflow-x-auto p-0">
        <table className="min-w-full divide-y divide-slate-100">
          <thead className="bg-slate-50">
            <tr>
              <th className="table-th">Code</th>
              <th className="table-th">Name</th>
              <th className="table-th">Terms</th>
              <th className="table-th">Lead</th>
              <th className="table-th">Parts</th>
              <th className="table-th">POs</th>
              <th className="table-th"></th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {suppliers.map((s) => (
              <tr key={s.id} className="hover:bg-slate-50">
                <td className="table-td font-medium">{s.code}</td>
                <td className="table-td">{s.name}</td>
                <td className="table-td">
                  <span className="badge bg-brand-50 text-brand-700">{s.paymentTerms}</span>
                </td>
                <td className="table-td">{s.defaultLeadTimeDays}d</td>
                <td className="table-td">{s._count.partLinks}</td>
                <td className="table-td">{s._count.purchaseOrders}</td>
                <td className="table-td text-right">
                  {canEdit && (
                    <Link href={`/suppliers/${s.id}`} className="text-brand-600 hover:underline">Edit</Link>
                  )}
                </td>
              </tr>
            ))}
            {suppliers.length === 0 && (
              <tr><td colSpan={7} className="table-td text-center text-slate-400">No suppliers yet.</td></tr>
            )}
          </tbody>
        </table>
      </div>
    </AppShell>
  );
}
