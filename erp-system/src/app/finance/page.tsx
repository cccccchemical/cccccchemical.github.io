import Link from "next/link";
import { requireRole } from "@/lib/rbac";
import { prisma } from "@/lib/db";
import { Role, InvoiceStatus } from "@/lib/enums";
import { fmtDate, fmtMoney, daysBetween } from "@/lib/format";
import AppShell from "@/components/AppShell";
import PageHeader from "@/components/PageHeader";
import { markPaid, runRemindersNow } from "./actions";

const INV_STYLE: Record<string, string> = {
  OPEN: "bg-slate-100 text-slate-600",
  DUE_SOON: "bg-amber-100 text-amber-700",
  OVERDUE: "bg-red-100 text-red-700",
  PAID: "bg-green-100 text-green-700",
};

export default async function FinancePage() {
  const user = await requireRole(Role.ADMIN, Role.FINANCE);
  const now = new Date();

  const invoices = await prisma.apInvoice.findMany({
    where: { status: { not: InvoiceStatus.PAID } },
    include: { supplier: true, po: true },
    orderBy: [{ supplier: { name: "asc" } }, { dueDate: "asc" }],
  });

  // Group by supplier with per-supplier subtotals.
  const groups = new Map<string, { name: string; rows: typeof invoices; total: number }>();
  for (const inv of invoices) {
    const g = groups.get(inv.supplierId) ?? { name: inv.supplier.name, rows: [], total: 0 };
    g.rows.push(inv);
    g.total += inv.amount;
    groups.set(inv.supplierId, g);
  }
  const grandTotal = invoices.reduce((s, i) => s + i.amount, 0);

  return (
    <AppShell user={user}>
      <PageHeader
        title="Finance — Pending Settlement"
        subtitle="待结算付款清单 · all open payables grouped by supplier and due date"
        action={{ href: "/finance/invoices/new", label: "New invoice" }}
      />

      <div className="mb-4 flex items-center gap-4">
        <form action={runRemindersNow}>
          <button className="btn-secondary">Run reminders now</button>
        </form>
        <span className="text-sm text-slate-500">
          Flags invoices DUE_SOON / OVERDUE per each supplier's terms and notifies Finance.
        </span>
        <span className="ml-auto text-sm font-semibold text-slate-700">
          Outstanding total: {fmtMoney(grandTotal)}
        </span>
      </div>

      {[...groups.values()].map((g) => (
        <div key={g.name} className="card mb-5 p-0">
          <div className="flex items-center justify-between border-b border-slate-100 bg-slate-50 px-4 py-2">
            <h2 className="font-semibold">{g.name}</h2>
            <span className="text-sm text-slate-600">Subtotal {fmtMoney(g.total)}</span>
          </div>
          <table className="min-w-full divide-y divide-slate-100 text-sm">
            <thead>
              <tr>
                <th className="table-th">Invoice #</th>
                <th className="table-th">PO ref</th>
                <th className="table-th text-right">Amount</th>
                <th className="table-th">Invoice date</th>
                <th className="table-th">Due date</th>
                <th className="table-th text-right">Days to due</th>
                <th className="table-th">Status</th>
                <th className="table-th"></th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {g.rows.map((inv) => {
                const dtd = daysBetween(now, inv.dueDate);
                return (
                  <tr key={inv.id}>
                    <td className="table-td font-medium">{inv.invoiceNumber}</td>
                    <td className="table-td">{inv.po?.poNumber ?? "—"}</td>
                    <td className="table-td text-right">{fmtMoney(inv.amount, inv.currency)}</td>
                    <td className="table-td">{fmtDate(inv.invoiceDate)}</td>
                    <td className="table-td">{fmtDate(inv.dueDate)}</td>
                    <td className={`table-td text-right ${dtd < 0 ? "text-red-600 font-medium" : ""}`}>{dtd}</td>
                    <td className="table-td"><span className={`badge ${INV_STYLE[inv.status]}`}>{inv.status}</span></td>
                    <td className="table-td text-right">
                      <form action={markPaid}>
                        <input type="hidden" name="id" value={inv.id} />
                        <button className="text-brand-600 hover:underline">Mark paid</button>
                      </form>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      ))}

      {invoices.length === 0 && (
        <div className="card text-center text-slate-400">No open payables. 🎉</div>
      )}

      <p className="mt-2 text-sm text-slate-500">
        <Link href="/finance/paid" className="text-brand-600 hover:underline">View paid invoices →</Link>
      </p>
    </AppShell>
  );
}
