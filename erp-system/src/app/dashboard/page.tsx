import Link from "next/link";
import { requireStaff } from "@/lib/rbac";
import { prisma } from "@/lib/db";
import { fmtMoney } from "@/lib/format";
import AppShell from "@/components/AppShell";
import { DemandStatus, PoStatus, InvoiceStatus, WorkOrderStatus } from "@/lib/enums";

export default async function DashboardPage() {
  const user = await requireStaff();

  const [
    openDemand,
    draftPos,
    issuedPos,
    awaitingReceipt,
    wipCount,
    openInvoices,
    overdue,
    payables,
  ] = await Promise.all([
    prisma.customerDemand.count({ where: { status: DemandStatus.OPEN } }),
    prisma.purchaseOrder.count({ where: { status: PoStatus.DRAFT } }),
    prisma.purchaseOrder.count({ where: { status: PoStatus.ISSUED } }),
    prisma.purchaseOrder.count({ where: { status: { in: [PoStatus.ISSUED, PoStatus.CONFIRMED, PoStatus.PARTIALLY_RECEIVED] } } }),
    prisma.workOrder.count({ where: { status: { in: [WorkOrderStatus.RELEASED, WorkOrderStatus.IN_PROGRESS] } } }),
    prisma.apInvoice.count({ where: { status: { not: InvoiceStatus.PAID } } }),
    prisma.apInvoice.count({ where: { status: InvoiceStatus.OVERDUE } }),
    prisma.apInvoice.aggregate({ _sum: { amount: true }, where: { status: { not: InvoiceStatus.PAID } } }),
  ]);

  const cards = [
    { label: "Open customer demand", value: openDemand, href: "/demand" },
    { label: "Draft purchase orders", value: draftPos, href: "/purchase-orders" },
    { label: "Issued POs", value: issuedPos, href: "/purchase-orders" },
    { label: "Awaiting receipt", value: awaitingReceipt, href: "/receiving" },
    { label: "Work orders in progress", value: wipCount, href: "/work-orders" },
    { label: "Unpaid invoices", value: openInvoices, href: "/finance" },
    { label: "Overdue invoices", value: overdue, href: "/finance", alert: overdue > 0 },
    { label: "Outstanding payables", value: fmtMoney(payables._sum.amount ?? 0), href: "/finance" },
  ];

  return (
    <AppShell user={user}>
      <h1 className="mb-1 text-2xl font-bold text-slate-900">Dashboard</h1>
      <p className="mb-6 text-sm text-slate-500">Welcome back, {user.name}. Plant status at a glance.</p>

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
        {cards.map((c) => (
          <Link key={c.label} href={c.href}
            className={`card transition-shadow hover:shadow-md ${c.alert ? "border-red-200 bg-red-50" : ""}`}>
            <p className="text-sm text-slate-500">{c.label}</p>
            <p className={`mt-2 text-2xl font-bold ${c.alert ? "text-red-700" : "text-slate-900"}`}>{c.value}</p>
          </Link>
        ))}
      </div>

      <div className="mt-8 grid grid-cols-1 gap-4 lg:grid-cols-2">
        <QuickFlow />
        <div className="card">
          <h2 className="text-lg font-semibold">Daily reminders</h2>
          <p className="mt-2 text-sm text-slate-600">
            The finance reminder job flags invoices DUE_SOON / OVERDUE per each supplier's terms.
            Schedule <code>GET /api/cron/reminders</code> daily, or run it from the
            <Link href="/finance" className="text-brand-600 hover:underline"> Finance</Link> page.
          </p>
        </div>
      </div>
    </AppShell>
  );
}

function QuickFlow() {
  const steps: [string, string][] = [
    ["/demand", "1. Enter customer demand"],
    ["/planning", "2. Run planning → draft POs"],
    ["/purchase-orders", "3. Issue POs (QR per supplier)"],
    ["/receiving", "4. Receive goods"],
    ["/work-orders", "5. Build (MES backflush)"],
    ["/finance", "6. Settle payables"],
  ];
  return (
    <div className="card">
      <h2 className="text-lg font-semibold">End-to-end flow</h2>
      <ol className="mt-3 space-y-1.5 text-sm">
        {steps.map(([href, label]) => (
          <li key={href}>
            <Link href={href} className="text-brand-600 hover:underline">{label}</Link>
          </li>
        ))}
      </ol>
    </div>
  );
}
