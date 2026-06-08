import { notFound } from "next/navigation";
import Link from "next/link";
import { requireRole } from "@/lib/rbac";
import { prisma } from "@/lib/db";
import { Role } from "@/lib/enums";
import { fmtDate } from "@/lib/format";
import { PO_STATUS_STYLE } from "@/lib/poStatus";
import AppShell from "@/components/AppShell";
import PageHeader from "@/components/PageHeader";
import ReceiveLineForm from "../ReceiveLineForm";

export default async function ReceivePoPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const user = await requireRole(Role.ADMIN, Role.PURCHASING, Role.PLANNER);
  const { id } = await params;
  const po = await prisma.purchaseOrder.findUnique({
    where: { id },
    include: {
      supplier: true,
      lines: { include: { part: true, receipts: { orderBy: { receivedDate: "desc" } } } },
    },
  });
  if (!po) notFound();

  return (
    <AppShell user={user}>
      <PageHeader title={`Receive ${po.poNumber}`} subtitle={po.supplier.name} />
      <Link href="/receiving" className="mb-4 inline-block text-sm text-brand-600 hover:underline">← Receiving</Link>

      <div className="mb-4 flex items-center gap-3 text-sm text-slate-500">
        <span className={`badge ${PO_STATUS_STYLE[po.status]}`}>{po.status}</span>
        <span>Expected {fmtDate(po.expectedDeliveryDate)}</span>
      </div>

      <div className="card overflow-x-auto p-0">
        <table className="min-w-full divide-y divide-slate-100">
          <thead className="bg-slate-50">
            <tr>
              <th className="table-th">Part</th>
              <th className="table-th text-right">Ordered</th>
              <th className="table-th text-right">Received</th>
              <th className="table-th text-right">Remaining</th>
              <th className="table-th">Record receipt</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {po.lines.map((l) => {
              const remaining = Math.max(0, l.orderQty - l.receivedQty);
              return (
                <tr key={l.id}>
                  <td className="table-td">
                    <span className="font-medium">{l.part.partNumber}</span>
                    <span className="ml-2 text-slate-400">{l.part.name}</span>
                    {l.receipts.length > 0 && (
                      <div className="mt-1 text-xs text-slate-400">
                        {l.receipts.map((r) => (
                          <span key={r.id} className="mr-3">
                            +{r.receivedQty} on {fmtDate(r.receivedDate)} ({r.receivedBy})
                          </span>
                        ))}
                      </div>
                    )}
                  </td>
                  <td className="table-td text-right">{l.orderQty}</td>
                  <td className="table-td text-right">{l.receivedQty}</td>
                  <td className="table-td text-right">{remaining}</td>
                  <td className="table-td">
                    {remaining > 0 ? (
                      <ReceiveLineForm poLineId={l.id} remaining={remaining} />
                    ) : (
                      <span className="badge bg-green-100 text-green-700">Complete</span>
                    )}
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </AppShell>
  );
}
