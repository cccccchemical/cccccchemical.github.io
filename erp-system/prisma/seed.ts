import { PrismaClient } from "@prisma/client";
import { hashPassword } from "../src/lib/password";
import {
  Role,
  PartType,
  PaymentTerms,
  DemandStatus,
} from "../src/lib/enums";

const prisma = new PrismaClient();

// ---------------------------------------------------------------------------
// Helpers
// ---------------------------------------------------------------------------

function daysFromNow(n: number): Date {
  const d = new Date();
  d.setDate(d.getDate() + n);
  d.setHours(0, 0, 0, 0);
  return d;
}

async function main() {
  console.log("🌱 Seeding database…");

  // Clean slate (dev only) — delete in FK-safe order.
  await prisma.auditLog.deleteMany();
  await prisma.goodsReceipt.deleteMany();
  await prisma.apInvoice.deleteMany();
  await prisma.purchaseOrderLine.deleteMany();
  await prisma.purchaseOrder.deleteMany();
  await prisma.workOrder.deleteMany();
  await prisma.customerDemand.deleteMany();
  await prisma.partSupplier.deleteMany();
  await prisma.inventory.deleteMany();
  await prisma.bomLine.deleteMany();
  await prisma.session.deleteMany();
  await prisma.user.deleteMany();
  await prisma.part.deleteMany();
  await prisma.supplier.deleteMany();
  await prisma.customer.deleteMany();

  // -------------------------------------------------------------------------
  // Parts (multi-level seat BOM)
  // -------------------------------------------------------------------------
  const partDefs: {
    partNumber: string;
    name: string;
    type: string;
    uom?: string;
  }[] = [
    // Finished good
    { partNumber: "SEAT-FD-001", name: "Front Driver Seat Assembly", type: PartType.FINISHED },
    // Sub-assemblies
    { partNumber: "FRAME-ASM-001", name: "Seat Frame Assembly", type: PartType.SUB_ASSEMBLY },
    { partNumber: "CUSHION-ASM-001", name: "Seat Cushion Assembly", type: PartType.SUB_ASSEMBLY },
    { partNumber: "BACK-ASM-001", name: "Seat Back Assembly", type: PartType.SUB_ASSEMBLY },
    // Components
    { partNumber: "FRAME-STEEL-001", name: "Frame Steel Structure", type: PartType.COMPONENT },
    { partNumber: "RECLINER-001", name: "Recliner Mechanism", type: PartType.COMPONENT },
    { partNumber: "RAIL-001", name: "Seat Slide Rail", type: PartType.COMPONENT },
    { partNumber: "FOAM-CUSHION-001", name: "Cushion Foam Pad", type: PartType.COMPONENT },
    { partNumber: "TRIM-CUSHION-001", name: "Cushion Trim Cover", type: PartType.COMPONENT },
    { partNumber: "FOAM-BACK-001", name: "Backrest Foam Pad", type: PartType.COMPONENT },
    { partNumber: "TRIM-BACK-001", name: "Backrest Trim Cover", type: PartType.COMPONENT },
    { partNumber: "HEADREST-001", name: "Headrest Assembly", type: PartType.COMPONENT },
    { partNumber: "WIRING-001", name: "Seat Wiring Harness", type: PartType.COMPONENT },
    { partNumber: "FASTENER-001", name: "Seat Fastener Kit", type: PartType.COMPONENT, uom: "KIT" },
    // Raw materials
    { partNumber: "RAW-STEEL-TUBE", name: "Steel Tube Stock", type: PartType.RAW_MATERIAL, uom: "M" },
    { partNumber: "RAW-FOAM-CHEM", name: "Polyurethane Foam Chemical", type: PartType.RAW_MATERIAL, uom: "KG" },
    { partNumber: "RAW-LEATHER", name: "Leather Hide", type: PartType.RAW_MATERIAL, uom: "M2" },
  ];

  const parts: Record<string, { id: string }> = {};
  for (const p of partDefs) {
    const created = await prisma.part.create({
      data: {
        partNumber: p.partNumber,
        name: p.name,
        type: p.type,
        unitOfMeasure: p.uom ?? "EA",
      },
    });
    parts[p.partNumber] = created;
  }

  // -------------------------------------------------------------------------
  // BOM edges: [parent, child, qtyPer, scrapFactor]
  // -------------------------------------------------------------------------
  const bom: [string, string, number, number][] = [
    // Finished seat
    ["SEAT-FD-001", "FRAME-ASM-001", 1, 0],
    ["SEAT-FD-001", "CUSHION-ASM-001", 1, 0],
    ["SEAT-FD-001", "BACK-ASM-001", 1, 0],
    ["SEAT-FD-001", "WIRING-001", 1, 0],
    ["SEAT-FD-001", "FASTENER-001", 1, 0.01],
    // Frame assembly
    ["FRAME-ASM-001", "FRAME-STEEL-001", 1, 0.02],
    ["FRAME-ASM-001", "RECLINER-001", 2, 0],
    ["FRAME-ASM-001", "RAIL-001", 2, 0],
    // Cushion assembly
    ["CUSHION-ASM-001", "FOAM-CUSHION-001", 1, 0.05],
    ["CUSHION-ASM-001", "TRIM-CUSHION-001", 1, 0.03],
    // Back assembly
    ["BACK-ASM-001", "FOAM-BACK-001", 1, 0.05],
    ["BACK-ASM-001", "TRIM-BACK-001", 1, 0.03],
    ["BACK-ASM-001", "HEADREST-001", 1, 0],
    // Raw material consumption
    ["FRAME-STEEL-001", "RAW-STEEL-TUBE", 2.5, 0.05],
    ["FOAM-CUSHION-001", "RAW-FOAM-CHEM", 1.2, 0.08],
    ["FOAM-BACK-001", "RAW-FOAM-CHEM", 0.9, 0.08],
    ["TRIM-CUSHION-001", "RAW-LEATHER", 1.5, 0.1],
    ["TRIM-BACK-001", "RAW-LEATHER", 1.1, 0.1],
  ];
  for (const [parent, child, qty, scrap] of bom) {
    await prisma.bomLine.create({
      data: {
        parentPartId: parts[parent].id,
        childPartId: parts[child].id,
        quantityPer: qty,
        scrapFactor: scrap,
      },
    });
  }

  // -------------------------------------------------------------------------
  // Suppliers (varied payment terms)
  // -------------------------------------------------------------------------
  const supplierDefs = [
    { code: "FRAMEWORKS", name: "FrameWorks Inc", email: "sales@frameworks.example", terms: PaymentTerms.NET_30, lead: 21 },
    { code: "FOAMTECH", name: "FoamTech Materials", email: "orders@foamtech.example", terms: PaymentTerms.NET_60, lead: 14 },
    { code: "TRIMCRAFT", name: "TrimCraft Upholstery", email: "ap@trimcraft.example", terms: PaymentTerms.EOM_30, lead: 18 },
    { code: "ELECTROWIRE", name: "ElectroWire Co", email: "sales@electrowire.example", terms: PaymentTerms.NET_90, lead: 28 },
    { code: "FASTENALL", name: "FastenAll Supply", email: "service@fastenall.example", terms: PaymentTerms.NET_30, lead: 7 },
  ];
  const suppliers: Record<string, { id: string }> = {};
  for (const s of supplierDefs) {
    const created = await prisma.supplier.create({
      data: {
        code: s.code,
        name: s.name,
        email: s.email,
        contact: "Account Manager",
        paymentTerms: s.terms,
        defaultLeadTimeDays: s.lead,
      },
    });
    suppliers[s.code] = created;
  }

  // -------------------------------------------------------------------------
  // Part–Supplier mappings: [partNumber, supplierCode, price, moq, lead, preferred]
  // -------------------------------------------------------------------------
  const mappings: [string, string, number, number, number, boolean][] = [
    ["FRAME-STEEL-001", "FRAMEWORKS", 42.5, 50, 21, true],
    ["RECLINER-001", "FRAMEWORKS", 18.75, 100, 21, true],
    ["RAIL-001", "FRAMEWORKS", 12.0, 100, 21, true],
    ["HEADREST-001", "FRAMEWORKS", 22.0, 50, 21, true],
    ["FOAM-CUSHION-001", "FOAMTECH", 15.5, 80, 14, true],
    ["FOAM-BACK-001", "FOAMTECH", 13.25, 80, 14, true],
    ["RAW-FOAM-CHEM", "FOAMTECH", 4.1, 200, 14, true],
    ["TRIM-CUSHION-001", "TRIMCRAFT", 28.0, 40, 18, true],
    ["TRIM-BACK-001", "TRIMCRAFT", 24.5, 40, 18, true],
    ["RAW-LEATHER", "TRIMCRAFT", 33.0, 100, 18, true],
    ["WIRING-001", "ELECTROWIRE", 9.8, 60, 28, true],
    ["FASTENER-001", "FASTENALL", 3.4, 200, 7, true],
    ["RAW-STEEL-TUBE", "FASTENALL", 6.2, 300, 7, true],
    // A second (non-preferred) source for steel tube to show multi-sourcing data.
    ["RAW-STEEL-TUBE", "FRAMEWORKS", 6.9, 250, 21, false],
  ];
  for (const [pn, sc, price, moq, lead, preferred] of mappings) {
    await prisma.partSupplier.create({
      data: {
        partId: parts[pn].id,
        supplierId: suppliers[sc].id,
        unitPrice: price,
        currency: "USD",
        minOrderQty: moq,
        leadTimeDays: lead,
        isPreferred: preferred,
      },
    });
  }

  // -------------------------------------------------------------------------
  // Inventory + safety stock. Finished/sub-assemblies start near zero;
  // purchased parts hold some stock and safety stock to exercise netting.
  // [partNumber, onHand, safetyStock, allocated]
  // -------------------------------------------------------------------------
  const inv: [string, number, number, number][] = [
    ["SEAT-FD-001", 0, 0, 0],
    ["FRAME-ASM-001", 5, 5, 0],
    ["CUSHION-ASM-001", 3, 5, 0],
    ["BACK-ASM-001", 4, 5, 0],
    ["FRAME-STEEL-001", 30, 20, 0],
    ["RECLINER-001", 120, 60, 0],
    ["RAIL-001", 90, 60, 0],
    ["FOAM-CUSHION-001", 40, 30, 0],
    ["TRIM-CUSHION-001", 20, 20, 0],
    ["FOAM-BACK-001", 35, 30, 0],
    ["TRIM-BACK-001", 18, 20, 0],
    ["HEADREST-001", 25, 20, 0],
    ["WIRING-001", 50, 30, 0],
    ["FASTENER-001", 150, 100, 0],
    ["RAW-STEEL-TUBE", 200, 150, 0],
    ["RAW-FOAM-CHEM", 120, 100, 0],
    ["RAW-LEATHER", 60, 50, 0],
  ];
  for (const [pn, onHand, safety, alloc] of inv) {
    await prisma.inventory.create({
      data: {
        partId: parts[pn].id,
        onHandQty: onHand,
        safetyStockQty: safety,
        allocatedQty: alloc,
        reorderPoint: safety,
        location: "MAIN",
      },
    });
  }

  // -------------------------------------------------------------------------
  // Customers + open demand (the planning trigger)
  // -------------------------------------------------------------------------
  const auto = await prisma.customer.create({
    data: { code: "AUTOMAKERS", name: "AutoMakers Co", contact: "Procurement", email: "po@automakers.example" },
  });
  const ev = await prisma.customer.create({
    data: { code: "EVMOTORS", name: "EV Motors Ltd", contact: "Supply Chain", email: "buyer@evmotors.example" },
  });

  await prisma.customerDemand.create({
    data: {
      customerId: auto.id,
      partId: parts["SEAT-FD-001"].id,
      quantity: 100,
      dueDate: daysFromNow(45),
      status: DemandStatus.OPEN,
      notes: "Q3 production batch",
    },
  });
  await prisma.customerDemand.create({
    data: {
      customerId: ev.id,
      partId: parts["SEAT-FD-001"].id,
      quantity: 60,
      dueDate: daysFromNow(60),
      status: DemandStatus.OPEN,
      notes: "New EV line pilot",
    },
  });

  // -------------------------------------------------------------------------
  // Users (one per staff role + one supplier portal login)
  // -------------------------------------------------------------------------
  const pw = await hashPassword("password123");
  await prisma.user.createMany({
    data: [
      { email: "admin@seatco.example", name: "Avery Admin", role: Role.ADMIN, passwordHash: pw },
      { email: "planner@seatco.example", name: "Pat Planner", role: Role.PLANNER, passwordHash: pw },
      { email: "purchasing@seatco.example", name: "Quinn Buyer", role: Role.PURCHASING, passwordHash: pw },
      { email: "finance@seatco.example", name: "Fin Ledger", role: Role.FINANCE, passwordHash: pw },
    ],
  });
  // Supplier portal user tied to FrameWorks Inc.
  await prisma.user.create({
    data: {
      email: "sales@frameworks.example",
      name: "Sam Supplier",
      role: Role.SUPPLIER,
      passwordHash: pw,
      supplierId: suppliers["FRAMEWORKS"].id,
    },
  });

  console.log("✅ Seed complete.");
  console.log("   Logins (password: password123):");
  console.log("   - admin@seatco.example       (Admin)");
  console.log("   - planner@seatco.example     (Planner)");
  console.log("   - purchasing@seatco.example  (Purchasing)");
  console.log("   - finance@seatco.example     (Finance)");
  console.log("   - sales@frameworks.example   (Supplier portal)");
}

main()
  .catch((e) => {
    console.error(e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
