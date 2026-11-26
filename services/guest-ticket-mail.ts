import "server-only";
import QRCode from "qrcode";

export async function sendGuestTicketEmail(input: {
  apiKey: string;
  from: string;
  email: string;
  eventTitle: string;
  registrationCode: string;
  qrToken: string;
  attendeeName: string;
}) {
  const escapeHtml = (text: string) => text.replace(/[&<>"']/g, (char) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[char]!);
  const qr = await QRCode.toDataURL(input.qrToken, { width: 240, margin: 2, errorCorrectionLevel: "M" });
  const response = await fetch("https://api.resend.com/emails", {
    method: "POST",
    headers: { Authorization: `Bearer ${input.apiKey}`, "Content-Type": "application/json" },
    body: JSON.stringify({
      from: input.from,
      to: [input.email],
      subject: `Tiket event ${input.eventTitle}`,
      attachments: [{ filename: `qr-${input.registrationCode}.png`, content: qr.split(",")[1], content_type: "image/png" }],
      html: `<p>Halo ${escapeHtml(input.attendeeName)},</p><p>Berikut tiket Anda untuk <strong>${escapeHtml(input.eventTitle)}</strong>.</p><p>Nomor tiket: <strong>${escapeHtml(input.registrationCode)}</strong></p><p><img src="${qr}" width="240" height="240" alt="QR tiket" /></p><p>Tunjukkan QR ini saat check-in. Jika Anda tidak meminta email ini, abaikan.</p>`,
      text: `Halo ${input.attendeeName},\nTiket ${input.eventTitle}\nNomor tiket: ${input.registrationCode}\nBuka email HTML untuk melihat QR. Jika tidak meminta email ini, abaikan.`,
    }),
    cache: "no-store",
  });
  if (!response.ok) throw new Error("Pengiriman email pemulihan gagal.");
}
