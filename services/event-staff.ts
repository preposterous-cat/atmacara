import "server-only";

import { assertTenantRole, EVENT_MANAGER_ROLES } from "@/lib/auth/authorize";
import { AppError } from "@/lib/errors";
import type { EventStaffRole } from "@/lib/generated/prisma/enums";
import { prisma } from "@/lib/prisma";

const STAFF_ROLE = "CHECKIN_OPERATOR" satisfies EventStaffRole;

export type EventStaffAssignment = {
  id: string;
  userId: string;
  name: string;
  email: string;
  role: EventStaffRole;
};

async function getEvent(eventId: string, userId: string) {
  const event = await prisma.event.findFirst({
    where: { id: eventId, deletedAt: null },
    select: { id: true, tenantId: true, title: true },
  });
  if (!event) throw new AppError("EVENT_NOT_FOUND", "Event tidak ditemukan.");
  await assertTenantRole(prisma, { tenantId: event.tenantId, userId, roles: EVENT_MANAGER_ROLES });
  return event;
}

export async function getEventStaff(eventId: string, userId: string) {
  const event = await getEvent(eventId, userId);
  const [assignments, members] = await Promise.all([
    prisma.eventStaff.findMany({
      where: { eventId: event.id, tenantId: event.tenantId },
      orderBy: { createdAt: "asc" },
      select: { id: true, userId: true, role: true, user: { select: { name: true, email: true } } },
    }),
    prisma.membership.findMany({
      where: { tenantId: event.tenantId, role: "STAFF", status: "ACTIVE", user: { isActive: true, deletedAt: null } },
      orderBy: { user: { name: "asc" } },
      select: { userId: true, user: { select: { name: true, email: true } } },
    }),
  ]);
  return {
    event,
    assignments: assignments.map((item) => ({ ...item, name: item.user.name, email: item.user.email })),
    members: members.map((item) => ({ ...item, name: item.user.name, email: item.user.email })),
  };
}

export async function assignEventStaff(eventId: string, staffUserId: string, role: EventStaffRole, userId: string) {
  const event = await getEvent(eventId, userId);
  if (role !== STAFF_ROLE) throw new AppError("VALIDATION", "Untuk saat ini, role Event Staff hanya Operator check-in.");
  const member = await prisma.membership.findFirst({
    where: { tenantId: event.tenantId, userId: staffUserId, role: "STAFF", status: "ACTIVE", user: { isActive: true, deletedAt: null } },
  });
  if (!member) throw new AppError("FORBIDDEN", "Hanya anggota aktif dengan role Staff yang dapat ditetapkan sebagai Event Staff.");
  return prisma.eventStaff.upsert({
    where: { eventId_userId: { eventId: event.id, userId: staffUserId } },
    create: { tenantId: event.tenantId, eventId: event.id, userId: staffUserId, role },
    update: { role },
  });
}

export async function removeEventStaff(eventId: string, staffUserId: string, userId: string) {
  const event = await getEvent(eventId, userId);
  await prisma.eventStaff.deleteMany({ where: { eventId: event.id, tenantId: event.tenantId, userId: staffUserId } });
}
