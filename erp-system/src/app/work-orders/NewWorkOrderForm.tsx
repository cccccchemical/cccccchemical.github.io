"use client";

import { useActionState } from "react";
import SubmitButton from "@/components/SubmitButton";
import { EMPTY_FORM_STATE } from "@/lib/form";
import { createWorkOrder } from "./actions";

type Opt = { id: string; label: string };

export default function NewWorkOrderForm({ parts }: { parts: Opt[] }) {
  const [state, action] = useActionState(createWorkOrder, EMPTY_FORM_STATE);
  const fe = state.fieldErrors ?? {};

  return (
    <form action={action} className="flex flex-wrap items-end gap-3">
      <div className="min-w-[260px] flex-1">
        <label className="label" htmlFor="partId">Part to produce</label>
        <select id="partId" name="partId" className="input" defaultValue="">
          <option value="" disabled>Select finished good / sub-assembly…</option>
          {parts.map((p) => <option key={p.id} value={p.id}>{p.label}</option>)}
        </select>
        {fe.partId && <p className="mt-1 text-sm text-red-600">{fe.partId}</p>}
      </div>
      <div className="w-32">
        <label className="label" htmlFor="quantity">Quantity</label>
        <input id="quantity" name="quantity" type="number" step="any" min="0" className="input" />
        {fe.quantity && <p className="mt-1 text-sm text-red-600">{fe.quantity}</p>}
      </div>
      <SubmitButton>Create work order</SubmitButton>
    </form>
  );
}
