import { requireRole } from "@/lib/rbac";
import { prisma } from "@/lib/db";
import { Role, DemandStatus } from "@/lib/enums";
import { fmtDate } from "@/lib/format";
import AppShell from "@/components/AppShell";
import PageHeader from "@/components/PageHeader";
import PlanningRunner from "./PlanningRunner";

export default async function PlanningPage() {
  const user = await requireRole(Role.ADMIN, Role.PLANNER);
  const demands = await prisma.customerDemand.findMany({
    where: { status: DemandStatus.OPEN },
    include: { customer: true, part: true },
    orderBy: { dueDate: "asc" },
  });

  return (
    <AppShell user={user}>
      <PageHeader
        title="Run Planning"
        subtitle="Explode demand through the multi-level BOM, net against inventory and safety stock, and generate per-supplier draft POs."
      />
      <PlanningRunner
        demands={demands.map((d) => ({
          id: d.id,
          label: `${d.customer.name}: ${d.quantity} × ${d.part.partNumber} (${d.part.name})`,
          due: fmtDate(d.dueDate),
        }))}
      />
    </AppShell>
  );
}
