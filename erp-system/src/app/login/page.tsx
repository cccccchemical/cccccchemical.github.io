import { redirect } from "next/navigation";
import { getCurrentUser } from "@/lib/auth";
import { Role } from "@/lib/enums";
import LoginForm from "./LoginForm";

export default async function LoginPage({
  searchParams,
}: {
  searchParams: Promise<{ next?: string }>;
}) {
  const user = await getCurrentUser();
  if (user) redirect(user.role === Role.SUPPLIER ? "/supplier" : "/dashboard");
  const { next } = await searchParams;

  return (
    <main className="flex min-h-screen items-center justify-center px-4">
      <div className="w-full max-w-md">
        <div className="mb-8 text-center">
          <h1 className="text-2xl font-bold text-slate-900">
            Seat&nbsp;ERP&nbsp;·&nbsp;MES&nbsp;·&nbsp;Finance
          </h1>
          <p className="mt-1 text-sm text-slate-500">
            Sign in to continue
          </p>
        </div>
        <div className="card">
          <LoginForm next={next} />
        </div>
        <DemoCredentials />
      </div>
    </main>
  );
}

function DemoCredentials() {
  const rows: [string, string][] = [
    ["admin@seatco.example", "Admin"],
    ["planner@seatco.example", "Planner / Production"],
    ["purchasing@seatco.example", "Purchasing"],
    ["finance@seatco.example", "Finance"],
    ["sales@frameworks.example", "Supplier portal"],
  ];
  return (
    <div className="mt-6 rounded-lg border border-slate-200 bg-white/60 p-4 text-xs text-slate-500">
      <p className="mb-2 font-semibold text-slate-600">
        Demo logins (password: <code>password123</code>)
      </p>
      <ul className="space-y-1">
        {rows.map(([email, role]) => (
          <li key={email} className="flex justify-between gap-4">
            <code className="text-slate-700">{email}</code>
            <span>{role}</span>
          </li>
        ))}
      </ul>
    </div>
  );
}
