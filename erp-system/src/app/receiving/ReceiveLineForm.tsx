"use client";

import { useActionState } from "react";
import SubmitButton from "@/components/SubmitButton";
import { EMPTY_FORM_STATE } from "@/lib/form";
import { receiveLine } from "./actions";

export default function ReceiveLineForm({
  poLineId,
  remaining,
}: {
  poLineId: string;
  remaining: number;
}) {
  const [state, action] = useActionState(receiveLine, EMPTY_FORM_STATE);
  const fe = state.fieldErrors ?? {};

  return (
    <form action={action} className="flex items-center gap-2">
      <input type="hidden" name="poLineId" value={poLineId} />
      <input
        name="receivedQty"
        type="number"
        step="any"
        min="0"
        defaultValue={remaining > 0 ? remaining : ""}
        className="input w-28"
        placeholder="qty"
      />
      <SubmitButton pendingLabel="…" className="btn-secondary">Receive</SubmitButton>
      {fe.receivedQty && <span className="text-xs text-red-600">{fe.receivedQty}</span>}
      {state.error && <span className="text-xs text-red-600">{state.error}</span>}
    </form>
  );
}
