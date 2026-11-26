import type {
  MembershipStatus,
  TenantRole,
} from "@/lib/generated/prisma/enums";

/** Roles that can be assigned from the Team & Access screen. */
export type AssignableTeamRole = Exclude<TenantRole, "OWNER">;

export const ASSIGNABLE_TEAM_ROLES: AssignableTeamRole[] = [
  "ADMIN",
  "ORGANIZER",
  "STAFF",
  "FINANCE",
];

export const TEAM_ROLE_LABELS: Record<TenantRole, string> = {
  OWNER: "Owner",
  ADMIN: "Admin",
  ORGANIZER: "Organizer",
  STAFF: "Staff",
  FINANCE: "Finance",
};

export type TeamMemberStatus = Extract<
  MembershipStatus,
  "ACTIVE" | "SUSPENDED"
>;

export type TeamMember = {
  membershipId: string;
  userId: string;
  name: string;
  email: string;
  avatarUrl: string | null;
  role: TenantRole;
  status: TeamMemberStatus;
  joinedAt: string | null;
  isCurrentUser: boolean;
};

export type TeamInvitation = {
  id: string;
  email: string;
  role: TenantRole;
  token: string | null;
  expiresAt: string;
  createdAt: string;
  invitedByName: string | null;
  isExpired: boolean;
};

export type TeamOverview = {
  members: TeamMember[];
  invitations: TeamInvitation[];
  auditLogs: TeamAuditLog[];
  canManage: boolean;
  viewerRole: TenantRole;
  currentUserId: string;
};

export type TeamAuditLog = {
  id: string;
  action: string;
  actorName: string;
  actorEmail: string | null;
  entityLabel: string;
  metadata: Record<string, string>;
  createdAt: string;
};
