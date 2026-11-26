export const AUDIT_ACTION_LABELS: Record<string, string> = {
  USER_PROFILE_UPDATED: "memperbarui profil",
  USER_NOTIFICATION_PREFERENCES_UPDATED: "memperbarui preferensi notifikasi",
  TENANT_WORKSPACE_SETTINGS_UPDATED: "memperbarui pengaturan workspace",
  MEMBERSHIP_ROLE_UPDATED: "mengubah role anggota",
  MEMBERSHIP_STATUS_UPDATED: "mengubah status anggota",
  TEAM_INVITATION_CREATED: "mengundang anggota tim",
  TEAM_INVITATION_RESENT: "mengirim ulang undangan",
  TEAM_INVITATION_REVOKED: "membatalkan undangan",
  TEAM_INVITATION_ACCEPTED: "menerima undangan tim",
  EVENT_REGISTRATION_CLOSED: "menutup pendaftaran event",
  EVENT_ARCHIVED: "mengarsipkan event",
  FINANCE_EXPENSE_CREATED: "mencatat pengeluaran event",
  FINANCE_EXPENSE_APPROVED: "menyetujui pengeluaran event",
  FINANCE_EXPENSE_REJECTED: "menolak pengeluaran event",
};

export function auditActionLabel(action: string): string {
  return AUDIT_ACTION_LABELS[action] ?? action.toLowerCase().replaceAll("_", " ");
}
