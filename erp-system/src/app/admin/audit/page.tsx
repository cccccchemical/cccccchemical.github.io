import { requireRole } from "@/lib/rbac";
import { prisma } from "@/lib/db";
import { Role } from "@/lib/enums";
import AppShell from "@/components/AppShell";
import PageHeader from "@/components/PageHeader";

export default async function AuditPage({
  searchParams,
}: {
  searchParams: Promise<{ page?: string }>;
}) {
  const user = await requireRole(Role.ADMIN);
  const { page } = await searchParams;
  const pageNum = Math.max(1, Number(page) || 1);
  const pageSize = 50;

  const [logs, total] = await Promise.all([
    prisma.auditLog.findMany({
      orderBy: { createdAt: "desc" },
      skip: (pageNum - 1) * pageSize,
      take: pageSize,
    }),
    prisma.auditLog.count(),
  ]);
  const pages = Math.ceil(total / pageSize);

  return (
    <AppShell user={user}>
      <PageHeader title="Audit Log" subtitle={`${total} recorded events`} />
      <div className="card overflow-x-auto p-0">
        <table className="min-w-full divide-y divide-slate-100 text-sm">
          <thead className="bg-slate-50">
            <tr>
              <th className="table-th">When</th>
              <th className="table-th">Actor</th>
              <th className="table-th">Action</th>
              <th className="table-th">Entity</th>
              <th className="table-th">Summary</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {logs.map((l) => (
              <tr key={l.id}>
                <td className="table-td whitespace-nowrap text-slate-500">
                  {l.createdAt.toLocaleString("en-US")}
                </td>
                <td className="table-td">{l.actorEmail ?? "system"}</td>
                <td className="table-td"><span className="badge bg-slate-100 text-slate-600">{l.action}</span></td>
                <td className="table-td text-slate-500">{l.entityType}</td>
                <td className="table-td">{l.summary}</td>
              </tr>
            ))}
            {logs.length === 0 && (
              <tr><td colSpan={5} className="table-td text-center text-slate-400">No audit events yet.</td></tr>
            )}
          </tbody>
        </table>
      </div>

      {pages > 1 && (
        <div className="mt-4 flex items-center gap-3 text-sm">
          {pageNum > 1 && <a href={`/admin/audit?page=${pageNum - 1}`} className="btn-secondary">← Prev</a>}
          <span className="text-slate-500">Page {pageNum} of {pages}</span>
          {pageNum < pages && <a href={`/admin/audit?page=${pageNum + 1}`} className="btn-secondary">Next →</a>}
        </div>
      )}
    </AppShell>
  );
}
