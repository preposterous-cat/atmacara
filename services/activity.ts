import "server-only";

import { assertTenantRole } from "@/lib/auth/authorize";
import { prisma } from "@/lib/prisma";
import type { ActivityItem } from "@/components/dashboard/activity-feed";

export type ActivityKind = "event" | "registration" | "payment";

export async function getTenantActivity(params: {
  tenantId: string;
  userId: string;
  limit?: number;
  kind?: ActivityKind;
}): Promise<ActivityItem[]> {
  await assertTenantRole(prisma, {
    tenantId: params.tenantId,
    userId: params.userId,
    roles: ["OWNER", "ADMIN", "ORGANIZER", "STAFF", "FINANCE"],
  });

  const take = Math.min(Math.max(params.limit ?? 50, 1), 100);
  const include = (kind: ActivityKind) => !params.kind || params.kind === kind;
  const [events, registrations, payments] = await Promise.all([
    include("event")
      ? prisma.event.findMany({
          where: { tenantId: params.tenantId },
          orderBy: { createdAt: "desc" },
          take,
          select: { id: true, title: true, createdAt: true, createdBy: { select: { name: true, avatarUrl: true } } },
        })
      : Promise.resolve([]),
    include("registration")
      ? prisma.registration.findMany({
          where: { tenantId: params.tenantId },
          orderBy: { createdAt: "desc" },
          take,
          select: { id: true, attendeeName: true, createdAt: true, user: { select: { name: true, avatarUrl: true } } },
        })
      : Promise.resolve([]),
    include("payment")
      ? prisma.payment.findMany({
          where: { tenantId: params.tenantId },
          orderBy: { createdAt: "desc" },
          take,
          select: { id: true, createdAt: true, status: true, registration: { select: { attendeeName: true, user: { select: { name: true, avatarUrl: true } } } } },
        })
      : Promise.resolve([]),
  ]);

  return [
    ...events.map((event) => ({
      id: `event-${event.id}`,
      kind: "event" as const,
      name: event.createdBy?.name ?? "Pengguna Atmacara",
      avatarUrl: event.createdBy?.avatarUrl ?? null,
      action: `membuat event baru${event.title ? ` · ${event.title}` : ""}`,
      timestamp: event.createdAt.toISOString(),
    })),
    ...registrations.map((registration) => ({
      id: `registration-${registration.id}`,
      kind: "registration" as const,
      name: registration.user?.name ?? registration.attendeeName,
      avatarUrl: registration.user?.avatarUrl ?? null,
      action: "mendaftar ke sebuah event",
      timestamp: registration.createdAt.toISOString(),
    })),
    ...payments.map((payment) => ({
      id: `payment-${payment.id}`,
      kind: "payment" as const,
      name: payment.registration.user?.name ?? payment.registration.attendeeName,
      avatarUrl: payment.registration.user?.avatarUrl ?? null,
      action: payment.status === "PAID" ? "menyelesaikan pembayaran" : "memulai pembayaran",
      timestamp: payment.createdAt.toISOString(),
    })),
  ].sort((a, b) => b.timestamp.localeCompare(a.timestamp)).slice(0, take);
}
