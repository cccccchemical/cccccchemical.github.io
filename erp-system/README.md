# Seat ERP · MES · Finance

An integrated **ERP + MES + Finance** web application for a single-plant
automotive seat manufacturer, with built-in supplier collaboration. Built per
the specification in `erpmesfinancebuildprompt.md`.

> **Status:** Module 1 of the build sequence is complete — project scaffold,
> full database schema, session-based auth + RBAC, and realistic seed data.
> Remaining modules (master-data CRUD, Run Planning, supplier portal, goods
> receipt, MES, finance reminders) are scaffolded into the navigation and built
> in order.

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

## Security & cross-cutting

- **RBAC** is enforced server-side via `requireRole` / `requireStaff` /
  `requireSupplier` (`src/lib/rbac.ts`) on every protected route.
- **Suppliers are isolated** to their own data — portal queries filter by the
  logged-in user's `supplierId`, never trusting client input.
- **Audit logging** (`src/lib/audit.ts`) records key actions.
- **Validation** uses zod schemas at every server action boundary.
