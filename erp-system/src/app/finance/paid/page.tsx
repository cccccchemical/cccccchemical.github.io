import Link from "next/link";
import { requireRole } from "@/lib/rbac";
import { prisma } from "@/lib/db";
import { Role, InvoiceStatus } from "@/lib/enums";
import { fmtDate, fmtMoney } from "@/lib/format";
import AppShell from "@/components/AppShell";
import PageHeader from "@/components/PageHeader";

export default async function PaidInvoicesPage() {
  const user = await requireRole(Role.ADMIN, Role.FINANCE);
  const invoices = await prisma.apInvoice.findMany({
    where: { status: InvoiceStatus.PAID },
    include: { supplier: true, po: true },
    orderBy: { paidDate: "desc" },
  });

  return (
    <AppShell user={user}>
      <PageHeader title="Paid invoices" />
      <Link href="/finance" className="mb-4 inline-block text-sm text-brand-600 hover:underline">← Pending settlement</Link>
      <div className="card overflow-x-auto p-0">
        <table className="min-w-full divide-y divide-slate-100 text-sm">
          <thead className="bg-slate-50">
            <tr>
              <th className="table-th">Invoice #</th>
              <th className="table-th">Supplier</th>
              <th className="table-th">PO ref</th>
              <th className="table-th text-right">Amount</th>
              <th className="table-th">Due date</th>
              <th className="table-th">Paid date</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {invoices.map((inv) => (
              <tr key={inv.id}>
                <td className="table-td font-medium">{inv.invoiceNumber}</td>
                <td className="table-td">{inv.supplier.name}</td>
                <td className="table-td">{inv.po?.poNumber ?? "—"}</td>
                <td className="table-td text-right">{fmtMoney(inv.amount, inv.currency)}</td>
                <td className="table-td">{fmtDate(inv.dueDate)}</td>
                <td className="table-td">{fmtDate(inv.paidDate)}</td>
              </tr>
            ))}
            {invoices.length === 0 && (
              <tr><td colSpan={6} className="table-td text-center text-slate-400">No paid invoices yet.</td></tr>
            )}
          </tbody>
        </table>
      </div>
    </AppShell>
  );
}
