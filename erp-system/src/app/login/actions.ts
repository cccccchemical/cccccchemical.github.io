"use server";

import { redirect } from "next/navigation";
import { z } from "zod";
import { login } from "@/lib/auth";
import { audit } from "@/lib/audit";
import { Role } from "@/lib/enums";

const schema = z.object({
  email: z.string().email(),
  password: z.string().min(1),
});

export type LoginState = { error?: string };

export async function loginAction(
  _prev: LoginState,
  formData: FormData,
): Promise<LoginState> {
  const parsed = schema.safeParse({
    email: formData.get("email"),
    password: formData.get("password"),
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

  redirect(user.role === Role.SUPPLIER ? "/supplier" : "/dashboard");
}
