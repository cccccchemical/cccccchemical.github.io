import { requireRole } from "@/lib/rbac";
import { prisma } from "@/lib/db";
import { Role } from "@/lib/enums";
import AppShell from "@/components/AppShell";
import PageHeader from "@/components/PageHeader";
import NewUserForm from "./NewUserForm";
import { toggleUserActive } from "./actions";

export default async function UsersPage() {
  const user = await requireRole(Role.ADMIN);
  const [users, suppliers] = await Promise.all([
    prisma.user.findMany({ include: { supplier: true }, orderBy: { createdAt: "asc" } }),
    prisma.supplier.findMany({ orderBy: { name: "asc" } }),
  ]);

  return (
    <AppShell user={user}>
      <PageHeader title="Users" subtitle="Manage accounts and roles" />

      <div className="card mb-6">
        <h2 className="mb-3 font-semibold">Add user</h2>
        <NewUserForm suppliers={suppliers.map((s) => ({ id: s.id, label: s.name }))} />
      </div>

      <div className="card overflow-x-auto p-0">
        <table className="min-w-full divide-y divide-slate-100 text-sm">
          <thead className="bg-slate-50">
            <tr>
              <th className="table-th">Name</th>
              <th className="table-th">Email</th>
              <th className="table-th">Role</th>
              <th className="table-th">Supplier</th>
              <th className="table-th">Active</th>
              <th className="table-th"></th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {users.map((u) => (
              <tr key={u.id}>
                <td className="table-td font-medium">{u.name}</td>
                <td className="table-td">{u.email}</td>
                <td className="table-td"><span className="badge bg-slate-100 text-slate-600">{u.role}</span></td>
                <td className="table-td">{u.supplier?.name ?? "—"}</td>
                <td className="table-td">
                  {u.active
                    ? <span className="badge bg-green-100 text-green-700">Active</span>
                    : <span className="badge bg-slate-200 text-slate-500">Inactive</span>}
                </td>
                <td className="table-td text-right">
                  {u.id !== user.id && (
                    <form action={toggleUserActive}>
                      <input type="hidden" name="id" value={u.id} />
                      <button className="text-brand-600 hover:underline">{u.active ? "Deactivate" : "Activate"}</button>
                    </form>
                  )}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </AppShell>
  );
}
