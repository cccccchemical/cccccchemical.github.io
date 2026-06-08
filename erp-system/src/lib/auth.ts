import { cookies } from "next/headers";
import { randomBytes } from "crypto";
import { prisma } from "./db";
import { verifyPassword } from "./password";
import type { Role } from "./enums";

export const SESSION_COOKIE = "erp_session";
const SESSION_TTL_MS = 1000 * 60 * 60 * 8; // 8 hours

export type SessionUser = {
  id: string;
  email: string;
  name: string;
  role: Role;
  supplierId: string | null;
};

function newToken(): string {
  return randomBytes(32).toString("hex");
}

/** Validate credentials and create a DB-backed session + httpOnly cookie. */
export async function login(
  email: string,
  password: string,
): Promise<SessionUser | null> {
  const user = await prisma.user.findUnique({
    where: { email: email.toLowerCase().trim() },
  });
  if (!user || !user.active) return null;

  const ok = await verifyPassword(password, user.passwordHash);
  if (!ok) return null;

  const token = newToken();
  const expiresAt = new Date(Date.now() + SESSION_TTL_MS);
  await prisma.session.create({ data: { token, userId: user.id, expiresAt } });

  const jar = await cookies();
  jar.set(SESSION_COOKIE, token, {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    path: "/",
    expires: expiresAt,
  });

  return toSessionUser(user);
}

/** Destroy the current session (logout). */
export async function logout(): Promise<void> {
  const jar = await cookies();
  const token = jar.get(SESSION_COOKIE)?.value;
  if (token) {
    await prisma.session.deleteMany({ where: { token } });
    jar.delete(SESSION_COOKIE);
  }
}

/** Resolve the current user from the session cookie, or null. */
export async function getCurrentUser(): Promise<SessionUser | null> {
  const jar = await cookies();
  const token = jar.get(SESSION_COOKIE)?.value;
  if (!token) return null;

  const session = await prisma.session.findUnique({
    where: { token },
    include: { user: true },
  });
  if (!session) return null;

  if (session.expiresAt < new Date()) {
    await prisma.session.delete({ where: { id: session.id } }).catch(() => {});
    return null;
  }
  if (!session.user.active) return null;

  return toSessionUser(session.user);
}

function toSessionUser(u: {
  id: string;
  email: string;
  name: string;
  role: string;
  supplierId: string | null;
}): SessionUser {
  return {
    id: u.id,
    email: u.email,
    name: u.name,
    role: u.role as Role,
    supplierId: u.supplierId,
  };
}
