import { NextResponse } from "next/server";
import { logout } from "@/lib/auth";

// POST /logout — clears the session and redirects to login.
export async function POST(req: Request) {
  await logout();
  return NextResponse.redirect(new URL("/login", req.url));
}
