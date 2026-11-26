import "server-only";

import { randomBytes } from "node:crypto";

import { assertTenantRole } from "@/lib/auth/authorize";
import { AppError } from "@/lib/errors";
import type { TenantRole } from "@/lib/generated/prisma/enums";
import { isUniqueViolation } from "@/lib/prisma-errors";
import { prisma } from "@/lib/prisma";
import type {
  AssignableTeamRole,
  TeamMemberStatus,
  TeamOverview,
} from "@/lib/team-types";
import {
  ASSIGNABLE_TEAM_ROLES,
  TEAM_ROLE_LABELS,
  type TeamAuditLog,
} from "@/lib/team-types";
import { getSiteOrigin } from "@/lib/auth/site-url";
import { sendTeamInvitationEmail } from "@/lib/email/team-invitation";

const TEAM_MANAGER_ROLES = ["OWNER", "ADMIN"] as const;
const INVITATION_TTL_MS = 7 * 24 * 60 * 60 * 1000;

async function recordTeamAudit(params: {
  tenantId: string;
  actorId: string;
  action: string;
  entityType: string;
  entityId?: string;
  beforeData?: Record<string, string | null>;
  afterData?: Record<string, string | null>;
  metadata?: Record<string, string>;
}) {
  try {
    await prisma.auditLog.create({
      data: {
        tenantId: params.tenantId,
        actorId: params.actorId,
        action: params.action,
        entityType: params.entityType,
        entityId: params.entityId,
        beforeData: params.beforeData,
        afterData: params.afterData,
        metadata: params.metadata,
      },
    });
  } catch (error) {
    console.error("Failed to record team audit log", error);
  }
}

function toAuditMetadata(value: unknown): Record<string, string> {
  if (!value || typeof value !== "object" || Array.isArray(value)) return {};
  return Object.fromEntries(
    Object.entries(value).filter((entry): entry is [string, string] =>
      typeof entry[1] === "string",
    ),
  );
}

function isAssignableRole(role: TenantRole): role is AssignableTeamRole {
  return ASSIGNABLE_TEAM_ROLES.includes(role as AssignableTeamRole);
}

export async function getTeamOverview(params: {
  tenantId: string;
  viewerId: string;
  viewerRole: TenantRole;
}): Promise<TeamOverview> {
  const { tenantId, viewerId, viewerRole } = params;
  const canManage = viewerRole === "OWNER" || viewerRole === "ADMIN";

  const [memberships, invitations, auditRows] = await Promise.all([
    prisma.membership.findMany({
      where: {
        tenantId,
        status: { in: ["ACTIVE", "SUSPENDED"] },
      },
      orderBy: [{ role: "asc" }, { createdAt: "asc" }],
      select: {
        id: true,
        userId: true,
        role: true,
        status: true,
        joinedAt: true,
        createdAt: true,
        user: {
          select: {
            name: true,
            email: true,
            avatarUrl: true,
          },
        },
      },
    }),
    canManage
      ? prisma.tenantInvitation.findMany({
          where: { tenantId, status: "PENDING" },
          orderBy: { createdAt: "desc" },
          select: {
            id: true,
            email: true,
            role: true,
            token: true,
            expiresAt: true,
            createdAt: true,
            invitedBy: { select: { name: true } },
          },
        })
      : Promise.resolve([]),
    canManage
      ? prisma.auditLog.findMany({
          where: { tenantId, entityType: { in: ["Membership", "TenantInvitation"] } },
          orderBy: { createdAt: "desc" },
          take: 12,
          select: {
            id: true,
            action: true,
            entityType: true,
            actorEmail: true,
            metadata: true,
            createdAt: true,
            actor: { select: { name: true } },
          },
        })
      : Promise.resolve([]),
  ]);

  const now = Date.now();

  return {
    members: memberships.map((membership) => ({
      membershipId: membership.id,
      userId: membership.userId,
      name: membership.user.name,
      email: membership.user.email,
      avatarUrl: membership.user.avatarUrl,
      role: membership.role,
      status: membership.status === "SUSPENDED" ? "SUSPENDED" : "ACTIVE",
      joinedAt: (membership.joinedAt ?? membership.createdAt).toISOString(),
      isCurrentUser: membership.userId === viewerId,
    })),
    invitations: invitations.map((invitation) => ({
      id: invitation.id,
      email: invitation.email,
      role: invitation.role,
      token: invitation.token,
      expiresAt: invitation.expiresAt.toISOString(),
      createdAt: invitation.createdAt.toISOString(),
      invitedByName: invitation.invitedBy?.name ?? null,
      isExpired: invitation.expiresAt.getTime() <= now,
    })),
    auditLogs: auditRows.map((row): TeamAuditLog => ({
      id: row.id,
      action: row.action,
      actorName: row.actor?.name ?? row.actorEmail ?? "Sistem",
      actorEmail: row.actorEmail,
      entityLabel:
        row.entityType === "Membership" ? "Anggota tim" : "Undangan tim",
      metadata: toAuditMetadata(row.metadata),
      createdAt: row.createdAt.toISOString(),
    })),
    canManage,
    viewerRole,
    currentUserId: viewerId,
  };
}

