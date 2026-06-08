import { requireRole } from "@/lib/rbac";
import { Role } from "@/lib/enums";
import AppShell from "@/components/AppShell";
import PageHeader from "@/components/PageHeader";
import SupplierForm from "../SupplierForm";

export default async function NewSupplierPage() {
  const user = await requireRole(Role.ADMIN, Role.PURCHASING);
  return (
    <AppShell user={user}>
      <PageHeader title="New supplier" />
      <SupplierForm />
    </AppShell>
  );
}
