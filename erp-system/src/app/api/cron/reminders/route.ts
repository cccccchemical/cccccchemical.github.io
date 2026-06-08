import { NextResponse } from "next/server";
import { runReminders } from "@/lib/finance";

// GET /api/cron/reminders — scheduled daily by a cron / serverless scheduler.
// Protect with CRON_SECRET: callers must send `?key=<secret>` or
// `Authorization: Bearer <secret>`. If CRON_SECRET is unset (dev), allow.
export async function GET(req: Request) {
  const secret = process.env.CRON_SECRET;
  if (secret) {
    const url = new URL(req.url);
    const key = url.searchParams.get("key");
    const auth = req.headers.get("authorization");
    const ok = key === secret || auth === `Bearer ${secret}`;
    if (!ok) return NextResponse.json({ error: "unauthorized" }, { status: 401 });
  }

  const result = await runReminders();
  return NextResponse.json({ ok: true, ...result });
}
