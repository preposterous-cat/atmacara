import "server-only";

import { assertTenantRole, EVENT_MANAGER_ROLES } from "@/lib/auth/authorize";
import { AppError } from "@/lib/errors";
import type { RegistrationStatus } from "@/lib/generated/prisma/enums";
import { prisma } from "@/lib/prisma";
import { getPaymentProofUrl } from "@/services/payment-proof";

const PAGE_SIZE = 25;

export const REGISTRATION_STATUS_LABELS: Record<RegistrationStatus, string> = {
  PENDING_APPROVAL: "Menunggu persetujuan",
  PENDING_PAYMENT: "Menunggu pembayaran",
  WAITLISTED: "Daftar tunggu",
  CONFIRMED: "Terkonfirmasi",
  CANCELLED: "Dibatalkan",
  EXPIRED: "Kedaluwarsa",
  REFUNDED: "Dikembalikan",
  REJECTED: "Ditolak",
};

export interface EventParticipantsResult {
  event: { id: string; title: string };
  items: Array<{
    id: string;
    attendeeName: string;
    attendeeEmail: string;
    attendeePhone: string | null;
    attendeeOrganization: string | null;
    attendeeJobTitle: string | null;
    registrationCode: string;
    status: RegistrationStatus;
    paymentStatus: string;
    checkedInAt: Date | null;
    createdAt: Date;
    paymentProofs: Array<{ id: string; url: string; status: string; rejectionReason: string | null; createdAt: Date }>;
  }>;
  totals: Record<RegistrationStatus, number>;
  total: number;
  page: number;
  pageSize: number;
}

export type EventParticipant = EventParticipantsResult["items"][number];

async function getAuthorizedEvent(eventId: string, userId: string) {
  const event = await prisma.event.findFirst({
    where: { id: eventId, deletedAt: null },
    select: { id: true, tenantId: true, title: true },
  });

  if (!event) throw new AppError("EVENT_NOT_FOUND", "Event tidak ditemukan.");

  await assertTenantRole(prisma, {
    tenantId: event.tenantId,
    userId,
    roles: EVENT_MANAGER_ROLES,
  });

  return event;
}

const participantSelect = {
  id: true,
  attendeeName: true,
  attendeeEmail: true,
  attendeePhone: true,
  attendeeOrganization: true,
  attendeeJobTitle: true,
  registrationCode: true,
  status: true,
  paymentStatus: true,
  checkedInAt: true,
  createdAt: true,
  paymentProofs: { orderBy: { createdAt: "desc" }, take: 5, select: { id: true, url: true, status: true, rejectionReason: true, createdAt: true } },
} as const;

export async function getEventParticipant(
  eventId: string,
  registrationId: string,
  userId: string,
): Promise<{ event: { id: string; title: string }; item: EventParticipant }> {
  const event = await getAuthorizedEvent(eventId, userId);
  const item = await prisma.registration.findFirst({
    where: { id: registrationId, eventId: event.id, tenantId: event.tenantId },
    select: participantSelect,
  });

  if (!item) throw new AppError("REGISTRATION_NOT_FOUND", "Peserta tidak ditemukan.");

  return { event, item: { ...item, paymentProofs: await Promise.all(item.paymentProofs.map(async (proof) => ({ ...proof, url: await getPaymentProofUrl(proof.url) }))) } };
}

export async function getEventParticipants(
  eventId: string,
  userId: string,
  input: { search?: string; status?: RegistrationStatus; page?: number } = {},
): Promise<EventParticipantsResult> {
  const event = await getAuthorizedEvent(eventId, userId);

  const requestedPage = Math.max(1, Math.trunc(input.page ?? 1));
  const search = input.search?.trim();
  const where = {
    eventId: event.id,
    tenantId: event.tenantId,
    ...(input.status ? { status: input.status } : {}),
    ...(search
      ? {
          OR: [
            { attendeeName: { contains: search, mode: "insensitive" as const } },
            { attendeeEmail: { contains: search, mode: "insensitive" as const } },
            { registrationCode: { contains: search, mode: "insensitive" as const } },
          ],
        }
      : {}),
  };

  const total = await prisma.registration.count({ where });
  const page = Math.min(requestedPage, Math.max(1, Math.ceil(total / PAGE_SIZE)));
  const [items, grouped] = await prisma.$transaction([
    prisma.registration.findMany({
      where,
      select: participantSelect,
      orderBy: [{ createdAt: "desc" }],
      skip: (page - 1) * PAGE_SIZE,
      take: PAGE_SIZE,
    }),
    prisma.registration.groupBy({
      by: ["status"],
      where: { eventId: event.id, tenantId: event.tenantId },
      orderBy: { status: "asc" },
      _count: { _all: true },
    }),
  ]);

  const totals = {} as Record<RegistrationStatus, number>;
  for (const status of Object.keys(REGISTRATION_STATUS_LABELS) as RegistrationStatus[]) {
    totals[status] = 0;
  }
  for (const group of grouped) {
    totals[group.status] = typeof group._count === "object" ? group._count._all ?? 0 : 0;
  }

  return { event, items, totals, total, page, pageSize: PAGE_SIZE };
}
