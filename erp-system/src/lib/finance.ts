import { prisma } from "./db";
import { InvoiceStatus } from "./enums";
import { notifyFinance } from "./notify";
import { fmtDate, fmtMoney, daysBetween } from "./format";

/** Global default reminder lead time (days before due) from env. */
export function globalReminderLeadDays(): number {
  const n = Number(process.env.REMINDER_LEAD_DAYS);
  return Number.isFinite(n) && n >= 0 ? n : 7;
}

export type ReminderRun = {
  checked: number;
  markedDueSoon: number;
  markedOverdue: number;
  remindersSent: number;
};

/**
 * Daily reminder job. For every non-paid invoice:
 *  - recompute status: OVERDUE if past due, DUE_SOON if within the supplier's
 *    (or global) reminder lead window, else OPEN.
 *  - send a reminder notification to Finance for invoices entering/at
 *    DUE_SOON or OVERDUE.
 *
 * Idempotent: only sends a reminder when an invoice transitions into a
 * DUE_SOON/OVERDUE state, so running it repeatedly in a day won't re-spam.
 */
export async function runReminders(now: Date = new Date()): Promise<ReminderRun> {
  const globalLead = globalReminderLeadDays();
  const invoices = await prisma.apInvoice.findMany({
    where: { status: { not: InvoiceStatus.PAID } },
    include: { supplier: true, po: true },
  });

  const run: ReminderRun = { checked: invoices.length, markedDueSoon: 0, markedOverdue: 0, remindersSent: 0 };

  for (const inv of invoices) {
    const lead = inv.supplier.reminderLeadDays ?? globalLead;
    const daysToDue = daysBetween(now, inv.dueDate);

    let nextStatus: string;
    if (daysToDue < 0) nextStatus = InvoiceStatus.OVERDUE;
    else if (daysToDue <= lead) nextStatus = InvoiceStatus.DUE_SOON;
    else nextStatus = InvoiceStatus.OPEN;

    if (nextStatus === inv.status) continue;

    await prisma.apInvoice.update({ where: { id: inv.id }, data: { status: nextStatus } });

    if (nextStatus === InvoiceStatus.OVERDUE) {
      run.markedOverdue += 1;
      await notifyFinance(
        `OVERDUE: ${inv.invoiceNumber} (${inv.supplier.name})`,
        `Invoice ${inv.invoiceNumber} for ${fmtMoney(inv.amount, inv.currency)} was due ${fmtDate(inv.dueDate)} (${-daysToDue} days ago).`,
      );
      run.remindersSent += 1;
    } else if (nextStatus === InvoiceStatus.DUE_SOON) {
      run.markedDueSoon += 1;
      await notifyFinance(
        `Due soon: ${inv.invoiceNumber} (${inv.supplier.name})`,
        `Invoice ${inv.invoiceNumber} for ${fmtMoney(inv.amount, inv.currency)} is due ${fmtDate(inv.dueDate)} (in ${daysToDue} days). Terms: ${inv.supplier.paymentTerms}.`,
      );
      run.remindersSent += 1;
    }
  }

  return run;
}
