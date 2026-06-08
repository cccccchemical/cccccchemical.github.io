"use client";

import { useActionState, useState } from "react";
import SubmitButton from "@/components/SubmitButton";
import { EMPTY_FORM_STATE } from "@/lib/form";
import { ALL_ROLES, Role } from "@/lib/enums";
import { createUser } from "./actions";

type Opt = { id: string; label: string };

export default function NewUserForm({ suppliers }: { suppliers: Opt[] }) {
  const [state, action] = useActionState(createUser, EMPTY_FORM_STATE);
  const [role, setRole] = useState<string>(Role.PLANNER);
  const fe = state.fieldErrors ?? {};

  return (
    <form action={action} className="grid grid-cols-1 gap-4 sm:grid-cols-2">
      <div>
        <label className="label" htmlFor="name">Name</label>
        <input id="name" name="name" className="input" required />
        {fe.name && <p className="mt-1 text-sm text-red-600">{fe.name}</p>}
      </div>
      <div>
        <label className="label" htmlFor="email">Email</label>
        <input id="email" name="email" type="email" className="input" required />
        {fe.email && <p className="mt-1 text-sm text-red-600">{fe.email}</p>}
      </div>
      <div>
        <label className="label" htmlFor="role">Role</label>
        <select id="role" name="role" className="input" value={role} onChange={(e) => setRole(e.target.value)}>
          {ALL_ROLES.map((r) => <option key={r} value={r}>{r}</option>)}
        </select>
      </div>
      <div>
        <label className="label" htmlFor="password">Temporary password</label>
        <input id="password" name="password" type="text" className="input" required minLength={8} />
        {fe.password && <p className="mt-1 text-sm text-red-600">{fe.password}</p>}
      </div>
      {role === Role.SUPPLIER && (
        <div className="sm:col-span-2">
          <label className="label" htmlFor="supplierId">Linked supplier</label>
          <select id="supplierId" name="supplierId" className="input" defaultValue="">
            <option value="" disabled>Select supplier…</option>
            {suppliers.map((s) => <option key={s.id} value={s.id}>{s.label}</option>)}
          </select>
          {fe.supplierId && <p className="mt-1 text-sm text-red-600">{fe.supplierId}</p>}
        </div>
      )}

      {state.error && <p className="text-sm text-red-600 sm:col-span-2">{state.error}</p>}
      <div className="sm:col-span-2">
        <SubmitButton>Create user</SubmitButton>
      </div>
    </form>
  );
}
