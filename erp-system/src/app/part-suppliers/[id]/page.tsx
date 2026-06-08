import { notFound } from "next/navigation";
import { requireRole } from "@/lib/rbac";
import { prisma } from "@/lib/db";
import { Role } from "@/lib/enums";
import AppShell from "@/components/AppShell";
import PageHeader from "@/components/PageHeader";
import PartSupplierForm from "../PartSupplierForm";

export default async function EditPartSupplierPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const user = await requireRole(Role.ADMIN, Role.PURCHASING);
  const { id } = await params;
  const [mapping, parts, suppliers] = await Promise.all([
    prisma.partSupplier.findUnique({ where: { id } }),
    prisma.part.findMany({ where: { active: true }, orderBy: { partNumber: "asc" } }),
    prisma.supplier.findMany({ orderBy: { name: "asc" } }),
  ]);
  if (!mapping) notFound();

  return (
    <AppShell user={user}>
      <PageHeader title="Edit part–supplier mapping" />
      <PartSupplierForm
        mapping={mapping}
        parts={parts.map((p) => ({ id: p.id, label: `${p.partNumber} — ${p.name}` }))}
        suppliers={suppliers.map((s) => ({ id: s.id, label: s.name }))}
      />
    </AppShell>
  );
}
