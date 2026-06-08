// Abstracted notification service. Starts as a console/stdout stub; swap the
// `send` implementation for SMTP/email/Slack later without touching callers.

export type Notification = {
  to: string; // email or role label, e.g. "Finance", "purchasing@…"
  subject: string;
  body: string;
};

export async function notify(n: Notification): Promise<void> {
  // eslint-disable-next-line no-console
  console.log(
    `\n📣 [notify] → ${n.to}\n   ${n.subject}\n   ${n.body.replace(/\n/g, "\n   ")}\n`,
  );
  // TODO: plug in SMTP/email transport here.
}

export function notifyPurchasing(subject: string, body: string) {
  return notify({ to: "Purchasing", subject, body });
}

export function notifyFinance(subject: string, body: string) {
  return notify({ to: "Finance", subject, body });
}
