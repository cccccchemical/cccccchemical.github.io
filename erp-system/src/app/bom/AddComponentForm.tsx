"use client";

import { useActionState } from "react";
import SubmitButton from "@/components/SubmitButton";
import { EMPTY_FORM_STATE } from "@/lib/form";
import { addBomLine } from "./actions";

type Opt = { id: string; label: string };

export default function AddComponentForm({
  parentPartId,
  options,
}: {
  parentPartId: string;
  options: Opt[];
}) {
  const [state, action] = useActionState(addBomLine, EMPTY_FORM_STATE);
  const fe = state.fieldErrors ?? {};

  return (
    <form action={action} className="flex flex-wrap items-end gap-3">
      <input type="hidden" name="parentPartId" value={parentPartId} />
      <div className="min-w-[220px] flex-1">
        <label className="label" htmlFor="childPartId">Component</label>
        <select id="childPartId" name="childPartId" className="input" defaultValue="">
          <option value="" disabled>Select component…</option>
          {options.map((o) => <option key={o.id} value={o.id}>{o.label}</option>)}
        </select>
        {fe.childPartId && <p className="mt-1 text-sm text-red-600">{fe.childPartId}</p>}
      </div>
      <div className="w-28">
        <label className="label" htmlFor="quantityPer">Qty per</label>
        <input id="quantityPer" name="quantityPer" type="number" step="any" min="0" className="input" defaultValue={1} />
        {fe.quantityPer && <p className="mt-1 text-sm text-red-600">{fe.quantityPer}</p>}
      </div>
      <div className="w-28">
        <label className="label" htmlFor="scrapFactor">Scrap (0–1)</label>
        <input id="scrapFactor" name="scrapFactor" type="number" step="any" min="0" max="1" className="input" defaultValue={0} />
        {fe.scrapFactor && <p className="mt-1 text-sm text-red-600">{fe.scrapFactor}</p>}
      </div>
      <SubmitButton pendingLabel="Adding…">Add component</SubmitButton>
    </form>
  );
}
