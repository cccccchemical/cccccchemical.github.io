import { notFound } from "next/navigation";
import Link from "next/link";
import { requireRole } from "@/lib/rbac";
import { prisma } from "@/lib/db";
import { Role } from "@/lib/enums";
import AppShell from "@/components/AppShell";
import PageHeader from "@/components/PageHeader";
import SupplierForm from "../SupplierForm";

export default async function EditSupplierPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const user = await requireRole(Role.ADMIN, Role.PURCHASING);
  const { id } = await params;
  const supplier = await prisma.supplier.findUnique({
    where: { id },
    include: { partLinks: { include: { part: true } } },
  });
  if (!supplier) notFound();

  return (
    <AppShell user={user}>
      <PageHeader title={`Edit ${supplier.code}`} />
      <SupplierForm supplier={supplier} />

      <div className="card mt-6 max-w-xl">
        <div className="mb-3 flex items-center justify-between">
          <h2 className="font-semibold">Supplied parts</h2>
          <Link href="/part-suppliers" className="text-sm text-brand-600 hover:underline">
            Manage part–supplier mapping →
          </Link>
        </div>
        {supplier.partLinks.length > 0 ? (
          <ul className="divide-y divide-slate-100 text-sm">
            {supplier.partLinks.map((l) => (
              <li key={l.id} className="flex justify-between py-1.5">
                <span>{l.part.partNumber} — {l.part.name}</span>
                <span className="text-slate-500">
                  ${l.unitPrice.toFixed(2)} · MOQ {l.minOrderQty} {l.isPreferred && "· preferred"}
                </span>
              </li>
            ))}
          </ul>
        ) : (
          <p className="text-sm text-slate-500">No parts mapped yet.</p>
        )}
      </div>
    </AppShell>
  );
}