export async function inviteTeamMember(params: {
  tenantId: string;
  actorId: string;
  email: string;
  role: AssignableTeamRole;
}): Promise<{ invitationId: string; token: string; emailSent: boolean; emailMessage: string }> {
  const actorRole = await assertTenantRole(prisma, {
    tenantId: params.tenantId,
    userId: params.actorId,
    roles: TEAM_MANAGER_ROLES,
  });

  if (!isAssignableRole(params.role)) {
    throw new AppError("VALIDATION", "Role undangan tidak valid.");
  }

  if (params.role === "ADMIN" && actorRole !== "OWNER") {
    throw new AppError(
      "FORBIDDEN",
      "Hanya Owner yang dapat mengundang Admin baru.",
    );
  }

  const email = params.email.trim().toLowerCase();

  const existingMember = await prisma.membership.findFirst({
    where: {
      tenantId: params.tenantId,
      status: { in: ["ACTIVE", "SUSPENDED", "INVITED"] },
      user: { email: { equals: email, mode: "insensitive" } },
    },
    select: { id: true },
  });

  if (existingMember) {
    throw new AppError(
      "CONFLICT",
      "Email ini sudah terdaftar sebagai anggota tim.",
    );
  }

  const pendingInvitation = await prisma.tenantInvitation.findFirst({
    where: {
      tenantId: params.tenantId,
      email: { equals: email, mode: "insensitive" },
      status: "PENDING",
      expiresAt: { gt: new Date() },
    },
    select: { id: true },
  });

  if (pendingInvitation) {
    throw new AppError(
      "CONFLICT",
      "Undangan aktif untuk email ini sudah ada.",
    );
  }

  const token = randomBytes(32).toString("base64url");

  const invitation = await prisma.tenantInvitation.create({
    data: {
      tenantId: params.tenantId,
      email,
      role: params.role,
      token,
      status: "PENDING",
      invitedById: params.actorId,
      expiresAt: new Date(Date.now() + INVITATION_TTL_MS),
    },
    select: {
      id: true,
      token: true,
      expiresAt: true,
      tenant: { select: { name: true } },
    },
  });

  await recordTeamAudit({
    tenantId: params.tenantId,
    actorId: params.actorId,
    action: "TEAM_INVITATION_CREATED",
    entityType: "TenantInvitation",
    entityId: invitation.id,
    afterData: { email, role: params.role, status: "PENDING" },
    metadata: { email, role: TEAM_ROLE_LABELS[params.role] },
  });

  const delivery = await sendTeamInvitationEmail({
    to: email,
    tenantName: invitation.tenant.name,
    roleLabel: TEAM_ROLE_LABELS[params.role],
    inviteUrl: `${await getSiteOrigin()}/invite/${invitation.token}`,
    expiresAt: invitation.expiresAt,
  });

  return {
    invitationId: invitation.id,
    token: invitation.token,
    emailSent: delivery.sent,
    emailMessage: delivery.message,
  };
}

export async function resendTeamInvitation(params: {
  tenantId: string;
  actorId: string;
  invitationId: string;
}): Promise<{ token: string; emailSent: boolean; emailMessage: string }> {
  await assertTenantRole(prisma, {
    tenantId: params.tenantId,
    userId: params.actorId,
    roles: TEAM_MANAGER_ROLES,
  });

  const invitation = await prisma.tenantInvitation.findFirst({
    where: {
      id: params.invitationId,
      tenantId: params.tenantId,
      status: "PENDING",
    },
    select: {
      id: true,
      email: true,
      role: true,
      tenant: { select: { name: true } },
    },
  });

  if (!invitation) {
    throw new AppError("NOT_FOUND", "Undangan tidak ditemukan atau sudah tidak aktif.");
  }

  const token = randomBytes(32).toString("base64url");
  const expiresAt = new Date(Date.now() + INVITATION_TTL_MS);
  const updated = await prisma.tenantInvitation.update({
    where: { id: invitation.id },
    data: { token, expiresAt },
    select: { token: true },
  });

  await recordTeamAudit({
    tenantId: params.tenantId,
    actorId: params.actorId,
    action: "TEAM_INVITATION_RESENT",
    entityType: "TenantInvitation",
    entityId: invitation.id,
    afterData: { status: "PENDING", role: invitation.role },
    metadata: { email: invitation.email, role: TEAM_ROLE_LABELS[invitation.role] },
  });

  const delivery = await sendTeamInvitationEmail({
    to: invitation.email,
    tenantName: invitation.tenant.name,
    roleLabel: TEAM_ROLE_LABELS[invitation.role],
    inviteUrl: `${await getSiteOrigin()}/invite/${updated.token}`,
    expiresAt,
  });

  return {
    token: updated.token,
    emailSent: delivery.sent,
    emailMessage: delivery.message,
  };
}

