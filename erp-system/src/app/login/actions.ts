"use server";

import { redirect } from "next/navigation";
import { z } from "zod";
import { login } from "@/lib/auth";
import { audit } from "@/lib/audit";
import { Role } from "@/lib/enums";

const schema = z.object({
  email: z.string().email(),
  password: z.string().min(1),
  next: z.string().optional(),
});

/** Only allow same-origin relative redirects (defend against open redirect). */
function safeNext(next?: string): string | null {
  if (!next) return null;
  if (!next.startsWith("/") || next.startsWith("//")) return null;
  return next;
}

export type LoginState = { error?: string };

export async function loginAction(
  _prev: LoginState,
  formData: FormData,
): Promise<LoginState> {
  const parsed = schema.safeParse({
    email: formData.get("email"),
    password: formData.get("password"),
    next: formData.get("next") ?? undefined,
  });
  if (!parsed.success) {
    return { error: "Enter a valid email and password." };
  }

  const user = await login(parsed.data.email, parsed.data.password);
  if (!user) {
    return { error: "Invalid email or password." };
  }

  await audit({
    actor: user,
    action: "LOGIN",
    entityType: "User",
    entityId: user.id,
    summary: `${user.email} signed in`,
  });

  const dest = safeNext(parsed.data.next);
  redirect(dest ?? (user.role === Role.SUPPLIER ? "/supplier" : "/dashboard"));
}
