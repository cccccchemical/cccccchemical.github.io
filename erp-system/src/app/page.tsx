import { redirect } from "next/navigation";
import { getCurrentUser } from "@/lib/auth";
import { Role } from "@/lib/enums";

export default async function Home() {
  const user = await getCurrentUser();
  if (!user) redirect("/login");
  // Suppliers land in their portal; staff go to the internal dashboard.
  if (user.role === Role.SUPPLIER) redirect("/supplier");
  redirect("/dashboard");
}