export async function updateTeamMemberRole(params: {
  tenantId: string;
  actorId: string;
  membershipId: string;
  role: AssignableTeamRole;
}): Promise<void> {
  const actorRole = await assertTenantRole(prisma, {
    tenantId: params.tenantId,
    userId: params.actorId,
    roles: TEAM_MANAGER_ROLES,
  });

  if (!isAssignableRole(params.role)) {
    throw new AppError("VALIDATION", "Role tidak valid.");
  }

  const target = await prisma.membership.findFirst({
    where: { id: params.membershipId, tenantId: params.tenantId },
    select: { id: true, userId: true, role: true },
  });

  if (!target) {
    throw new AppError("NOT_FOUND", "Anggota tim tidak ditemukan.");
  }

  if (target.userId === params.actorId) {
    throw new AppError(
      "VALIDATION",
      "Anda tidak dapat mengubah role akun sendiri.",
    );
  }

  if (target.role === "OWNER") {
    throw new AppError(
      "FORBIDDEN",
      "Role Owner tidak dapat diubah dari halaman ini.",
    );
  }

  if (
    (params.role === "ADMIN" || target.role === "ADMIN") &&
    actorRole !== "OWNER"
  ) {
    throw new AppError(
      "FORBIDDEN",
      "Hanya Owner yang dapat mengelola role Admin.",
    );
  }

  await prisma.membership.update({
    where: { id: target.id },
    data: { role: params.role },
  });

  await recordTeamAudit({
    tenantId: params.tenantId,
    actorId: params.actorId,
    action: "TEAM_MEMBER_ROLE_UPDATED",
    entityType: "Membership",
    entityId: target.id,
    beforeData: { role: target.role },
    afterData: { role: params.role },
    metadata: { role: TEAM_ROLE_LABELS[params.role] },
  });
}

export async function setTeamMemberStatus(params: {
  tenantId: string;
  actorId: string;
  membershipId: string;
  status: TeamMemberStatus;
}): Promise<void> {
  const actorRole = await assertTenantRole(prisma, {
    tenantId: params.tenantId,
    userId: params.actorId,
    roles: TEAM_MANAGER_ROLES,
  });

  const target = await prisma.membership.findFirst({
    where: { id: params.membershipId, tenantId: params.tenantId },
    select: { id: true, userId: true, role: true, status: true },
  });

  if (!target) {
    throw new AppError("NOT_FOUND", "Anggota tim tidak ditemukan.");
  }

  if (target.userId === params.actorId) {
    throw new AppError(
      "VALIDATION",
      "Anda tidak dapat menonaktifkan akun sendiri.",
    );
  }

  if (target.role === "OWNER") {
    throw new AppError(
      "FORBIDDEN",
      "Akun Owner tidak dapat dinonaktifkan dari halaman ini.",
    );
  }

  if (target.role === "ADMIN" && actorRole !== "OWNER") {
    throw new AppError(
      "FORBIDDEN",
      "Hanya Owner yang dapat menonaktifkan Admin.",
    );
  }

  if (target.status === params.status) return;

  await prisma.membership.update({
    where: { id: target.id },
    data: { status: params.status },
  });

  await recordTeamAudit({
    tenantId: params.tenantId,
    actorId: params.actorId,
    action: "TEAM_MEMBER_STATUS_UPDATED",
    entityType: "Membership",
    entityId: target.id,
    beforeData: { status: target.status },
    afterData: { status: params.status },
    metadata: { status: params.status === "ACTIVE" ? "Aktif" : "Ditangguhkan" },
  });
}

export async function revokeTeamInvitation(params: {
  tenantId: string;
  actorId: string;
  invitationId: string;
}): Promise<void> {
  await assertTenantRole(prisma, {
    tenantId: params.tenantId,
    userId: params.actorId,
    roles: TEAM_MANAGER_ROLES,
  });

  const revoked = await prisma.tenantInvitation.updateMany({
    where: {
      id: params.invitationId,
      tenantId: params.tenantId,
      status: "PENDING",
    },
    data: { status: "REVOKED" },
  });

  if (revoked.count !== 1) {
    throw new AppError(
      "NOT_FOUND",
      "Undangan tidak ditemukan atau sudah tidak aktif.",
    );
  }

  await recordTeamAudit({
    tenantId: params.tenantId,
    actorId: params.actorId,
    action: "TEAM_INVITATION_REVOKED",
    entityType: "TenantInvitation",
    entityId: params.invitationId,
    afterData: { status: "REVOKED" },
  });
}

