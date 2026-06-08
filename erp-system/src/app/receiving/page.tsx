import Link from "next/link";
import { requireRole } from "@/lib/rbac";
import { prisma } from "@/lib/db";
import { Role, PoStatus } from "@/lib/enums";
import { fmtDate } from "@/lib/format";
import { PO_STATUS_STYLE } from "@/lib/poStatus";
import AppShell from "@/components/AppShell";
import PageHeader from "@/components/PageHeader";

export default async function ReceivingPage() {
  const user = await requireRole(Role.ADMIN, Role.PURCHASING, Role.PLANNER);
  const pos = await prisma.purchaseOrder.findMany({
    where: { status: { in: [PoStatus.ISSUED, PoStatus.CONFIRMED, PoStatus.PARTIALLY_RECEIVED] } },
    include: { supplier: true, lines: true },
    orderBy: { expectedDeliveryDate: "asc" },
  });

  return (
    <AppShell user={user}>
      <PageHeader title="Receiving" subtitle="Record goods receipts against open purchase orders" />
      <div className="card overflow-x-auto p-0">
        <table className="min-w-full divide-y divide-slate-100">
          <thead className="bg-slate-50">
            <tr>
              <th className="table-th">PO #</th>
              <th className="table-th">Supplier</th>
              <th className="table-th">Lines</th>
              <th className="table-th">Expected</th>
              <th className="table-th">Status</th>
              <th className="table-th"></th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {pos.map((po) => (
              <tr key={po.id} className="hover:bg-slate-50">
                <td className="table-td font-medium">{po.poNumber}</td>
                <td className="table-td">{po.supplier.name}</td>
                <td className="table-td">{po.lines.length}</td>
                <td className="table-td">{fmtDate(po.expectedDeliveryDate)}</td>
                <td className="table-td"><span className={`badge ${PO_STATUS_STYLE[po.status]}`}>{po.status}</span></td>
                <td className="table-td text-right">
                  <Link href={`/receiving/${po.id}`} className="text-brand-600 hover:underline">Receive</Link>
                </td>
              </tr>
            ))}
            {pos.length === 0 && (
              <tr><td colSpan={6} className="table-td text-center text-slate-400">Nothing awaiting receipt.</td></tr>
            )}
          </tbody>
        </table>
      </div>
    </AppShell>
  );
}
