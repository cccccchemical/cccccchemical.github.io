import { notFound } from "next/navigation";
import { requireRole } from "@/lib/rbac";
import { prisma } from "@/lib/db";
import { Role } from "@/lib/enums";
import AppShell from "@/components/AppShell";
import PageHeader from "@/components/PageHeader";
import InventoryForm from "../InventoryForm";

export default async function EditInventoryPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const user = await requireRole(Role.ADMIN, Role.PLANNER);
  const { id } = await params;
  const inv = await prisma.inventory.findUnique({ where: { id }, include: { part: true } });
  if (!inv) notFound();
  return (
    <AppShell user={user}>
      <PageHeader title={`Adjust ${inv.part.partNumber}`} subtitle={inv.part.name} />
      <InventoryForm inv={inv} />
    </AppShell>
  );
}
