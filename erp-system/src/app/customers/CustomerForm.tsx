"use client";

import { useActionState } from "react";
import Link from "next/link";
import SubmitButton from "@/components/SubmitButton";
import { EMPTY_FORM_STATE } from "@/lib/form";
import { saveCustomer } from "./actions";

type Init = {
  id?: string;
  code?: string;
  name?: string;
  contact?: string | null;
  email?: string | null;
  phone?: string | null;
};

export default function CustomerForm({ customer }: { customer?: Init }) {
  const [state, action] = useActionState(saveCustomer, EMPTY_FORM_STATE);
  const fe = state.fieldErrors ?? {};

  return (
    <form action={action} className="card max-w-xl space-y-4">
      {customer?.id && <input type="hidden" name="id" value={customer.id} />}

      <div className="grid grid-cols-2 gap-4">
        <div>
          <label className="label" htmlFor="code">Code</label>
          <input id="code" name="code" className="input" defaultValue={customer?.code} required />
          {fe.code && <p className="mt-1 text-sm text-red-600">{fe.code}</p>}
        </div>
        <div>
          <label className="label" htmlFor="name">Name</label>
          <input id="name" name="name" className="input" defaultValue={customer?.name} required />
          {fe.name && <p className="mt-1 text-sm text-red-600">{fe.name}</p>}
        </div>
      </div>

      <div>
        <label className="label" htmlFor="contact">Contact</label>
        <input id="contact" name="contact" className="input" defaultValue={customer?.contact ?? ""} />
      </div>
      <div className="grid grid-cols-2 gap-4">
        <div>
          <label className="label" htmlFor="email">Email</label>
          <input id="email" name="email" type="email" className="input" defaultValue={customer?.email ?? ""} />
          {fe.email && <p className="mt-1 text-sm text-red-600">{fe.email}</p>}
        </div>
        <div>
          <label className="label" htmlFor="phone">Phone</label>
          <input id="phone" name="phone" className="input" defaultValue={customer?.phone ?? ""} />
        </div>
      </div>

      {state.error && <p className="text-sm text-red-600">{state.error}</p>}

      <div className="flex gap-3">
        <SubmitButton>{customer?.id ? "Save changes" : "Create customer"}</SubmitButton>
        <Link href="/customers" className="btn-secondary">Cancel</Link>
      </div>
    </form>
  );
}
