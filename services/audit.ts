import "server-only";

import { assertTenantRole } from "@/lib/auth/authorize";
import { prisma } from "@/lib/prisma";

export const AUDIT_ACTIONS = [
  "USER_PROFILE_UPDATED",
  "USER_NOTIFICATION_PREFERENCES_UPDATED",
  "TENANT_WORKSPACE_SETTINGS_UPDATED",
  "MEMBERSHIP_ROLE_UPDATED",
  "MEMBERSHIP_STATUS_UPDATED",
  "TEAM_INVITATION_CREATED",
  "TEAM_INVITATION_RESENT",
  "TEAM_INVITATION_REVOKED",
  "TEAM_INVITATION_ACCEPTED",
  "EVENT_REGISTRATION_CLOSED",
  "EVENT_ARCHIVED",
] as const;

export type AuditAction = (typeof AUDIT_ACTIONS)[number];

export async function getTenantAuditLogs(params: {
  tenantId: string;
  viewerId: string;
  action?: AuditAction;
  actorId?: string;
  page: number;
}) {
  await assertTenantRole(prisma, {
    tenantId: params.tenantId,
    userId: params.viewerId,
    roles: ["OWNER", "ADMIN"],
  });

  const pageSize = 20;
  const page = Math.max(1, params.page);
  const where = {
    tenantId: params.tenantId,
    ...(params.action ? { action: params.action } : {}),
    ...(params.actorId ? { actorId: params.actorId } : {}),
  };

  const [logs, total, actors] = await Promise.all([
    prisma.auditLog.findMany({
      where,
      orderBy: { createdAt: "desc" },
      skip: (page - 1) * pageSize,
      take: pageSize,
      select: {
        id: true,
        action: true,
        entityType: true,
        entityId: true,
        beforeData: true,
        afterData: true,
        metadata: true,
        createdAt: true,
        actorId: true,
        actorEmail: true,
        actor: { select: { name: true, email: true } },
      },
    }),
    prisma.auditLog.count({ where }),
    prisma.auditLog.findMany({
      where: { tenantId: params.tenantId, actorId: { not: null } },
      distinct: ["actorId"],
      orderBy: { createdAt: "desc" },
      select: { actorId: true, actor: { select: { name: true, email: true } } },
    }),
  ]);

  return {
    logs,
    actors: actors.filter((item) => item.actorId && item.actor).map((item) => ({
      id: item.actorId as string,
      name: item.actor?.name ?? item.actor?.email ?? "Sistem",
    })),
    page,
    pageSize,
    total,
    totalPages: Math.max(1, Math.ceil(total / pageSize)),
  };
}
