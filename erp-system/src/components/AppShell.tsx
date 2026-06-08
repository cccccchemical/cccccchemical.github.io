import Link from "next/link";
import type { SessionUser } from "@/lib/auth";
import { Role } from "@/lib/enums";

type NavItem = { href: string; label: string; roles: Role[] };

// Internal-staff navigation. Items are filtered by the current user's role.
// Routes are wired up module-by-module across the build sequence.
const NAV: NavItem[] = [
  { href: "/dashboard", label: "Dashboard", roles: [Role.ADMIN, Role.PLANNER, Role.PURCHASING, Role.FINANCE] },
  { href: "/parts", label: "Parts", roles: [Role.ADMIN, Role.PLANNER, Role.PURCHASING] },
  { href: "/bom", label: "BOM", roles: [Role.ADMIN, Role.PLANNER] },
  { href: "/suppliers", label: "Suppliers", roles: [Role.ADMIN, Role.PURCHASING, Role.FINANCE] },
  { href: "/inventory", label: "Inventory", roles: [Role.ADMIN, Role.PLANNER] },
  { href: "/customers", label: "Customers", roles: [Role.ADMIN, Role.PLANNER] },
  { href: "/demand", label: "Demand", roles: [Role.ADMIN, Role.PLANNER] },
  { href: "/planning", label: "Run Planning", roles: [Role.ADMIN, Role.PLANNER] },
  { href: "/purchase-orders", label: "Purchase Orders", roles: [Role.ADMIN, Role.PURCHASING] },
  { href: "/receiving", label: "Receiving", roles: [Role.ADMIN, Role.PURCHASING, Role.PLANNER] },
  { href: "/work-orders", label: "Work Orders", roles: [Role.ADMIN, Role.PLANNER] },
  { href: "/finance", label: "Finance", roles: [Role.ADMIN, Role.FINANCE] },
  { href: "/admin/audit", label: "Audit Log", roles: [Role.ADMIN] },
  { href: "/admin/users", label: "Users", roles: [Role.ADMIN] },
];

const ROLE_LABEL: Record<Role, string> = {
  ADMIN: "Admin",
  PLANNER: "Planner",
  PURCHASING: "Purchasing",
  FINANCE: "Finance",
  SUPPLIER: "Supplier",
};

export default function AppShell({
  user,
  children,
}: {
  user: SessionUser;
  children: React.ReactNode;
}) {
  const items = NAV.filter((i) => i.roles.includes(user.role));

  return (
    <div className="flex min-h-screen">
      <aside className="hidden w-60 shrink-0 flex-col border-r border-slate-200 bg-white md:flex">
        <div className="border-b border-slate-200 px-5 py-4">
          <p className="text-sm font-bold text-slate-900">Seat ERP</p>
          <p className="text-xs text-slate-500">MES · Finance</p>
        </div>
        <nav className="flex-1 space-y-0.5 overflow-y-auto p-3">
          {items.map((i) => (
            <Link
              key={i.href}
              href={i.href}
              className="block rounded-md px-3 py-2 text-sm text-slate-700 hover:bg-slate-100"
            >
              {i.label}
            </Link>
          ))}
        </nav>
      </aside>

      <div className="flex min-w-0 flex-1 flex-col">
        <header className="flex items-center justify-between border-b border-slate-200 bg-white px-6 py-3">
          <div className="md:hidden">
            <Link href="/dashboard" className="text-sm font-bold">
              Seat ERP
            </Link>
          </div>
          <div className="ml-auto flex items-center gap-4">
            <div className="text-right">
              <p className="text-sm font-medium text-slate-800">{user.name}</p>
              <p className="text-xs text-slate-500">{ROLE_LABEL[user.role]}</p>
            </div>
            <form action="/logout" method="post">
              <button type="submit" className="btn-secondary">
                Sign out
              </button>
            </form>
          </div>
        </header>
        <main className="flex-1 p-6">{children}</main>
      </div>
    </div>
  );
}
