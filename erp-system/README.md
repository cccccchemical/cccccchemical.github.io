# Seat ERP · MES · Finance

An integrated **ERP + MES + Finance** web application for a single-plant
automotive seat manufacturer, with built-in supplier collaboration. Built per
the specification in `erpmesfinancebuildprompt.md`.

> **Status:** All ten build-sequence modules are implemented and verified
> (`tsc`, `next build`, an end-to-end engine smoke test, and HTTP auth checks
> all pass). See "Modules" and "Testing" below.

## Modules

| # | Module | What it does |
|---|--------|--------------|
| 1 | Scaffold | Next.js + Prisma + auth/RBAC + seed |
| 2 | Master data | Parts, BOM (multi-level, cycle-guarded), Suppliers (+ terms), Part–Supplier mapping, Inventory (+ safety stock), Customers |
| 3 | Demand | Customer demand entry (part, qty, due date) |
| 4 | Run Planning | BOM explosion → net vs. safety stock → preferred-supplier + MOQ → one draft PO per supplier (unique QR token) + review screen |
| 5 | PO issuance | Issue/close/delete, per-supplier CSV + print-to-PDF order files, inline QR |
| 6 | Supplier portal | Own-orders-only view, QR/token order access, confirm + ship actions |
| 7 | Receiving | Goods receipts → inventory increment → PO status transitions |
| 8 | MES | Work orders (PLANNED→RELEASED→IN_PROGRESS→COMPLETED) with BOM backflush on completion |
| 9 | Finance | AP invoices with terms-derived due dates, pending-settlement list (待结算付款清单), daily reminder job (DUE_SOON/OVERDUE), mark-as-paid |
| 10 | Dashboards | Cross-module KPI dashboard, audit-log viewer, user administration |

## Tech stack

| Concern        | Choice                                                |
| -------------- | ----------------------------------------------------- |
| Frontend/back  | Next.js (App Router) + TypeScript + React             |
| Styling        | Tailwind CSS                                           |
| Database (dev) | SQLite (zero-setup) — Postgres-ready for production    |
| ORM            | Prisma                                                 |
| Auth           | Session-based (DB-backed cookie sessions) + RBAC       |
| Validation     | zod                                                    |
| QR codes       | `qrcode` (server-side)                                 |

### Why SQLite in dev?

The Prisma `datasource` is set to SQLite so the app runs immediately with no
external database. SQLite has no native `enum` type, so all "enum-like" columns
are stored as `String`; the allowed values live in `src/lib/enums.ts` and are
enforced with zod at the app boundary. **To deploy on PostgreSQL**, change the
`provider` in `prisma/schema.prisma` to `postgresql`, set `DATABASE_URL`, and
run a fresh migration — no model changes required.

## Getting started

```bash
cd erp-system

# 1. Install dependencies
npm install

# 2. Configure environment (copy the example, then edit if needed)
cp .env.example .env

# 3. Create the database schema and seed demo data
npm run db:migrate      # creates prisma/dev.db and applies the schema
npm run db:seed         # loads the automotive-seat sample data

# 4. Run the dev server
npm run dev             # http://localhost:3000
```

> A `.env` with safe local defaults is already included so you can run
> immediately. **Generate a real `AUTH_SECRET` before any non-local use:**
> `openssl rand -hex 32`.

## Demo logins

All demo accounts use the password **`password123`**.

| Email                       | Role                  | Sees                          |
| --------------------------- | --------------------- | ----------------------------- |
| `admin@seatco.example`      | Admin                 | Everything                    |
| `planner@seatco.example`    | Planner / Production  | Planning, BOM, MES, inventory |
| `purchasing@seatco.example` | Purchasing            | POs, suppliers, receiving     |
| `finance@seatco.example`    | Finance               | Payables, settlement, reminders |
| `sales@frameworks.example`  | Supplier (FrameWorks) | Only FrameWorks' own POs      |

## Environment variables

