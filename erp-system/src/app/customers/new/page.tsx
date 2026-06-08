import { requireRole } from "@/lib/rbac";
import { Role } from "@/lib/enums";
import AppShell from "@/components/AppShell";
import PageHeader from "@/components/PageHeader";
import CustomerForm from "../CustomerForm";

export default async function NewCustomerPage() {
  const user = await requireRole(Role.ADMIN, Role.PLANNER);
  return (
    <AppShell user={user}>
      <PageHeader title="New customer" />
      <CustomerForm />
    </AppShell>
  );
}
