import { requireRole } from "@/lib/rbac";
import { prisma } from "@/lib/db";
import { Role, PartType, WorkOrderStatus } from "@/lib/enums";
import { fmtDate } from "@/lib/format";
import AppShell from "@/components/AppShell";
import PageHeader from "@/components/PageHeader";
import NewWorkOrderForm from "./NewWorkOrderForm";
import { advanceWorkOrder, cancelWorkOrder } from "./actions";

const WO_STYLE: Record<string, string> = {
  PLANNED: "bg-slate-100 text-slate-600",
  RELEASED: "bg-blue-100 text-blue-700",
  IN_PROGRESS: "bg-amber-100 text-amber-700",
  COMPLETED: "bg-green-100 text-green-700",
  CANCELLED: "bg-slate-200 text-slate-500",
};

const NEXT_LABEL: Record<string, string> = {
  PLANNED: "Release",
  RELEASED: "Start",
  IN_PROGRESS: "Complete (backflush)",
};

export default async function WorkOrdersPage() {
  const user = await requireRole(Role.ADMIN, Role.PLANNER);
  const [parts, workOrders] = await Promise.all([
    prisma.part.findMany({
      where: { active: true, type: { in: [PartType.FINISHED, PartType.SUB_ASSEMBLY] } },
      orderBy: { partNumber: "asc" },
    }),
    prisma.workOrder.findMany({ include: { part: true }, orderBy: { createdAt: "desc" } }),
  ]);

  return (
    <AppShell user={user}>
      <PageHeader title="Work Orders (MES)" subtitle="Shop-floor production tracking with BOM backflush on completion" />

      <div className="card mb-6">
        <h2 className="mb-3 font-semibold">Create work order</h2>
        <NewWorkOrderForm parts={parts.map((p) => ({ id: p.id, label: `${p.partNumber} — ${p.name}` }))} />
      </div>

      <div className="card overflow-x-auto p-0">
        <table className="min-w-full divide-y divide-slate-100">
          <thead className="bg-slate-50">
            <tr>
              <th className="table-th">WO #</th>
              <th className="table-th">Part</th>
              <th className="table-th text-right">Qty</th>
              <th className="table-th">Started</th>
              <th className="table-th">Status</th>
              <th className="table-th">Actions</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {workOrders.map((wo) => (
              <tr key={wo.id} className="hover:bg-slate-50">
                <td className="table-td font-medium">{wo.woNumber}</td>
                <td className="table-td">{wo.part.partNumber} — {wo.part.name}</td>
                <td className="table-td text-right">{wo.quantity}</td>
                <td className="table-td">{fmtDate(wo.startTime)}</td>
                <td className="table-td"><span className={`badge ${WO_STYLE[wo.status]}`}>{wo.status}</span></td>
                <td className="table-td">
                  <div className="flex gap-2">
                    {NEXT_LABEL[wo.status] && (
                      <form action={advanceWorkOrder}>
                        <input type="hidden" name="id" value={wo.id} />
                        <button className="btn-secondary">{NEXT_LABEL[wo.status]}</button>
                      </form>
                    )}
                    {wo.status !== WorkOrderStatus.COMPLETED && wo.status !== WorkOrderStatus.CANCELLED && (
                      <form action={cancelWorkOrder}>
                        <input type="hidden" name="id" value={wo.id} />
                        <button className="text-sm text-red-600 hover:underline">Cancel</button>
                      </form>
                    )}
                  </div>
                </td>
              </tr>
            ))}
            {workOrders.length === 0 && (
              <tr><td colSpan={6} className="table-td text-center text-slate-400">No work orders yet.</td></tr>
            )}
          </tbody>
        </table>
      </div>
    </AppShell>
  );
}
