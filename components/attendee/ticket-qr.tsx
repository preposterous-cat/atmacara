"use client";

import { QRCodeSVG } from "qrcode.react";

/**
 * Renders the opaque `Registration.qrToken` as a scannable QR code.
 *
 * The value is the raw 43-character token: the organizer scanner
 * (`services/attendance.ts#findRegistrationByToken`) expects the token itself,
 * not a URL, so this stays compatible with the existing check-in flow.
 *
 * `qrcode.react` is used instead of `qrcode` because it renders SVG directly in
 * React: no canvas imperative code, no extra DOM node, and the code stays sharp
 * when printed or scaled for a projector.
 */
export function TicketQr({
  value,
  label,
  size = 176,
}: {
  value: string;
  label: string;
  size?: number;
}) {
  return (
    <div className="rounded-xl bg-paper-white p-4 shadow-paper">
      <QRCodeSVG
        data-ticket-qr
        value={value}
        size={size}
        level="M"
        marginSize={2}
        bgColor="#ffffff"
        fgColor="#001f1f"
        title={label}
        aria-label={label}
        className="block h-auto w-full max-w-full"
      />
    </div>
  );
}
