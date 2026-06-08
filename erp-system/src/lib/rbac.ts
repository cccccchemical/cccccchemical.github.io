import { redirect } from "next/navigation";
import { getCurrentUser, type SessionUser } from "./auth";
import { Role } from "./enums";

/** Throw-style guard for server components / actions: require a logged-in user. */
export async function requireUser(): Promise<SessionUser> {
  const user = await getCurrentUser();
  if (!user) redirect("/login");
  return user;
}

/** Require the user to hold one of the allowed roles, else redirect. */
export async function requireRole(
  ...allowed: Role[]
): Promise<SessionUser> {
  const user = await requireUser();
  if (!allowed.includes(user.role)) redirect("/unauthorized");
  return user;
}

/** Internal-staff roles (everyone except external suppliers). */
export const STAFF_ROLES: Role[] = [
  Role.ADMIN,
  Role.PLANNER,
  Role.PURCHASING,
  Role.FINANCE,
];

export async function requireStaff(): Promise<SessionUser> {
  return requireRole(...STAFF_ROLES);
}

/** Require a supplier portal user; returns the user (with supplierId set). */
export async function requireSupplier(): Promise<SessionUser> {
  const user = await requireRole(Role.SUPPLIER);
  if (!user.supplierId) redirect("/unauthorized");
  return user;
}

export function hasRole(user: SessionUser | null, ...allowed: Role[]): boolean {
  return !!user && allowed.includes(user.role);
}
