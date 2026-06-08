import Link from "next/link";
import { redirect } from "next/navigation";
import { getCurrentUser } from "@/lib/auth";
import { prisma } from "@/lib/db";
import { Role, PoStatus } from "@/lib/enums";
import { fmtDate, fmtMoney, toDateInput } from "@/lib/format";
import { PO_STATUS_STYLE } from "@/lib/poStatus";
import { confirmOrder, markShipped } from "../../actions";

// QR / token-accessed order view. Row-level authorization: only the owning,
// authenticated supplier may view or act on this PO.
export default async function SupplierPoPage({
  params,
}: {
  params: Promise<{ token: string }>;
}) {
  const { token } = await params;
  const user = await getCurrentUser();

  // Must be logged in. Send unauthenticated scans to login (then back here).
  if (!user) redirect(`/login?next=/supplier/po/${token}`);
  if (user.role !== Role.SUPPLIER || !user.supplierId) redirect("/unauthorized");

  const po = await prisma.purchaseOrder.findUnique({
    where: { qrToken: token },
    include: { supplier: true, lines: { include: { part: true } } },
  });

  // Not found OR not owned by this supplier → identical "no access" response.
  if (!po || po.supplierId !== user.supplierId) {
    return (
      <main className="mx-auto max-w-2xl p-8 text-center">
        <h1 className="text-xl font-bold">Order not available</h1>
        <p className="mt-2 text-slate-500">
          This order does not exist or is not associated with your account.
        </p>
        <Link href="/supplier" className="btn-primary mt-4 inline-block">Back to portal</Link>
      </main>
    );
  }

  const total = po.lines.reduce((s, l) => s + l.lineTotal, 0);
  const canConfirm = po.status === PoStatus.ISSUED || po.status === PoStatus.CONFIRMED;
  const canShip = po.status === PoStatus.CONFIRMED;

  return (
    <main className="mx-auto max-w-3xl p-6">
      <header className="mb-4 flex items-center justify-between">
        <Link href="/supplier" className="text-sm text-brand-600 hover:underline">← Portal</Link>
        <form action="/logout" method="post">
          <button className="btn-secondary">Sign out</button>
        </form>
      </header>

      <div className="card">
        <div className="mb-4 flex items-center justify-between">
          <div>
            <h1 className="text-xl font-bold">{po.poNumber}</h1>
            <p className="text-sm text-slate-500">{po.supplier.name}</p>
          </div>
          <span className={`badge ${PO_STATUS_STYLE[po.status]}`}>{po.status}</span>
        </div>

        <div className="mb-4 grid grid-cols-2 gap-4 text-sm">
          <p><span className="text-slate-500">Issued:</span> {fmtDate(po.issuedDate)}</p>
          <p><span className="text-slate-500">Requested by:</span> {fmtDate(po.expectedDeliveryDate)}</p>
          <p><span className="text-slate-500">Confirmed:</span> {fmtDate(po.confirmedAt)}</p>
          <p><span className="text-slate-500">Ship date:</span> {fmtDate(po.supplierShipDate)}</p>
        </div>

        <table className="min-w-full divide-y divide-slate-100 text-sm">
          <thead>
            <tr>
              <th className="table-th">Part</th>
              <th className="table-th text-right">Qty</th>
              <th className="table-th text-right">Unit price</th>
              <th className="table-th text-right">Line total</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {po.lines.map((l) => (
              <tr key={l.id}>
                <td className="table-td">{l.part.partNumber} — {l.part.name}</td>
                <td className="table-td text-right">{l.orderQty}</td>
                <td className="table-td text-right">{fmtMoney(l.unitPrice)}</td>
                <td className="table-td text-right">{fmtMoney(l.lineTotal)}</td>
              </tr>
            ))}
          </tbody>
          <tfoot>
            <tr className="font-semibold"><td className="table-td" colSpan={3}>Total</td><td className="table-td text-right">{fmtMoney(total)}</td></tr>
          </tfoot>
        </table>
      </div>

      {po.status === PoStatus.DRAFT && (
        <p className="mt-4 rounded-md bg-amber-50 px-4 py-2 text-sm text-amber-700">
          This order has not been issued yet.
        </p>
      )}

      {canConfirm && (
        <div className="card mt-6">
          <h2 className="mb-3 font-semibold">
            {po.status === PoStatus.CONFIRMED ? "Update confirmation" : "Confirm order"}
          </h2>
          <form action={confirmOrder} className="flex flex-wrap items-end gap-3">
            <input type="hidden" name="qrToken" value={po.qrToken} />
            <div>
              <label className="label" htmlFor="shipDate">Expected ship date</label>
              <input id="shipDate" name="shipDate" type="date" className="input"
                defaultValue={toDateInput(po.supplierShipDate)} />
            </div>
            <button className="btn-primary">
              {po.status === PoStatus.CONFIRMED ? "Update" : "Confirm order"}
            </button>
          </form>

          {canShip && (
            <form action={markShipped} className="mt-4 border-t border-slate-100 pt-4">
              <input type="hidden" name="qrToken" value={po.qrToken} />
              <button className="btn-secondary">Mark as shipped</button>
            </form>
          )}
        </div>
      )}
    </main>
  );
}
