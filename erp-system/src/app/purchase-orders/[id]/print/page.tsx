import { notFound } from "next/navigation";
import Image from "next/image";
import { requireRole } from "@/lib/rbac";
import { prisma } from "@/lib/db";
import { Role } from "@/lib/enums";
import { fmtDate, fmtMoney } from "@/lib/format";
import { poQrDataUrl, poPortalUrl } from "@/lib/qr";
import PrintButton from "@/components/PrintButton";

// Print-friendly per-supplier PO document (print to PDF from the browser).
// Includes the QR code so it can be scanned from a printed sheet.
export default async function PrintPOPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  await requireRole(Role.ADMIN, Role.PURCHASING);
  const { id } = await params;
  const po = await prisma.purchaseOrder.findUnique({
    where: { id },
    include: { supplier: true, lines: { include: { part: true } } },
  });
  if (!po) notFound();

  const total = po.lines.reduce((s, l) => s + l.lineTotal, 0);
  const qr = await poQrDataUrl(po.qrToken);

  return (
    <main className="mx-auto max-w-3xl bg-white p-10 text-slate-900">
      <div className="flex items-start justify-between border-b border-slate-300 pb-4">
        <div>
          <h1 className="text-2xl font-bold">Purchase Order</h1>
          <p className="text-lg font-medium">{po.poNumber}</p>
          <p className="text-sm text-slate-500">Status: {po.status}</p>
        </div>
        <div className="text-center">
          <Image src={qr} alt="PO QR" width={130} height={130} unoptimized />
          <p className="mt-1 text-[10px] text-slate-500">Scan to confirm / ship</p>
        </div>
      </div>

      <div className="mt-6 grid grid-cols-2 gap-6 text-sm">
        <div>
          <p className="font-semibold text-slate-500">Supplier</p>
          <p>{po.supplier.name}</p>
          {po.supplier.email && <p>{po.supplier.email}</p>}
          <p>Payment terms: {po.supplier.paymentTerms}</p>
        </div>
        <div className="text-right">
          <p><span className="text-slate-500">Issued:</span> {fmtDate(po.issuedDate)}</p>
          <p><span className="text-slate-500">Expected:</span> {fmtDate(po.expectedDeliveryDate)}</p>
        </div>
      </div>

      <table className="mt-6 w-full border-collapse text-sm">
        <thead>
          <tr className="border-b-2 border-slate-300 text-left">
            <th className="py-2">Part #</th>
            <th className="py-2">Description</th>
            <th className="py-2 text-right">Qty</th>
            <th className="py-2 text-right">Unit price</th>
            <th className="py-2 text-right">Line total</th>
          </tr>
        </thead>
        <tbody>
          {po.lines.map((l) => (
            <tr key={l.id} className="border-b border-slate-200">
              <td className="py-2">{l.part.partNumber}</td>
              <td className="py-2">{l.part.name}</td>
              <td className="py-2 text-right">{l.orderQty}</td>
              <td className="py-2 text-right">{fmtMoney(l.unitPrice)}</td>
              <td className="py-2 text-right">{fmtMoney(l.lineTotal)}</td>
            </tr>
          ))}
        </tbody>
        <tfoot>
          <tr className="font-bold">
            <td className="py-2" colSpan={4}>Total</td>
            <td className="py-2 text-right">{fmtMoney(total)}</td>
          </tr>
        </tfoot>
      </table>

      <p className="mt-6 break-all text-[10px] text-slate-400">{poPortalUrl(po.qrToken)}</p>

      <div className="mt-8 print:hidden">
        <PrintButton />
      </div>
    </main>
  );
}