export async function getInvitationPreview(params: {
  token: string;
  userId: string | null;
}): Promise<{
  id: string;
  tenantName: string;
  tenantSlug: string;
  email: string;
  role: TenantRole;
  status: "PENDING" | "ACCEPTED" | "EXPIRED" | "REVOKED";
  expiresAt: string;
  isExpired: boolean;
  isMember: boolean;
} | null> {
  const invitation = await prisma.tenantInvitation.findUnique({
    where: { token: params.token },
    select: {
      id: true,
      tenantId: true,
      email: true,
      role: true,
      status: true,
      expiresAt: true,
      tenant: { select: { name: true, slug: true } },
    },
  });

  if (!invitation) return null;

  const isMember = params.userId
    ? Boolean(
        await prisma.membership.findUnique({
          where: {
            tenantId_userId: {
              tenantId: invitation.tenantId,
              userId: params.userId,
            },
          },
          select: { id: true },
        }),
      )
    : false;

  return {
    id: invitation.id,
    tenantName: invitation.tenant.name,
    tenantSlug: invitation.tenant.slug,
    email: invitation.email,
    role: invitation.role,
    status: invitation.status,
    expiresAt: invitation.expiresAt.toISOString(),
    isExpired:
      invitation.status === "PENDING" && invitation.expiresAt.getTime() <= Date.now(),
    isMember,
  };
}

export async function acceptTeamInvitation(params: {
  token: string;
  userId: string;
}): Promise<{ tenantId: string; tenantSlug: string }> {
  const invitation = await prisma.tenantInvitation.findUnique({
    where: { token: params.token },
    select: {
      id: true,
      tenantId: true,
      email: true,
      role: true,
      status: true,
      expiresAt: true,
      tenant: {
        select: {
          slug: true,
          deletedAt: true,
          status: true,
        },
      },
    },
  });

  if (
    !invitation ||
    invitation.status !== "PENDING" ||
    invitation.expiresAt.getTime() <= Date.now()
  ) {
    throw new AppError(
      "NOT_FOUND",
      "Undangan tidak valid atau sudah kedaluwarsa.",
    );
  }

  const user = await prisma.user.findUnique({
    where: { id: params.userId },
    select: { email: true, isActive: true, deletedAt: true },
  });

  if (!user || !user.isActive || user.deletedAt) {
    throw new AppError("UNAUTHORIZED", "Akun Anda tidak aktif.");
  }

  if (user.email.toLowerCase() !== invitation.email.toLowerCase()) {
    throw new AppError(
      "FORBIDDEN",
      "Undangan ini ditujukan untuk alamat email lain.",
    );
  }

  if (
    invitation.tenant.deletedAt ||
    ["SUSPENDED", "CANCELLED", "ARCHIVED"].includes(invitation.tenant.status)
  ) {
    throw new AppError(
      "TENANT_INACTIVE",
      "Ruang kerja ini sedang tidak aktif.",
    );
  }

  const existing = await prisma.membership.findUnique({
    where: {
      tenantId_userId: {
        tenantId: invitation.tenantId,
        userId: params.userId,
      },
    },
    select: { status: true },
  });

  if (existing) {
    throw new AppError(
      "CONFLICT",
      "Akun Anda sudah terdaftar di ruang kerja ini.",
    );
  }

  try {
    await prisma.$transaction(async (tx) => {
      const claimed = await tx.tenantInvitation.updateMany({
        where: {
          id: invitation.id,
          status: "PENDING",
          expiresAt: { gt: new Date() },
        },
        data: { status: "ACCEPTED", acceptedAt: new Date() },
      });

      if (claimed.count !== 1) {
        throw new AppError("CONFLICT", "Undangan sudah digunakan.");
      }

      await tx.membership.create({
        data: {
          tenantId: invitation.tenantId,
          userId: params.userId,
          role: invitation.role,
          status: "ACTIVE",
          joinedAt: new Date(),
        },
      });
    });
  } catch (error) {
    if (isUniqueViolation(error)) {
      throw new AppError(
        "CONFLICT",
        "Akun Anda sudah terdaftar di ruang kerja ini.",
      );
    }
    throw error;
  }

  await recordTeamAudit({
    tenantId: invitation.tenantId,
    actorId: params.userId,
    action: "TEAM_INVITATION_ACCEPTED",
    entityType: "TenantInvitation",
    entityId: invitation.id,
    afterData: { status: "ACCEPTED", role: invitation.role },
    metadata: { role: TEAM_ROLE_LABELS[invitation.role] },
  });

  return {
    tenantId: invitation.tenantId,
    tenantSlug: invitation.tenant.slug,
  };
}
