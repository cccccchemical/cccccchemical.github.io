import { requireRole } from "@/lib/rbac";
import { prisma } from "@/lib/db";
import { Role } from "@/lib/enums";
import AppShell from "@/components/AppShell";
import PageHeader from "@/components/PageHeader";
import DemandForm from "../DemandForm";

export default async function NewDemandPage() {
  const user = await requireRole(Role.ADMIN, Role.PLANNER);
  const [customers, parts] = await Promise.all([
    prisma.customer.findMany({ orderBy: { name: "asc" } }),
    prisma.part.findMany({ where: { active: true }, orderBy: { partNumber: "asc" } }),
  ]);

  return (
    <AppShell user={user}>
      <PageHeader title="New customer demand" />
      <DemandForm
        customers={customers.map((c) => ({ id: c.id, label: c.name }))}
        parts={parts.map((p) => ({ id: p.id, label: `${p.partNumber} — ${p.name}` }))}
      />
    </AppShell>
  );
}