| Variable           | Purpose                                                  |
| ------------------ | ------------------------------------------------------- |
| `DATABASE_URL`     | Prisma connection string (SQLite file or Postgres URL).  |
| `AUTH_SECRET`      | Secret for signing/handling sessions.                    |
| `APP_BASE_URL`     | Base URL used to build PO QR-code links.                 |
| `REMINDER_LEAD_DAYS` | Default days before due date to flag invoices DUE_SOON. |

## NPM scripts

| Script            | Action                                            |
| ----------------- | ------------------------------------------------- |
| `npm run dev`     | Start the Next.js dev server.                     |
| `npm run build`   | Generate Prisma client + production build.        |
| `npm run db:migrate` | Create/apply schema migrations (dev).          |
| `npm run db:reset`   | Drop, recreate, and re-seed the database.       |
| `npm run db:seed`    | Run the seed script.                            |
| `npm run db:studio`  | Open Prisma Studio to inspect data.             |

## Domain model

See `prisma/schema.prisma` for the full schema. Key entities: `Part`,
`BomLine` (multi-level BOM), `Customer`, `CustomerDemand`, `Supplier`,
`PartSupplier`, `Inventory` (with `safetyStockQty`), `PurchaseOrder` (+`qrToken`),
`PurchaseOrderLine`, `GoodsReceipt`, `WorkOrder`, `ApInvoice`, and `AuditLog`.

## Seed data — the demonstrable end-to-end story

The seed builds a **front driver seat** with a three-level BOM:

```
SEAT-FD-001 (finished)
├── FRAME-ASM-001        ├── FRAME-STEEL-001 ── RAW-STEEL-TUBE
│                        ├── RECLINER-001 ×2
│                        └── RAIL-001 ×2
├── CUSHION-ASM-001      ├── FOAM-CUSHION-001 ── RAW-FOAM-CHEM
│                        └── TRIM-CUSHION-001 ── RAW-LEATHER
├── BACK-ASM-001         ├── FOAM-BACK-001 ── RAW-FOAM-CHEM
│                        ├── TRIM-BACK-001 ── RAW-LEATHER
│                        └── HEADREST-001
├── WIRING-001
└── FASTENER-001
```

Plus 5 suppliers with different payment terms (NET_30/60/90, EOM_30),
part–supplier pricing with MOQs and lead times, inventory with safety stock,
and two open customer demands (100 and 60 seats) to drive Run Planning.

## Finance reminders (scheduled job)

The daily reminder job recomputes each open invoice's status (OVERDUE / DUE_SOON
within the supplier's reminder-lead window / OPEN) and notifies Finance. It is
exposed at `GET /api/cron/reminders` and can also be triggered from the Finance
page ("Run reminders now").

- Protect the endpoint by setting `CRON_SECRET`; callers then pass
  `?key=<secret>` or `Authorization: Bearer <secret>`.
- Schedule it daily with your platform's scheduler (Vercel Cron, a serverless
  scheduled function, or `node-cron`). Example crontab:
  `0 7 * * * curl -s "https://<app>/api/cron/reminders?key=$CRON_SECRET"`

## Testing

```bash
npm run db:reset                 # clean schema + seed
npx tsx scripts/smoke.ts         # 18-check end-to-end engine test
npx tsc --noEmit                 # type-check
npm run build                    # full production build (all routes)
```

`scripts/smoke.ts` exercises the heart of the system without HTTP: BOM
explosion + gross-to-net planning, per-supplier draft PO generation (unique QR
tokens, demand marked PLANNED), payment-term due-date math, the reminder job
(DUE_SOON/OVERDUE), and MES backflush inventory movements.

## Security & cross-cutting

- **RBAC** is enforced server-side via `requireRole` / `requireStaff` /
  `requireSupplier` (`src/lib/rbac.ts`) on every protected route.
- **Suppliers are isolated** to their own data — portal queries filter by the
  logged-in user's `supplierId`, never trusting client input.
- **Audit logging** (`src/lib/audit.ts`) records key actions.
- **Validation** uses zod schemas at every server action boundary.
