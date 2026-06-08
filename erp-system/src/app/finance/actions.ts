"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { z } from "zod";
import { prisma } from "@/lib/db";
import { requireRole } from "@/lib/rbac";
import { audit } from "@/lib/audit";
import { Role, InvoiceStatus } from "@/lib/enums";
import { computeDueDate } from "@/lib/paymentTerms";
import { runReminders } from "@/lib/finance";
import { type FormState, zodFieldErrors, str, optStr, num } from "@/lib/form";

const schema = z.object({
  supplierId: z.string().min(1, "Supplier is required"),
  poId: z.string().nullable(),
  invoiceNumber: z.string().min(1, "Invoice number is required").max(60),
  amount: z.number().positive("Amount must be > 0"),
  invoiceDate: z.string().min(1, "Invoice date is required"),
});

export async function createInvoice(
  _prev: FormState,
  formData: FormData,
): Promise<FormState> {
  const actor = await requireRole(Role.ADMIN, Role.FINANCE);

  const parsed = schema.safeParse({
    supplierId: str(formData.get("supplierId")),
    poId: optStr(formData.get("poId")),
    invoiceNumber: str(formData.get("invoiceNumber")),
    amount: num(formData.get("amount")),
    invoiceDate: str(formData.get("invoiceDate")),
  });
  if (!parsed.success) return { fieldErrors: zodFieldErrors(parsed.error) };
  const { supplierId, poId, invoiceNumber, amount, invoiceDate } = parsed.data;

  const dupe = await prisma.apInvoice.findUnique({ where: { invoiceNumber } });
  if (dupe) return { fieldErrors: { invoiceNumber: "Invoice number already exists" } };

  const supplier = await prisma.supplier.findUnique({ where: { id: supplierId } });
  if (!supplier) return { error: "Supplier not found." };

  const invDate = new Date(invoiceDate);
  const dueDate = computeDueDate(invDate, supplier.paymentTerms);

  const inv = await prisma.apInvoice.create({
    data: {
      supplierId,
      poId: poId || null,
      invoiceNumber,
      amount,
      invoiceDate: invDate,
      dueDate,
      status: InvoiceStatus.OPEN,
    },
  });
  await audit({
    actor, action: "INVOICE_CREATE", entityType: "ApInvoice", entityId: inv.id,
    summary: `Created invoice ${invoiceNumber} (${supplier.name}), due ${dueDate.toISOString().slice(0, 10)}`,
  });

  revalidatePath("/finance");
  redirect("/finance");
}

export async function markPaid(formData: FormData): Promise<void> {
  const actor = await requireRole(Role.ADMIN, Role.FINANCE);
  const id = str(formData.get("id"));
  const inv = await prisma.apInvoice.findUnique({ where: { id } });
  if (!inv || inv.status === InvoiceStatus.PAID) return;
  await prisma.apInvoice.update({ where: { id }, data: { status: InvoiceStatus.PAID, paidDate: new Date() } });
  await audit({ actor, action: "INVOICE_PAY", entityType: "ApInvoice", entityId: id, summary: `Marked ${inv.invoiceNumber} paid` });
  revalidatePath("/finance");
}

export async function runRemindersNow(): Promise<void> {
  await requireRole(Role.ADMIN, Role.FINANCE);
  await runReminders();
  revalidatePath("/finance");
}
