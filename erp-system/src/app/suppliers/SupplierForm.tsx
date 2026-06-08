"use client";

import { useActionState } from "react";
import Link from "next/link";
import SubmitButton from "@/components/SubmitButton";
import { EMPTY_FORM_STATE } from "@/lib/form";
import { ALL_PAYMENT_TERMS } from "@/lib/enums";
import { saveSupplier } from "./actions";

type Init = {
  id?: string;
  code?: string;
  name?: string;
  contact?: string | null;
  email?: string | null;
  phone?: string | null;
  paymentTerms?: string;
  defaultLeadTimeDays?: number;
  reminderLeadDays?: number | null;
};

export default function SupplierForm({ supplier }: { supplier?: Init }) {
  const [state, action] = useActionState(saveSupplier, EMPTY_FORM_STATE);
  const fe = state.fieldErrors ?? {};

  return (
    <form action={action} className="card max-w-xl space-y-4">
      {supplier?.id && <input type="hidden" name="id" value={supplier.id} />}

      <div className="grid grid-cols-2 gap-4">
        <div>
          <label className="label" htmlFor="code">Code</label>
          <input id="code" name="code" className="input" defaultValue={supplier?.code} required />
          {fe.code && <p className="mt-1 text-sm text-red-600">{fe.code}</p>}
        </div>
        <div>
          <label className="label" htmlFor="name">Name</label>
          <input id="name" name="name" className="input" defaultValue={supplier?.name} required />
          {fe.name && <p className="mt-1 text-sm text-red-600">{fe.name}</p>}
        </div>
      </div>

      <div>
        <label className="label" htmlFor="contact">Contact</label>
        <input id="contact" name="contact" className="input" defaultValue={supplier?.contact ?? ""} />
      </div>
      <div className="grid grid-cols-2 gap-4">
        <div>
          <label className="label" htmlFor="email">Email</label>
          <input id="email" name="email" type="email" className="input" defaultValue={supplier?.email ?? ""} />
          {fe.email && <p className="mt-1 text-sm text-red-600">{fe.email}</p>}
        </div>
        <div>
          <label className="label" htmlFor="phone">Phone</label>
          <input id="phone" name="phone" className="input" defaultValue={supplier?.phone ?? ""} />
        </div>
      </div>

      <div className="grid grid-cols-3 gap-4">
        <div>
          <label className="label" htmlFor="paymentTerms">Payment terms</label>
          <select id="paymentTerms" name="paymentTerms" className="input"
            defaultValue={supplier?.paymentTerms ?? "NET_30"}>
            {ALL_PAYMENT_TERMS.map((t) => (
              <option key={t} value={t}>{t}</option>
            ))}
          </select>
        </div>
        <div>
          <label className="label" htmlFor="defaultLeadTimeDays">Lead time (days)</label>
          <input id="defaultLeadTimeDays" name="defaultLeadTimeDays" type="number" min={0} className="input"
            defaultValue={supplier?.defaultLeadTimeDays ?? 14} />
        </div>
        <div>
          <label className="label" htmlFor="reminderLeadDays">Reminder lead (days)</label>
          <input id="reminderLeadDays" name="reminderLeadDays" type="number" min={0} className="input"
            placeholder="default"
            defaultValue={supplier?.reminderLeadDays ?? ""} />
        </div>
      </div>
      <p className="text-xs text-slate-500">
        Reminder lead overrides the global <code>REMINDER_LEAD_DAYS</code> for this supplier when set.
      </p>

      {state.error && <p className="text-sm text-red-600">{state.error}</p>}

      <div className="flex gap-3">
        <SubmitButton>{supplier?.id ? "Save changes" : "Create supplier"}</SubmitButton>
        <Link href="/suppliers" className="btn-secondary">Cancel</Link>
      </div>
    </form>
  );
}
