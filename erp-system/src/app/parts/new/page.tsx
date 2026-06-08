import { requireRole } from "@/lib/rbac";
import { Role } from "@/lib/enums";
import AppShell from "@/components/AppShell";
import PageHeader from "@/components/PageHeader";
import PartForm from "../PartForm";

export default async function NewPartPage() {
  const user = await requireRole(Role.ADMIN, Role.PLANNER, Role.PURCHASING);
  return (
    <AppShell user={user}>
      <PageHeader title="New part" />
      <PartForm />
    </AppShell>
  );
}
