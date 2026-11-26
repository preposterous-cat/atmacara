import type { OrganizationType, TenantRole } from "@/lib/generated/prisma/enums";

export type TenantWorkspaceSettings = {
  id: string;
  name: string;
  legalName: string | null;
  organizationType: OrganizationType;
  timezone: string;
  locale: string;
  supportEmail: string | null;
  emailFromName: string | null;
  emailFromEmail: string | null;
  canManage: boolean;
};

export const ORGANIZATION_TYPE_LABELS: Record<OrganizationType, string> = {
  GOVERNMENT: "Pemerintah",
  UNIVERSITY: "Universitas",
  SCHOOL: "Sekolah",
  CORPORATE: "Perusahaan",
  EVENT_ORGANIZER: "Event organizer",
  COMMUNITY: "Komunitas",
  NON_PROFIT: "Nirlaba",
  OTHER: "Lainnya",
};

export const TENANT_TIMEZONES = [
  "Asia/Jakarta",
  "Asia/Makassar",
  "Asia/Jayapura",
  "Asia/Singapore",
] as const;

export function canManageWorkspace(role: TenantRole): boolean {
  return role === "OWNER" || role === "ADMIN";
}
