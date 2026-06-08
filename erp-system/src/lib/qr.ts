import QRCode from "qrcode";

/** The public supplier-portal URL a PO's QR code points to. */
export function poPortalUrl(qrToken: string): string {
  const base = process.env.APP_BASE_URL ?? "http://localhost:3000";
  return `${base.replace(/\/$/, "")}/supplier/po/${qrToken}`;
}

/** Render a QR code for a PO token as a PNG data URL (for inline <img>). */
export async function poQrDataUrl(qrToken: string): Promise<string> {
  return QRCode.toDataURL(poPortalUrl(qrToken), { margin: 1, width: 220 });
}
