// Single source of truth for the "enum-like" string columns. Because the dev
// datasource is SQLite (no native enums), these values live in code and are
// enforced with zod at the app boundary.

export const Role = {
  ADMIN: "ADMIN",
  PLANNER: "PLANNER",
  PURCHASING: "PURCHASING",
  FINANCE: "FINANCE",
  SUPPLIER: "SUPPLIER",
} as const;
export type Role = (typeof Role)[keyof typeof Role];
export const ALL_ROLES = Object.values(Role);

export const PartType = {
  FINISHED: "FINISHED",
  SUB_ASSEMBLY: "SUB_ASSEMBLY",
  COMPONENT: "COMPONENT",
  RAW_MATERIAL: "RAW_MATERIAL",
} as const;
export type PartType = (typeof PartType)[keyof typeof PartType];
export const ALL_PART_TYPES = Object.values(PartType);

export const DemandStatus = {
  OPEN: "OPEN",
  PLANNED: "PLANNED",
  IN_PRODUCTION: "IN_PRODUCTION",
  FULFILLED: "FULFILLED",
  CANCELLED: "CANCELLED",
} as const;
export type DemandStatus = (typeof DemandStatus)[keyof typeof DemandStatus];

export const PoStatus = {
  DRAFT: "DRAFT",
  ISSUED: "ISSUED",
  CONFIRMED: "CONFIRMED",
  PARTIALLY_RECEIVED: "PARTIALLY_RECEIVED",
  RECEIVED: "RECEIVED",
  CLOSED: "CLOSED",
} as const;
export type PoStatus = (typeof PoStatus)[keyof typeof PoStatus];

export const WorkOrderStatus = {
  PLANNED: "PLANNED",
  RELEASED: "RELEASED",
  IN_PROGRESS: "IN_PROGRESS",
  COMPLETED: "COMPLETED",
  CANCELLED: "CANCELLED",
} as const;
export type WorkOrderStatus =
  (typeof WorkOrderStatus)[keyof typeof WorkOrderStatus];

export const InvoiceStatus = {
  OPEN: "OPEN",
  DUE_SOON: "DUE_SOON",
  OVERDUE: "OVERDUE",
  PAID: "PAID",
} as const;
export type InvoiceStatus = (typeof InvoiceStatus)[keyof typeof InvoiceStatus];

// Supported payment-term patterns. NET_n = invoiceDate + n days.
// EOM_n = end of invoice month, then + n days.
export const PaymentTerms = {
  NET_30: "NET_30",
  NET_60: "NET_60",
  NET_90: "NET_90",
  EOM_30: "EOM_30",
  EOM_60: "EOM_60",
} as const;
export type PaymentTerms = (typeof PaymentTerms)[keyof typeof PaymentTerms];
export const ALL_PAYMENT_TERMS = Object.values(PaymentTerms);
