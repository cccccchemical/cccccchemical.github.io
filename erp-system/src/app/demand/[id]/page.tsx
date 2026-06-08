import { notFound } from "next/navigation";
import { requireRole } from "@/lib/rbac";
import { prisma } from "@/lib/db";
import { Role } from "@/lib/enums";
import { toDateInput } from "@/lib/format";
import AppShell from "@/components/AppShell";
import PageHeader from "@/components/PageHeader";
import DemandForm from "../DemandForm";

export default async function EditDemandPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const user = await requireRole(Role.ADMIN, Role.PLANNER);
  const { id } = await params;
  const [demand, customers, parts] = await Promise.all([
    prisma.customerDemand.findUnique({ where: { id } }),
    prisma.customer.findMany({ orderBy: { name: "asc" } }),
    prisma.part.findMany({ where: { active: true }, orderBy: { partNumber: "asc" } }),
  ]);
  if (!demand) notFound();

  return (
    <AppShell user={user}>
      <PageHeader title="Edit customer demand" />
      <DemandForm
        demand={{ ...demand, dueDate: toDateInput(demand.dueDate) }}
        customers={customers.map((c) => ({ id: c.id, label: c.name }))}
        parts={parts.map((p) => ({ id: p.id, label: `${p.partNumber} — ${p.name}` }))}
      />
    </AppShell>
  );
}
