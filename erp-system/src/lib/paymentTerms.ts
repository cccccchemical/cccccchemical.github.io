import { PaymentTerms } from "./enums";

/**
 * Derive an invoice due date from its invoice date and the supplier's payment
 * terms.
 *
 *  - NET_n : invoiceDate + n days
 *  - EOM_n : end of the invoice's month, then + n days
 *            (interpreted as "end-of-month + n days")
 */
export function computeDueDate(invoiceDate: Date, terms: string): Date {
  const d = new Date(invoiceDate);
  switch (terms) {
    case PaymentTerms.NET_30:
      return addDays(d, 30);
    case PaymentTerms.NET_60:
      return addDays(d, 60);
    case PaymentTerms.NET_90:
      return addDays(d, 90);
    case PaymentTerms.EOM_30:
      return addDays(endOfMonth(d), 30);
    case PaymentTerms.EOM_60:
      return addDays(endOfMonth(d), 60);
    default:
      return addDays(d, 30);
  }
}

export function addDays(date: Date, days: number): Date {
  const d = new Date(date);
  d.setDate(d.getDate() + days);
  return d;
}

export function endOfMonth(date: Date): Date {
  // Day 0 of the next month = last day of this month.
  return new Date(date.getFullYear(), date.getMonth() + 1, 0);
}

export function describeTerms(terms: string): string {
  switch (terms) {
    case PaymentTerms.NET_30: return "Net 30 days";
    case PaymentTerms.NET_60: return "Net 60 days";
    case PaymentTerms.NET_90: return "Net 90 days";
    case PaymentTerms.EOM_30: return "End of month + 30 days";
    case PaymentTerms.EOM_60: return "End of month + 60 days";
    default: return terms;
  }
}
