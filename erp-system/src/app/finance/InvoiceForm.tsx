"use client";

import { useActionState } from "react";
import Link from "next/link";
import SubmitButton from "@/components/SubmitButton";
import { EMPTY_FORM_STATE } from "@/lib/form";
import { createInvoice } from "./actions";

type SupplierOpt = { id: string; label: string; terms: string };
type PoOpt = { id: string; label: string };

export default function InvoiceForm({
  suppliers,
  pos,
}: {
  suppliers: SupplierOpt[];
  pos: PoOpt[];
}) {
  const [state, action] = useActionState(createInvoice, EMPTY_FORM_STATE);
  const fe = state.fieldErrors ?? {};

  return (
    <form action={action} className="card max-w-xl space-y-4">
      <div>
        <label className="label" htmlFor="supplierId">Supplier</label>
        <select id="supplierId" name="supplierId" className="input" defaultValue="">
          <option value="" disabled>Select supplier…</option>
          {suppliers.map((s) => <option key={s.id} value={s.id}>{s.label}</option>)}
        </select>
        {fe.supplierId && <p className="mt-1 text-sm text-red-600">{fe.supplierId}</p>}
        <p className="mt-1 text-xs text-slate-500">Due date is derived automatically from the supplier's payment terms.</p>
      </div>

      <div>
        <label className="label" htmlFor="poId">Linked PO (optional)</label>
        <select id="poId" name="poId" className="input" defaultValue="">
          <option value="">— none —</option>
          {pos.map((p) => <option key={p.id} value={p.id}>{p.label}</option>)}
        </select>
      </div>

      <div className="grid grid-cols-2 gap-4">
        <div>
          <label className="label" htmlFor="invoiceNumber">Invoice number</label>
          <input id="invoiceNumber" name="invoiceNumber" className="input" required />
          {fe.invoiceNumber && <p className="mt-1 text-sm text-red-600">{fe.invoiceNumber}</p>}
        </div>
        <div>
          <label className="label" htmlFor="amount">Amount</label>
          <input id="amount" name="amount" type="number" step="any" min="0" className="input" required />
          {fe.amount && <p className="mt-1 text-sm text-red-600">{fe.amount}</p>}
        </div>
      </div>

      <div>
        <label className="label" htmlFor="invoiceDate">Invoice date</label>
        <input id="invoiceDate" name="invoiceDate" type="date" className="input" required />
        {fe.invoiceDate && <p className="mt-1 text-sm text-red-600">{fe.invoiceDate}</p>}
      </div>

      {state.error && <p className="text-sm text-red-600">{state.error}</p>}

      <div className="flex gap-3">
        <SubmitButton>Create invoice</SubmitButton>
        <Link href="/finance" className="btn-secondary">Cancel</Link>
      </div>
    </form>
  );
}
