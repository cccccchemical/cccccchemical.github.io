"use client";

import { useActionState } from "react";
import Link from "next/link";
import SubmitButton from "@/components/SubmitButton";
import { EMPTY_FORM_STATE } from "@/lib/form";
import { saveInventory } from "./actions";

type Init = {
  id: string;
  onHandQty: number;
  allocatedQty: number;
  safetyStockQty: number;
  reorderPoint: number | null;
  location: string;
};

export default function InventoryForm({ inv }: { inv: Init }) {
  const [state, action] = useActionState(saveInventory, EMPTY_FORM_STATE);
  const fe = state.fieldErrors ?? {};

  return (
    <form action={action} className="card max-w-xl space-y-4">
      <input type="hidden" name="id" value={inv.id} />

      <div className="grid grid-cols-2 gap-4">
        <div>
          <label className="label" htmlFor="onHandQty">On hand</label>
          <input id="onHandQty" name="onHandQty" type="number" step="any" min={0} className="input"
            defaultValue={inv.onHandQty} />
          {fe.onHandQty && <p className="mt-1 text-sm text-red-600">{fe.onHandQty}</p>}
        </div>
        <div>
          <label className="label" htmlFor="allocatedQty">Allocated</label>
          <input id="allocatedQty" name="allocatedQty" type="number" step="any" min={0} className="input"
            defaultValue={inv.allocatedQty} />
          {fe.allocatedQty && <p className="mt-1 text-sm text-red-600">{fe.allocatedQty}</p>}
        </div>
        <div>
          <label className="label" htmlFor="safetyStockQty">Safety stock</label>
          <input id="safetyStockQty" name="safetyStockQty" type="number" step="any" min={0} className="input"
            defaultValue={inv.safetyStockQty} />
          {fe.safetyStockQty && <p className="mt-1 text-sm text-red-600">{fe.safetyStockQty}</p>}
        </div>
        <div>
          <label className="label" htmlFor="reorderPoint">Reorder point</label>
          <input id="reorderPoint" name="reorderPoint" type="number" step="any" min={0} className="input"
            defaultValue={inv.reorderPoint ?? ""} />
        </div>
      </div>
      <div>
        <label className="label" htmlFor="location">Location</label>
        <input id="location" name="location" className="input" defaultValue={inv.location} />
      </div>

      {state.error && <p className="text-sm text-red-600">{state.error}</p>}

      <div className="flex gap-3">
        <SubmitButton>Save changes</SubmitButton>
        <Link href="/inventory" className="btn-secondary">Cancel</Link>
      </div>
    </form>
  );
}
