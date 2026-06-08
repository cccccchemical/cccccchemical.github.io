import { requireStaff } from "@/lib/rbac";
import { prisma } from "@/lib/db";
import AppShell from "@/components/AppShell";
import { DemandStatus, PoStatus, InvoiceStatus } from "@/lib/enums";

export default async function DashboardPage() {
  const user = await requireStaff();

  const [openDemand, draftPos, issuedPos, openInvoices, lowStock] =
    await Promise.all([
      prisma.customerDemand.count({ where: { status: DemandStatus.OPEN } }),
      prisma.purchaseOrder.count({ where: { status: PoStatus.DRAFT } }),
      prisma.purchaseOrder.count({ where: { status: PoStatus.ISSUED } }),
      prisma.apInvoice.count({
        where: { status: { not: InvoiceStatus.PAID } },
      }),
      prisma.inventory.count(),
    ]);

  const cards = [
    { label: "Open customer demand", value: openDemand, href: "/demand" },
    { label: "Draft purchase orders", value: draftPos, href: "/purchase-orders" },
    { label: "Issued purchase orders", value: issuedPos, href: "/purchase-orders" },
    { label: "Unpaid invoices", value: openInvoices, href: "/finance" },
    { label: "Stocked parts", value: lowStock, href: "/inventory" },
  ];

  return (
    <AppShell user={user}>
      <h1 className="mb-1 text-2xl font-bold text-slate-900">Dashboard</h1>
      <p className="mb-6 text-sm text-slate-500">
        Welcome back, {user.name}. Here is the current state of the plant.
      </p>

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {cards.map((c) => (
          <div key={c.label} className="card">
            <p className="text-sm text-slate-500">{c.label}</p>
            <p className="mt-2 text-3xl font-bold text-slate-900">{c.value}</p>
          </div>
        ))}
      </div>

      <div className="mt-8 card">
        <h2 className="text-lg font-semibold">Build status</h2>
        <p className="mt-2 text-sm text-slate-600">
          Module 1 (scaffold, schema, auth, seed) is in place. Master-data CRUD,
          Run Planning, the supplier portal, MES and Finance are wired into the
          navigation and will be filled in across the remaining build steps.
        </p>
      </div>
    </AppShell>
  );
}
