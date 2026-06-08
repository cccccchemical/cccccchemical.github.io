import { notFound } from "next/navigation";
import Link from "next/link";
import Image from "next/image";
import { requireRole } from "@/lib/rbac";
import { prisma } from "@/lib/db";
import { Role, PoStatus } from "@/lib/enums";
import { fmtDate, fmtMoney } from "@/lib/format";
import { PO_STATUS_STYLE } from "@/lib/poStatus";
import { poQrDataUrl, poPortalUrl } from "@/lib/qr";
import AppShell from "@/components/AppShell";
import PageHeader from "@/components/PageHeader";
import { issuePO, closePO, deleteDraftPO } from "../actions";

export default async function PurchaseOrderPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const user = await requireRole(Role.ADMIN, Role.PURCHASING);
  const { id } = await params;
  const po = await prisma.purchaseOrder.findUnique({
    where: { id },
    include: { supplier: true, lines: { include: { part: true } } },
  });
  if (!po) notFound();

  const total = po.lines.reduce((s, l) => s + l.lineTotal, 0);
  const qr = await poQrDataUrl(po.qrToken);

  return (
    <AppShell user={user}>
      <PageHeader title={po.poNumber} subtitle={po.supplier.name} />
      <Link href="/purchase-orders" className="mb-4 inline-block text-sm text-brand-600 hover:underline">← All POs</Link>

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-3">
        <div className="space-y-6 lg:col-span-2">
          <div className="card">
            <div className="mb-4 flex items-center justify-between">
              <span className={`badge ${PO_STATUS_STYLE[po.status]}`}>{po.status}</span>
              <div className="text-sm text-slate-500">
                Issued {fmtDate(po.issuedDate)} · Expected {fmtDate(po.expectedDeliveryDate)}
              </div>
            </div>
            <table className="min-w-full divide-y divide-slate-100 text-sm">
              <thead>
                <tr>
                  <th className="table-th">Part</th>
                  <th className="table-th text-right">Order qty</th>
                  <th className="table-th text-right">Received</th>
                  <th className="table-th text-right">Unit price</th>
                  <th className="table-th text-right">Line total</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {po.lines.map((l) => (
                  <tr key={l.id}>
                    <td className="table-td">
                      <span className="font-medium">{l.part.partNumber}</span>
                      <span className="ml-2 text-slate-400">{l.part.name}</span>
                    </td>
                    <td className="table-td text-right">{l.orderQty}</td>
                    <td className="table-td text-right">{l.receivedQty}</td>
                    <td className="table-td text-right">{fmtMoney(l.unitPrice)}</td>
                    <td className="table-td text-right">{fmtMoney(l.lineTotal)}</td>
                  </tr>
                ))}
              </tbody>
              <tfoot>
                <tr className="border-t border-slate-200 font-semibold">
                  <td className="table-td" colSpan={4}>Total</td>
                  <td className="table-td text-right">{fmtMoney(total)}</td>
                </tr>
              </tfoot>
            </table>
          </div>

          <div className="card">
            <h2 className="mb-3 font-semibold">Actions</h2>
            <div className="flex flex-wrap gap-3">
              {po.status === PoStatus.DRAFT && (
                <form action={issuePO}>
                  <input type="hidden" name="id" value={po.id} />
                  <button className="btn-primary">Issue to supplier</button>
                </form>
              )}
              {(po.status === PoStatus.RECEIVED || po.status === PoStatus.PARTIALLY_RECEIVED) && (
                <form action={closePO}>
                  <input type="hidden" name="id" value={po.id} />
                  <button className="btn-secondary">Close PO</button>
                </form>
              )}
              <a href={`/purchase-orders/${po.id}/csv`} className="btn-secondary">Export CSV</a>
              <a href={`/purchase-orders/${po.id}/print`} target="_blank" className="btn-secondary">
                Print / PDF
              </a>
              {po.status === PoStatus.DRAFT && (
                <form action={deleteDraftPO} className="ml-auto">
                  <input type="hidden" name="id" value={po.id} />
                  <button className="btn border border-red-200 bg-white text-red-600 hover:bg-red-50">Delete draft</button>
                </form>
              )}
            </div>
          </div>
        </div>

        <div className="card h-fit text-center">
          <h2 className="mb-2 font-semibold">Supplier QR</h2>
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <Image src={qr} alt={`QR for ${po.poNumber}`} width={220} height={220} className="mx-auto" unoptimized />
          <p className="mt-3 break-all text-xs text-slate-500">{poPortalUrl(po.qrToken)}</p>
          <p className="mt-2 text-xs text-slate-400">
            Scanning opens this order in the supplier portal (owner-only access).
          </p>
        </div>
      </div>
    </AppShell>
  );
}
