// End-to-end smoke test of the core engine (no HTTP / auth needed).
// Run with: npx tsx scripts/smoke.ts
import { prisma } from "../src/lib/db";
import { computePlan, generateDraftPOs } from "../src/lib/planning";
import { computeDueDate } from "../src/lib/paymentTerms";
import { runReminders } from "../src/lib/finance";

const fakeActor = { id: "smoke", email: "smoke@test", name: "Smoke", role: "ADMIN" as const, supplierId: null };

async function main() {
  let pass = 0, fail = 0;
  const check = (name: string, cond: boolean, extra = "") => {
    if (cond) { pass++; console.log(`  ✓ ${name}`); }
    else { fail++; console.log(`  ✗ ${name} ${extra}`); }
  };

  console.log("\n[1] computePlan on open demand");
  const demands = await prisma.customerDemand.findMany({ where: { status: "OPEN" } });
  check("has open demand to plan", demands.length > 0);
  const plan = await computePlan(demands.map((d) => d.id));
  check("plan produced requirement lines", plan.lines.length > 0, `(${plan.lines.length})`);
  check("plan grouped POs by supplier", plan.poGroups.length > 0, `(${plan.poGroups.length} groups)`);

  // Netting sanity: every PURCHASE line orders >= MOQ and >= net.
  const moqOk = plan.lines.filter((l) => l.status === "PURCHASE")
    .every((l) => (l.orderQty ?? 0) >= (l.moq ?? 0) && (l.orderQty ?? 0) >= l.netQty);
  check("MOQ rounding respected on all purchase lines", moqOk);

  // Safety stock: covered parts never net below zero.
  check("no negative net requirements", plan.lines.every((l) => l.netQty >= 0));

  console.log("\n[2] generateDraftPOs");
  const gen = await generateDraftPOs(demands.map((d) => d.id), fakeActor);
  check("created one PO per supplier group", gen.createdPoNumbers.length === plan.poGroups.length,
    `(${gen.createdPoNumbers.length} vs ${plan.poGroups.length})`);
  const pos = await prisma.purchaseOrder.findMany({ include: { lines: true } });
  check("all POs are DRAFT with a qrToken", pos.every((p) => p.status === "DRAFT" && !!p.qrToken));
  const tokens = new Set(pos.map((p) => p.qrToken));
  check("qrTokens are unique", tokens.size === pos.length);
  check("PO lines have positive lineTotal", pos.flatMap((p) => p.lines).every((l) => l.lineTotal > 0));
  const planned = await prisma.customerDemand.count({ where: { status: "PLANNED" } });
  check("planned demand was marked PLANNED", planned === demands.length, `(${planned})`);

  console.log("\n[3] payment-terms due-date derivation");
  const base = new Date("2026-01-15");
  check("NET_30 = +30d", computeDueDate(base, "NET_30").toISOString().slice(0, 10) === "2026-02-14");
  check("NET_60 = +60d", computeDueDate(base, "NET_60").toISOString().slice(0, 10) === "2026-03-16");
  check("EOM_30 = end of Jan + 30d", computeDueDate(base, "EOM_30").toISOString().slice(0, 10) === "2026-03-02");

  console.log("\n[4] AP invoice + reminder job");
  const sup = await prisma.supplier.findFirst({ where: { paymentTerms: "NET_30" } });
  // One invoice due in 3 days (DUE_SOON) and one already overdue.
  const soon = new Date(); soon.setDate(soon.getDate() + 3);
  const past = new Date(); past.setDate(past.getDate() - 5);
  await prisma.apInvoice.create({ data: { invoiceNumber: "SMOKE-SOON", supplierId: sup!.id, amount: 1000, invoiceDate: new Date(), dueDate: soon, status: "OPEN" } });
  await prisma.apInvoice.create({ data: { invoiceNumber: "SMOKE-OVERDUE", supplierId: sup!.id, amount: 2000, invoiceDate: past, dueDate: past, status: "OPEN" } });
  const rem = await runReminders();
  check("reminder run flagged DUE_SOON", rem.markedDueSoon >= 1, JSON.stringify(rem));
  check("reminder run flagged OVERDUE", rem.markedOverdue >= 1, JSON.stringify(rem));
  const overdue = await prisma.apInvoice.findUnique({ where: { invoiceNumber: "SMOKE-OVERDUE" } });
  check("overdue invoice status persisted", overdue?.status === "OVERDUE");

  console.log("\n[5] MES backflush (manual replication of completeWithBackflush)");
  const frame = await prisma.part.findUnique({ where: { partNumber: "FRAME-ASM-001" } });
  const steel = await prisma.part.findUnique({ where: { partNumber: "FRAME-STEEL-001" } });
  const beforeFrame = (await prisma.inventory.findUnique({ where: { partId: frame!.id } }))!.onHandQty;
  const beforeSteel = (await prisma.inventory.findUnique({ where: { partId: steel!.id } }))!.onHandQty;
  const comps = await prisma.bomLine.findMany({ where: { parentPartId: frame!.id } });
  const qty = 2;
  await prisma.$transaction(async (tx) => {
    for (const c of comps) {
      await tx.inventory.update({ where: { partId: c.childPartId }, data: { onHandQty: { decrement: qty * c.quantityPer * (1 + c.scrapFactor) } } });
    }
    await tx.inventory.update({ where: { partId: frame!.id }, data: { onHandQty: { increment: qty } } });
  });
  const afterFrame = (await prisma.inventory.findUnique({ where: { partId: frame!.id } }))!.onHandQty;
  const afterSteel = (await prisma.inventory.findUnique({ where: { partId: steel!.id } }))!.onHandQty;
  const steelEdge = comps.find((c) => c.childPartId === steel!.id)!;
  check("finished-good inventory incremented", afterFrame === beforeFrame + qty, `(${beforeFrame}→${afterFrame})`);
  check("component inventory decremented by qtyPer*(1+scrap)*qty",
    Math.abs(afterSteel - (beforeSteel - qty * steelEdge.quantityPer * (1 + steelEdge.scrapFactor))) < 1e-9,
    `(${beforeSteel}→${afterSteel})`);

  console.log(`\n=== SMOKE RESULT: ${pass} passed, ${fail} failed ===`);
  await prisma.$disconnect();
  process.exit(fail === 0 ? 0 : 1);
}

main().catch((e) => { console.error(e); process.exit(1); });
