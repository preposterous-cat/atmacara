import "server-only";

import { prisma } from "@/lib/prisma";

function normalizePhone(phone: string) {
  const digits = phone.replace(/\D/g, "");
  return digits.startsWith("62") ? `0${digits.slice(2)}` : digits;
}

export async function requestGuestTicketRecovery(attendeeEmail: string, attendeePhone: string) {
  const registrations = await prisma.registration.findMany({
    where: {
      attendeeEmail: attendeeEmail.trim().toLowerCase(),
      attendeePhone: { not: null },
      userId: null,
      status: { in: ["CONFIRMED", "PENDING_APPROVAL", "PENDING_PAYMENT", "WAITLISTED"] },
      event: { deletedAt: null },
    },
    select: { id: true, registrationCode: true, qrToken: true, attendeeName: true, attendeeEmail: true, attendeePhone: true, event: { select: { title: true } } },
  });
  const apiKey = process.env.RESEND_API_KEY?.trim();
  const from = process.env.EMAIL_FROM?.trim();
  const matches = registrations.filter((registration) => normalizePhone(registration.attendeePhone ?? "") === normalizePhone(attendeePhone));
  if (apiKey && from) {
    const { sendGuestTicketEmail } = await import("@/services/guest-ticket-mail");
    for (const registration of matches) await sendGuestTicketEmail({
      apiKey, from, email: registration.attendeeEmail, eventTitle: registration.event.title,
      registrationCode: registration.registrationCode, qrToken: registration.qrToken,
      attendeeName: registration.attendeeName,
    });
  }
}
