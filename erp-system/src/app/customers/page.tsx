import Link from "next/link";
import { requireRole } from "@/lib/rbac";
import { prisma } from "@/lib/db";
import { Role } from "@/lib/enums";
import AppShell from "@/components/AppShell";
import PageHeader from "@/components/PageHeader";

export default async function CustomersPage() {
  const user = await requireRole(Role.ADMIN, Role.PLANNER);
  const customers = await prisma.customer.findMany({ orderBy: { code: "asc" } });

  return (
    <AppShell user={user}>
      <PageHeader title="Customers" action={{ href: "/customers/new", label: "New customer" }} />
      <div className="card overflow-x-auto p-0">
        <table className="min-w-full divide-y divide-slate-100">
          <thead className="bg-slate-50">
            <tr>
              <th className="table-th">Code</th>
              <th className="table-th">Name</th>
              <th className="table-th">Contact</th>
              <th className="table-th">Email</th>
              <th className="table-th"></th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {customers.map((c) => (
              <tr key={c.id} className="hover:bg-slate-50">
                <td className="table-td font-medium">{c.code}</td>
                <td className="table-td">{c.name}</td>
                <td className="table-td">{c.contact ?? "—"}</td>
                <td className="table-td">{c.email ?? "—"}</td>
                <td className="table-td text-right">
                  <Link href={`/customers/${c.id}`} className="text-brand-600 hover:underline">Edit</Link>
                </td>
              </tr>
            ))}
            {customers.length === 0 && (
              <tr><td colSpan={5} className="table-td text-center text-slate-400">No customers yet.</td></tr>
            )}
          </tbody>
        </table>
      </div>
    </AppShell>
  );
}
