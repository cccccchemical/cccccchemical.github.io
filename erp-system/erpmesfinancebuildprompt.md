# Build Prompt — Integrated ERP + MES + Finance System for an Automotive Seat Manufacturer

> Paste everything below this line into your code-generating AI (Claude Code / ChatGPT / etc.).
> It is written as a complete build specification. Ask the AI to build it incrementally, module by module, in the order listed under "Build sequence".

---

## 1. Role & objective

You are a senior full-stack engineer. Build a production-ready, cloud-hosted web application for a single-plant **automotive seat manufacturer** that unifies **ERP**, **MES**, and **Finance** functions, with built-in **supplier collaboration**. The plant works with **fewer than 20 suppliers**. Optimize for correctness, clarity, and maintainability over premature scale. Generate runnable code, a database schema, seed data, and setup instructions.

## 2. Recommended tech stack (adjust only if you justify it)

- **Frontend & backend:** Next.js (App Router) + TypeScript + React + Tailwind CSS
- **Database:** PostgreSQL
- **ORM:** Prisma
- **Auth & roles:** session-based auth (e.g. Auth.js/NextAuth) with role-based access control (RBAC)
- **QR codes:** a server-side QR generation library (e.g. `qrcode`)
- **Scheduled jobs (payment reminders):** a cron/queue mechanism (e.g. node-cron, or a serverless scheduled function)
- **Email/notifications:** an abstracted notification service (start with console/email stub; allow plugging in SMTP later)
- **Deployment target:** cloud web app (single deployment, single tenant)

## 3. User roles

1. **Admin** — full access, manages master data and users.
2. **Planner / Production** — runs demand → requirements → purchase planning, manages MES work orders.
3. **Purchasing** — reviews and issues purchase orders to suppliers.
4. **Finance** — manages payables, payment terms, settlement, and reminders.
5. **Supplier (external)** — restricted portal access; can ONLY see and act on their own orders.

## 4. Core domain model

Implement these entities (suggested fields — extend as needed):

- **Part / Item master**
  - `partNumber` (unique), `name`, `type` (FINISHED | SUB_ASSEMBLY | COMPONENT | RAW_MATERIAL), `unitOfMeasure`, `active`
- **BOM (Bill of Materials, multi-level)**
  - `parentPartId`, `childPartId`, `quantityPer` (qty of child needed per 1 parent), `scrapFactor` (optional %)
  - Must support multi-level explosion (finished seat → sub-assemblies → components → raw materials).
- **Customer**
  - `name`, `code`, contact info
- **Customer Demand / Sales Order**
  - `customerId`, `partNumber`, `quantity`, `dueDate`, `status`
  - This is the trigger input: customers send demand as **(part number, quantity, due date)**.
- **Supplier**
  - `name`, `code`, contact info, `paymentTerms` (see §7), `defaultLeadTimeDays`, portal login credentials
- **Part–Supplier mapping**
  - `partId`, `supplierId`, `unitPrice`, `currency`, `minOrderQty` (MOQ), `leadTimeDays`, `isPreferred`
  - A part may have more than one approved supplier.
- **Inventory**
  - `partId`, `onHandQty`, `allocatedQty`, `location`
  - **`safetyStockQty`** (per part number), `reorderPoint` (optional)
- **Purchase Order (PO)**
  - `poNumber` (unique), `supplierId`, `status` (DRAFT | ISSUED | CONFIRMED | PARTIALLY_RECEIVED | RECEIVED | CLOSED), `issuedDate`, `expectedDeliveryDate`
  - **`qrToken`** — a unique, unguessable token per PO used to generate a QR code (see §6)
- **PO Line**
  - `poId`, `partId`, `orderQty`, `unitPrice`, `lineTotal`, `receivedQty`
- **Goods Receipt** — `poLineId`, `receivedQty`, `receivedDate`, `receivedBy`
- **Work Order (MES)**
  - `partId` (finished/sub-assembly being produced), `quantity`, `status` (PLANNED | RELEASED | IN_PROGRESS | COMPLETED), `startTime`, `endTime`
  - Component consumption recorded against the BOM when completed (backflush).
- **AP Invoice / Payable**
  - `supplierId`, `poId` (optional link), `invoiceNumber`, `invoiceDate`, `amount`, `dueDate` (derived from supplier payment terms), `status` (OPEN | DUE_SOON | OVERDUE | PAID), `paidDate`
- **Audit log** — record who changed what and when on key transactions.

## 5. Core business logic — Requirements planning (the heart of the system)

Build a **"Run Planning"** action that, given selected customer demand, produces purchasing recommendations:

1. **Collect demand:** take open Customer Demand records (part number, quantity, due date).
2. **BOM explosion:** recursively explode each demanded part through its multi-level BOM to compute **gross requirements** for every component and raw material, applying `quantityPer` and any `scrapFactor`.
3. **Net against inventory and safety stock:** for each required part:
   `netRequirement = grossRequirement − (onHandQty − safetyStockQty) + alreadyAllocated`
   - Never plan inventory below its **`safetyStockQty`**.
   - If `onHand` already covers gross requirement while preserving safety stock, net requirement = 0.
