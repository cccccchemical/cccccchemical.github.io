import { prisma } from "./db";
import type { SessionUser } from "./auth";

/** Append an entry to the audit log. Best-effort; never throws to the caller. */
export async function audit(params: {
  actor?: SessionUser | null;
  action: string;
  entityType: string;
  entityId?: string;
  summary: string;
  metadata?: unknown;
}): Promise<void> {
  try {
    await prisma.auditLog.create({
      data: {
        actorId: params.actor?.id ?? null,
        actorEmail: params.actor?.email ?? null,
        action: params.action,
        entityType: params.entityType,
        entityId: params.entityId,
        summary: params.summary,
        metadata:
          params.metadata === undefined
            ? null
            : JSON.stringify(params.metadata),
      },
    });
  } catch (err) {
    // Audit logging must not break the primary transaction.
    console.error("[audit] failed to write log entry", err);
  }
}
