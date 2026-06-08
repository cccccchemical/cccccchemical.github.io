"use client";

import { useActionState } from "react";
import SubmitButton from "@/components/SubmitButton";
import { fmtMoney } from "@/lib/format";
import { runPlanning, generatePOs, type PlanState } from "./actions";
import type { PlanLine } from "@/lib/planning";

type DemandOpt = {
  id: string;
  label: string;
  due: string;
};

const STATUS_BADGE: Record<string, string> = {
  PURCHASE: "bg-green-100 text-green-700",
  MAKE: "bg-indigo-100 text-indigo-700",
  NO_SUPPLIER: "bg-red-100 text-red-700",
  COVERED: "bg-slate-100 text-slate-500",
};

export default function PlanningRunner({ demands }: { demands: DemandOpt[] }) {
  const [state, action] = useActionState<PlanState, FormData>(runPlanning, {});
  const result = state.result;

  return (
    <div className="space-y-6">
      <form action={action} className="card">
        <h2 className="mb-3 font-semibold">1. Select demand to plan</h2>
        {demands.length === 0 ? (
          <p className="text-sm text-slate-500">No open demand to plan.</p>
        ) : (
          <div className="space-y-2">
            {demands.map((d) => (
              <label key={d.id} className="flex items-center gap-2 text-sm">
                <input type="checkbox" name="demandIds" value={d.id} defaultChecked />
                <span>{d.label}</span>
                <span className="text-slate-400">· due {d.due}</span>
              </label>
            ))}
          </div>
        )}
        {state.error && <p className="mt-3 text-sm text-red-600">{state.error}</p>}
        <div className="mt-4">
          <SubmitButton pendingLabel="Planning…">Run planning</SubmitButton>
        </div>
      </form>

      {result && (
        <>
          <div className="card">
            <h2 className="mb-3 font-semibold">2. Planning summary</h2>
            <RequirementsTable lines={result.lines} />
          </div>

          {result.warnings.length > 0 && (
            <div className="rounded-md bg-amber-50 p-4 text-sm text-amber-800">
              <p className="mb-1 font-medium">Warnings</p>
              <ul className="list-inside list-disc space-y-0.5">
                {result.warnings.map((w, i) => <li key={i}>{w}</li>)}
              </ul>
            </div>
          )}

          <div className="card">
            <h2 className="mb-3 font-semibold">
              3. Draft purchase orders to generate ({result.poGroups.length})
            </h2>
            {result.poGroups.length === 0 ? (
              <p className="text-sm text-slate-500">
                No purchasable net requirements — inventory covers demand, or items are made in-house.
              </p>
            ) : (
              <>
                <div className="space-y-4">
                  {result.poGroups.map((g) => (
                    <div key={g.supplierId} className="rounded-lg border border-slate-200">
                      <div className="flex items-center justify-between border-b border-slate-100 bg-slate-50 px-4 py-2">
                        <span className="font-medium">{g.supplierName}</span>
                        <span className="text-sm text-slate-600">{fmtMoney(g.total, g.currency)}</span>
                      </div>
                      <table className="min-w-full text-sm">
                        <tbody className="divide-y divide-slate-100">
                          {g.lines.map((l) => (
                            <tr key={l.partId}>
                              <td className="px-4 py-1.5">{l.partNumber} — {l.name}</td>
                              <td className="px-4 py-1.5 text-right">{l.orderQty} × {fmtMoney(l.unitPrice ?? 0, g.currency)}</td>
                              <td className="px-4 py-1.5 text-right">{fmtMoney((l.orderQty ?? 0) * (l.unitPrice ?? 0), g.currency)}</td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  ))}
                </div>

                <form action={generatePOs} className="mt-5">
                  <input type="hidden" name="demandIds" value={result.demandIds.join(",")} />
                  <SubmitButton pendingLabel="Generating…">
                    Generate {result.poGroups.length} draft PO(s)
                  </SubmitButton>
                  <span className="ml-3 text-xs text-slate-500">
                    Creates one DRAFT PO per supplier with a unique QR token, and marks demand PLANNED.
                  </span>
                </form>
              </>
            )}
          </div>
        </>
      )}
    </div>
  );
}

function RequirementsTable({ lines }: { lines: PlanLine[] }) {
  if (lines.length === 0) return <p className="text-sm text-slate-500">No requirements.</p>;
  return (
    <div className="overflow-x-auto">
      <table className="min-w-full divide-y divide-slate-100 text-sm">
        <thead className="bg-slate-50">
          <tr>
            <th className="table-th">Part</th>
            <th className="table-th text-right">Gross</th>
            <th className="table-th text-right">On hand</th>
            <th className="table-th text-right">Safety</th>
            <th className="table-th text-right">Net</th>
            <th className="table-th">Supplier</th>
            <th className="table-th text-right">MOQ</th>
            <th className="table-th text-right">Order qty</th>
            <th className="table-th">Status</th>
          </tr>
        </thead>
        <tbody className="divide-y divide-slate-100">
          {lines.map((l) => (
            <tr key={l.partId} className={l.status === "COVERED" ? "text-slate-400" : ""}>
              <td className="table-td">
                <span className="font-medium">{l.partNumber}</span>
                <span className="ml-2">{l.name}</span>
              </td>
              <td className="table-td text-right">{l.grossQty.toFixed(2)}</td>
              <td className="table-td text-right">{l.onHand}</td>
              <td className="table-td text-right">{l.safetyStock}</td>
              <td className="table-td text-right font-medium">{l.netQty.toFixed(2)}</td>
              <td className="table-td">{l.supplierName ?? "—"}</td>
              <td className="table-td text-right">{l.moq ?? "—"}</td>
              <td className="table-td text-right">{l.orderQty?.toFixed(2) ?? "—"}</td>
              <td className="table-td">
                <span className={`badge ${STATUS_BADGE[l.status]}`}>{l.status}</span>
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
