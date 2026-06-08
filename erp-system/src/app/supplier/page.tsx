import Link from "next/link";
import { requireSupplier } from "@/lib/rbac";
import { prisma } from "@/lib/db";

// Supplier portal landing. Strictly scoped to the logged-in supplier.
// Order detail + confirm/ship actions are added in the Supplier Portal module.
export default async function SupplierHome() {
  const user = await requireSupplier();

  const supplier = await prisma.supplier.findUnique({
    where: { id: user.supplierId! },
    include: {
      purchaseOrders: {
        where: { status: { not: "DRAFT" } },
        orderBy: { createdAt: "desc" },
      },
    },
  });

  return (
    <div className="mx-auto max-w-3xl p-6">
      <header className="mb-6 flex items-center justify-between">
        <div>
          <h1 className="text-xl font-bold">{supplier?.name} — Supplier Portal</h1>
          <p className="text-sm text-slate-500">{user.email}</p>
        </div>
        <form action="/logout" method="post">
          <button className="btn-secondary">Sign out</button>
        </form>
      </header>

      <div className="card">
        <h2 className="mb-3 text-lg font-semibold">Your purchase orders</h2>
        {supplier && supplier.purchaseOrders.length > 0 ? (
          <ul className="divide-y divide-slate-100">
            {supplier.purchaseOrders.map((po) => (
              <li key={po.id} className="flex items-center justify-between py-2">
                <span className="font-medium">{po.poNumber}</span>
                <span className="badge bg-slate-100 text-slate-600">
                  {po.status}
                </span>
                <Link
                  href={`/supplier/po/${po.qrToken}`}
                  className="text-sm text-brand-600 hover:underline"
                >
                  View
                </Link>
              </li>
            ))}
          </ul>
        ) : (
          <p className="text-sm text-slate-500">
            No issued purchase orders yet.
          </p>
        )}
      </div>
    </div>
  );
}
