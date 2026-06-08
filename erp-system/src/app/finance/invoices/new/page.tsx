import { requireRole } from "@/lib/rbac";
import { prisma } from "@/lib/db";
import { Role } from "@/lib/enums";
import { describeTerms } from "@/lib/paymentTerms";
import AppShell from "@/components/AppShell";
import PageHeader from "@/components/PageHeader";
import InvoiceForm from "../../InvoiceForm";

export default async function NewInvoicePage() {
  const user = await requireRole(Role.ADMIN, Role.FINANCE);
  const [suppliers, pos] = await Promise.all([
    prisma.supplier.findMany({ orderBy: { name: "asc" } }),
    prisma.purchaseOrder.findMany({ include: { supplier: true }, orderBy: { createdAt: "desc" }, take: 100 }),
  ]);

  return (
    <AppShell user={user}>
      <PageHeader title="New AP invoice" subtitle="Due date is derived from the supplier's payment terms" />
      <InvoiceForm
        suppliers={suppliers.map((s) => ({ id: s.id, label: `${s.name} · ${describeTerms(s.paymentTerms)}`, terms: s.paymentTerms }))}
        pos={pos.map((p) => ({ id: p.id, label: `${p.poNumber} (${p.supplier.name})` }))}
      />
    </AppShell>
  );
}
