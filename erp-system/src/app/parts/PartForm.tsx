"use client";

import { useActionState } from "react";
import Link from "next/link";
import SubmitButton from "@/components/SubmitButton";
import { EMPTY_FORM_STATE } from "@/lib/form";
import { ALL_PART_TYPES } from "@/lib/enums";
import { savePart } from "./actions";

type PartInit = {
  id?: string;
  partNumber?: string;
  name?: string;
  type?: string;
  unitOfMeasure?: string;
  active?: boolean;
};

export default function PartForm({ part }: { part?: PartInit }) {
  const [state, action] = useActionState(savePart, EMPTY_FORM_STATE);
  const fe = state.fieldErrors ?? {};

  return (
    <form action={action} className="card max-w-xl space-y-4">
      {part?.id && <input type="hidden" name="id" value={part.id} />}

      <div>
        <label className="label" htmlFor="partNumber">Part number</label>
        <input id="partNumber" name="partNumber" className="input"
          defaultValue={part?.partNumber} required />
        {fe.partNumber && <p className="mt-1 text-sm text-red-600">{fe.partNumber}</p>}
      </div>

      <div>
        <label className="label" htmlFor="name">Name</label>
        <input id="name" name="name" className="input" defaultValue={part?.name} required />
        {fe.name && <p className="mt-1 text-sm text-red-600">{fe.name}</p>}
      </div>

      <div className="grid grid-cols-2 gap-4">
        <div>
          <label className="label" htmlFor="type">Type</label>
          <select id="type" name="type" className="input" defaultValue={part?.type ?? "COMPONENT"}>
            {ALL_PART_TYPES.map((t) => (
              <option key={t} value={t}>{t}</option>
            ))}
          </select>
        </div>
        <div>
          <label className="label" htmlFor="unitOfMeasure">Unit of measure</label>
          <input id="unitOfMeasure" name="unitOfMeasure" className="input"
            defaultValue={part?.unitOfMeasure ?? "EA"} />
        </div>
      </div>

      <label className="flex items-center gap-2 text-sm text-slate-700">
        <input type="checkbox" name="active" defaultChecked={part?.active ?? true} />
        Active
      </label>

      {state.error && <p className="text-sm text-red-600">{state.error}</p>}

      <div className="flex gap-3">
        <SubmitButton>{part?.id ? "Save changes" : "Create part"}</SubmitButton>
        <Link href="/parts" className="btn-secondary">Cancel</Link>
      </div>
    </form>
  );
}
