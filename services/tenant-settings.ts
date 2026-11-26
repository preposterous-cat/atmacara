import "server-only";

import { assertTenantRole } from "@/lib/auth/authorize";
import { AppError } from "@/lib/errors";
import { prisma } from "@/lib/prisma";
import { canManageWorkspace } from "@/lib/tenant-settings";

export async function updateTenantWorkspaceSettings(params: {
  tenantId: string;
  actorId: string;
  name: string;
  legalName: string | null;
  organizationType: "GOVERNMENT" | "UNIVERSITY" | "SCHOOL" | "CORPORATE" | "EVENT_ORGANIZER" | "COMMUNITY" | "NON_PROFIT" | "OTHER";
  timezone: "Asia/Jakarta" | "Asia/Makassar" | "Asia/Jayapura" | "Asia/Singapore";
  locale: "id-ID" | "en-US";
  supportEmail: string | null;
  emailFromName: string | null;
  emailFromEmail: string | null;
}) {
  const role = await assertTenantRole(prisma, {
    tenantId: params.tenantId,
    userId: params.actorId,
    roles: ["OWNER", "ADMIN"],
  });

  if (!canManageWorkspace(role)) {
    throw new AppError("FORBIDDEN", "Role Anda tidak dapat mengubah pengaturan workspace.");
  }

  const current = await prisma.tenant.findUnique({
    where: { id: params.tenantId },
    select: { name: true, legalName: true, organizationType: true, timezone: true, locale: true, supportEmail: true, emailFromName: true, emailFromEmail: true },
  });
  if (!current) throw new AppError("NOT_FOUND", "Workspace tidak ditemukan.");

  await prisma.$transaction([
    prisma.tenant.update({
      where: { id: params.tenantId },
      data: {
        name: params.name,
        legalName: params.legalName || null,
        organizationType: params.organizationType,
        timezone: params.timezone,
        locale: params.locale,
        supportEmail: params.supportEmail || null,
        emailFromName: params.emailFromName || null,
        emailFromEmail: params.emailFromEmail || null,
      },
    }),
    prisma.auditLog.create({
      data: {
        tenantId: params.tenantId,
        actorId: params.actorId,
        action: "TENANT_WORKSPACE_SETTINGS_UPDATED",
        entityType: "Tenant",
        entityId: params.tenantId,
        beforeData: current,
        afterData: {
          name: params.name,
          legalName: params.legalName,
          organizationType: params.organizationType,
          timezone: params.timezone,
          locale: params.locale,
          supportEmail: params.supportEmail,
          emailFromName: params.emailFromName,
          emailFromEmail: params.emailFromEmail,
        },
      },
    }),
  ]);
}
