import { notFound } from "next/navigation";
import { requireRole } from "@/lib/rbac";
import { prisma } from "@/lib/db";
import { Role } from "@/lib/enums";
import AppShell from "@/components/AppShell";
import PageHeader from "@/components/PageHeader";
import PartForm from "../PartForm";

export default async function EditPartPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const user = await requireRole(Role.ADMIN, Role.PLANNER, Role.PURCHASING);
  const { id } = await params;
  const part = await prisma.part.findUnique({ where: { id } });
  if (!part) notFound();

  return (
    <AppShell user={user}>
      <PageHeader title={`Edit ${part.partNumber}`} />
      <PartForm part={part} />
    </AppShell>
  );
}
