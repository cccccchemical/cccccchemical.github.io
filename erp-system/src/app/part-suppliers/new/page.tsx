import { requireRole } from "@/lib/rbac";
import { prisma } from "@/lib/db";
import { Role } from "@/lib/enums";
import AppShell from "@/components/AppShell";
import PageHeader from "@/components/PageHeader";
import PartSupplierForm from "../PartSupplierForm";

export default async function NewPartSupplierPage() {
  const user = await requireRole(Role.ADMIN, Role.PURCHASING);
  const [parts, suppliers] = await Promise.all([
    prisma.part.findMany({ where: { active: true }, orderBy: { partNumber: "asc" } }),
    prisma.supplier.findMany({ orderBy: { name: "asc" } }),
  ]);

  return (
    <AppShell user={user}>
      <PageHeader title="New part–supplier mapping" />
      <PartSupplierForm
        parts={parts.map((p) => ({ id: p.id, label: `${p.partNumber} — ${p.name}` }))}
        suppliers={suppliers.map((s) => ({ id: s.id, label: s.name }))}
      />
    </AppShell>
  );
}
