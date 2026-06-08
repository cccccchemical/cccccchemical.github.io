import Link from "next/link";
import { requireRole } from "@/lib/rbac";
import { prisma } from "@/lib/db";
import { Role } from "@/lib/enums";
import { fmtDate } from "@/lib/format";
import AppShell from "@/components/AppShell";
import PageHeader from "@/components/PageHeader";

const STATUS_STYLE: Record<string, string> = {
  OPEN: "bg-blue-100 text-blue-700",
  PLANNED: "bg-indigo-100 text-indigo-700",
  IN_PRODUCTION: "bg-amber-100 text-amber-700",
  FULFILLED: "bg-green-100 text-green-700",
  CANCELLED: "bg-slate-200 text-slate-500",
};

export default async function DemandPage() {
  const user = await requireRole(Role.ADMIN, Role.PLANNER);
  const demands = await prisma.customerDemand.findMany({
    include: { customer: true, part: true },
    orderBy: [{ status: "asc" }, { dueDate: "asc" }],
  });

  return (
    <AppShell user={user}>
      <PageHeader
        title="Customer Demand"
        subtitle="Sales orders — (part number, quantity, due date). The trigger for Run Planning."
        action={{ href: "/demand/new", label: "New demand" }}
      />
      <div className="card overflow-x-auto p-0">
        <table className="min-w-full divide-y divide-slate-100">
          <thead className="bg-slate-50">
            <tr>
              <th className="table-th">Customer</th>
              <th className="table-th">Part</th>
              <th className="table-th">Qty</th>
              <th className="table-th">Due date</th>
              <th className="table-th">Status</th>
              <th className="table-th"></th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {demands.map((d) => (
              <tr key={d.id} className="hover:bg-slate-50">
                <td className="table-td">{d.customer.name}</td>
                <td className="table-td">
                  <span className="font-medium">{d.part.partNumber}</span>
                  <span className="ml-2 text-slate-400">{d.part.name}</span>
                </td>
                <td className="table-td">{d.quantity}</td>
                <td className="table-td">{fmtDate(d.dueDate)}</td>
                <td className="table-td">
                  <span className={`badge ${STATUS_STYLE[d.status] ?? "bg-slate-100 text-slate-600"}`}>{d.status}</span>
                </td>
                <td className="table-td text-right">
                  <Link href={`/demand/${d.id}`} className="text-brand-600 hover:underline">Edit</Link>
                </td>
              </tr>
            ))}
            {demands.length === 0 && (
              <tr><td colSpan={6} className="table-td text-center text-slate-400">No demand yet.</td></tr>
            )}
          </tbody>
        </table>
      </div>

      <p className="mt-4 text-sm text-slate-500">
        Ready to plan? Head to <Link href="/planning" className="text-brand-600 hover:underline">Run Planning</Link> to
        explode the BOM and generate per-supplier draft POs.
      </p>
    </AppShell>
  );
}
