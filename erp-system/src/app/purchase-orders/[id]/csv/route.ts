import { prisma } from "@/lib/db";
import { requireRole } from "@/lib/rbac";
import { Role } from "@/lib/enums";

function csvCell(v: string | number): string {
  const s = String(v);
  return /[",\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
}

// GET /purchase-orders/[id]/csv — per-supplier order file (CSV).
export async function GET(
  _req: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  await requireRole(Role.ADMIN, Role.PURCHASING);
  const { id } = await params;
  const po = await prisma.purchaseOrder.findUnique({
    where: { id },
    include: { supplier: true, lines: { include: { part: true } } },
  });
  if (!po) return new Response("Not found", { status: 404 });

  const header = ["PO Number", "Supplier", "Status", "Part Number", "Part Name", "Order Qty", "Unit Price", "Line Total"];
  const rows = po.lines.map((l) => [
    po.poNumber,
    po.supplier.name,
    po.status,
    l.part.partNumber,
    l.part.name,
    l.orderQty,
    l.unitPrice,
    l.lineTotal,
  ]);
  const total = po.lines.reduce((s, l) => s + l.lineTotal, 0);
  rows.push(["", "", "", "", "", "", "TOTAL", total]);

  const csv = [header, ...rows].map((r) => r.map(csvCell).join(",")).join("\n");

  return new Response(csv, {
    headers: {
      "Content-Type": "text/csv; charset=utf-8",
      "Content-Disposition": `attachment; filename="${po.poNumber}.csv"`,
    },
  });
}