4. **Group by supplier:** for each part with a positive net requirement, select the supplier (preferred supplier by default), respecting **MOQ** (round up to MOQ) and recording lead time.
5. **Generate one DRAFT Purchase Order per supplier**, each containing only that supplier's lines. This satisfies the requirement that **each supplier gets their own order file**.
6. Generate a **unique QR token** per PO at creation.
7. Present a planning summary the planner can review before issuing POs (show gross req, on-hand, safety stock, net req, chosen supplier, MOQ-adjusted qty per line).

Provide exportable **per-supplier order files** (PDF and/or CSV) for each generated PO.

## 6. Supplier portal & unique QR code per order

- A separate, restricted **Supplier Portal** area. A logged-in supplier sees **only their own POs** (enforce row-level authorization on every query — never trust the client).
- Each PO has a **unique QR code** generated from its `qrToken`. The QR encodes a URL like `https://<app>/supplier/po/<qrToken>`.
- Scanning the QR (or following the link) opens that specific order. Behavior:
  - If the scanner is the authenticated owning supplier → full order view + actions (Confirm order, set expected ship date, mark shipped).
  - The token must be unguessable (e.g. random UUID/secure hash), single-purpose, and grant access only to that one PO.
- Supplier actions update PO `status` and notify Purchasing.
- Print-friendly PO document includes the QR code so it can be scanned from a printed sheet.

## 7. Finance module — payables, payment terms, settlement list & reminders

- **Payment terms per supplier** (`paymentTerms`): support common patterns, e.g. `NET_30`, `NET_60`, `NET_90`, and end-of-month variants (e.g. "EOM + 30 days"). Make the rule configurable per supplier.
- When an AP Invoice is created (manually, or auto-suggested on goods receipt), compute its **`dueDate`** from `invoiceDate` + the supplier's payment terms.
- **Pending settlement / payment list (待结算付款清单):** a Finance dashboard listing all OPEN payables, grouped and sortable by supplier and by due date, with totals per supplier and overall. Columns: supplier, invoice no., PO ref, amount, invoice date, due date, days-to-due, status.
- **Automated reminders based on each supplier's terms:** a scheduled job that runs daily and:
  - Flags invoices as `DUE_SOON` (e.g. within a configurable N days of due date) and `OVERDUE`.
  - Sends a reminder notification to Finance (and optionally the supplier) ahead of each supplier's due date, according to that supplier's terms.
  - Reminder lead time should be configurable.
- Mark-as-paid action records `paidDate` and moves invoice to PAID.

## 8. MES module (lightweight, shop-floor production tracking)

- Create **Work Orders** for finished seats / sub-assemblies from demand.
- Status flow: PLANNED → RELEASED → IN_PROGRESS → COMPLETED.
- On completion, **backflush** component consumption against the BOM (decrement component inventory, increment finished-goods inventory).
- Simple shop-floor view to start/finish work orders and see WIP.

## 9. Cross-cutting requirements

- **RBAC enforced server-side** on every route and data query; suppliers strictly isolated to their own data.
- **Audit logging** on master-data changes, PO issuance, receipts, and payments.
- **Validation** on all inputs (quantities ≥ 0, valid part numbers, no negative inventory below safety stock through planning).
- **Seed data:** include realistic automotive-seat sample data — e.g. a finished seat assembly with a multi-level BOM (frame, foam, trim cover, recliner mechanism, fasteners, wiring), 3–5 suppliers with different payment terms, inventory with safety stock, and a couple of customer demands — so the whole flow is demonstrable end to end.
- **Setup instructions:** README with environment variables, DB migration, seeding, and run commands.

## 10. Build sequence (do in this order, confirm each before moving on)

1. Project scaffold, DB schema (Prisma), auth + roles, seed data.
2. Master data CRUD: Parts, BOM (multi-level), Suppliers (+ payment terms), Part–Supplier mapping, Inventory (+ safety stock), Customers.
3. Customer Demand entry.
4. **Run Planning** engine: BOM explosion → net against safety stock → per-supplier draft POs → QR token generation. Planning review screen.
5. PO issuance + per-supplier exportable order files (PDF/CSV) with QR code.
6. Supplier Portal: login, own-orders-only view, QR/token order access, confirm/ship actions.
7. Goods Receipt + inventory updates.
8. MES Work Orders + backflush.
9. Finance: AP invoices, due-date derivation from payment terms, pending settlement list, scheduled reminder job, mark-as-paid.
10. Dashboards, audit log review, polish.

## 11. Output expectations

- Generate working code for each step, with migrations and seed scripts.
- After each module, briefly explain key design decisions and how to test it.
- Flag any assumptions you make and any decisions that need a business stakeholder.

---

### Questions to resolve before/while building (ask me if unsure)
- Are customer demands always at finished-seat level, or can customers order components directly?
- Should one part’s net requirement be split across multiple suppliers, or always single-sourced to the preferred supplier?
- What currencies are involved, and is multi-currency needed for finance?
- Who scans the supplier QR codes in practice — the supplier (to confirm/ship) and/or the plant’s receiving dock (to record goods receipt)?
