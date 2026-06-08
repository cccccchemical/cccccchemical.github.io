"use client";

import { useActionState } from "react";
import Link from "next/link";
import SubmitButton from "@/components/SubmitButton";
import { EMPTY_FORM_STATE } from "@/lib/form";
import { savePartSupplier } from "./actions";

type Opt = { id: string; label: string };
type Init = {
  id?: string;
  partId?: string;
  supplierId?: string;
  unitPrice?: number;
  currency?: string;
  minOrderQty?: number;
  leadTimeDays?: number;
  isPreferred?: boolean;
};

export default function PartSupplierForm({
  parts,
  suppliers,
  mapping,
}: {
  parts: Opt[];
  suppliers: Opt[];
  mapping?: Init;
}) {
  const [state, action] = useActionState(savePartSupplier, EMPTY_FORM_STATE);
  const fe = state.fieldErrors ?? {};

  return (
    <form action={action} className="card max-w-xl space-y-4">
      {mapping?.id && <input type="hidden" name="id" value={mapping.id} />}

      <div className="grid grid-cols-2 gap-4">
        <div>
          <label className="label" htmlFor="partId">Part</label>
          <select id="partId" name="partId" className="input" defaultValue={mapping?.partId ?? ""}>
            <option value="" disabled>Select part…</option>
            {parts.map((p) => <option key={p.id} value={p.id}>{p.label}</option>)}
          </select>
          {fe.partId && <p className="mt-1 text-sm text-red-600">{fe.partId}</p>}
        </div>
        <div>
          <label className="label" htmlFor="supplierId">Supplier</label>
          <select id="supplierId" name="supplierId" className="input" defaultValue={mapping?.supplierId ?? ""}>
            <option value="" disabled>Select supplier…</option>
            {suppliers.map((s) => <option key={s.id} value={s.id}>{s.label}</option>)}
          </select>
          {fe.supplierId && <p className="mt-1 text-sm text-red-600">{fe.supplierId}</p>}
        </div>
      </div>

      <div className="grid grid-cols-2 gap-4">
        <div>
          <label className="label" htmlFor="unitPrice">Unit price</label>
          <input id="unitPrice" name="unitPrice" type="number" step="any" min={0} className="input"
            defaultValue={mapping?.unitPrice ?? ""} required />
          {fe.unitPrice && <p className="mt-1 text-sm text-red-600">{fe.unitPrice}</p>}
        </div>
        <div>
          <label className="label" htmlFor="currency">Currency</label>
          <input id="currency" name="currency" className="input" defaultValue={mapping?.currency ?? "USD"} />
        </div>
        <div>
          <label className="label" htmlFor="minOrderQty">MOQ</label>
          <input id="minOrderQty" name="minOrderQty" type="number" step="any" min={0} className="input"
            defaultValue={mapping?.minOrderQty ?? 1} />
          {fe.minOrderQty && <p className="mt-1 text-sm text-red-600">{fe.minOrderQty}</p>}
        </div>
        <div>
          <label className="label" htmlFor="leadTimeDays">Lead time (days)</label>
          <input id="leadTimeDays" name="leadTimeDays" type="number" min={0} className="input"
            defaultValue={mapping?.leadTimeDays ?? 14} />
        </div>
      </div>

      <label className="flex items-center gap-2 text-sm text-slate-700">
        <input type="checkbox" name="isPreferred" defaultChecked={mapping?.isPreferred ?? false} />
        Preferred supplier for this part (used by Run Planning)
      </label>

      {state.error && <p className="text-sm text-red-600">{state.error}</p>}

      <div className="flex gap-3">
        <SubmitButton>{mapping?.id ? "Save changes" : "Create mapping"}</SubmitButton>
        <Link href="/part-suppliers" className="btn-secondary">Cancel</Link>
      </div>
    </form>
  );
}
