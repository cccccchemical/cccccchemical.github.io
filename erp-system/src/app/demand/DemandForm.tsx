"use client";

import { useActionState } from "react";
import Link from "next/link";
import SubmitButton from "@/components/SubmitButton";
import { EMPTY_FORM_STATE } from "@/lib/form";
import { DemandStatus } from "@/lib/enums";
import { saveDemand } from "./actions";

type Opt = { id: string; label: string };
type Init = {
  id?: string;
  customerId?: string;
  partId?: string;
  quantity?: number;
  dueDate?: string; // yyyy-mm-dd
  status?: string;
  notes?: string | null;
};

export default function DemandForm({
  customers,
  parts,
  demand,
}: {
  customers: Opt[];
  parts: Opt[];
  demand?: Init;
}) {
  const [state, action] = useActionState(saveDemand, EMPTY_FORM_STATE);
  const fe = state.fieldErrors ?? {};

  return (
    <form action={action} className="card max-w-xl space-y-4">
      {demand?.id && <input type="hidden" name="id" value={demand.id} />}

      <div className="grid grid-cols-2 gap-4">
        <div>
          <label className="label" htmlFor="customerId">Customer</label>
          <select id="customerId" name="customerId" className="input" defaultValue={demand?.customerId ?? ""}>
            <option value="" disabled>Select customer…</option>
            {customers.map((c) => <option key={c.id} value={c.id}>{c.label}</option>)}
          </select>
          {fe.customerId && <p className="mt-1 text-sm text-red-600">{fe.customerId}</p>}
        </div>
        <div>
          <label className="label" htmlFor="partId">Part</label>
          <select id="partId" name="partId" className="input" defaultValue={demand?.partId ?? ""}>
            <option value="" disabled>Select part…</option>
            {parts.map((p) => <option key={p.id} value={p.id}>{p.label}</option>)}
          </select>
          {fe.partId && <p className="mt-1 text-sm text-red-600">{fe.partId}</p>}
        </div>
      </div>

      <div className="grid grid-cols-2 gap-4">
        <div>
          <label className="label" htmlFor="quantity">Quantity</label>
          <input id="quantity" name="quantity" type="number" step="any" min="0" className="input"
            defaultValue={demand?.quantity ?? ""} required />
          {fe.quantity && <p className="mt-1 text-sm text-red-600">{fe.quantity}</p>}
        </div>
        <div>
          <label className="label" htmlFor="dueDate">Due date</label>
          <input id="dueDate" name="dueDate" type="date" className="input" defaultValue={demand?.dueDate ?? ""} required />
          {fe.dueDate && <p className="mt-1 text-sm text-red-600">{fe.dueDate}</p>}
        </div>
      </div>

      <div>
        <label className="label" htmlFor="status">Status</label>
        <select id="status" name="status" className="input" defaultValue={demand?.status ?? DemandStatus.OPEN}>
          {Object.values(DemandStatus).map((s) => <option key={s} value={s}>{s}</option>)}
        </select>
      </div>

      <div>
        <label className="label" htmlFor="notes">Notes</label>
        <textarea id="notes" name="notes" rows={2} className="input" defaultValue={demand?.notes ?? ""} />
      </div>

      {state.error && <p className="text-sm text-red-600">{state.error}</p>}

      <div className="flex gap-3">
        <SubmitButton>{demand?.id ? "Save changes" : "Create demand"}</SubmitButton>
        <Link href="/demand" className="btn-secondary">Cancel</Link>
      </div>
    </form>
  );
}
