import type { EventStaffRole } from "@/lib/generated/prisma/enums";

export const EVENT_STAFF_ROLE_LABELS: Record<EventStaffRole, string> = {
  CO_ORGANIZER: "Co-organizer",
  MODERATOR: "Moderator",
  CHECKIN_OPERATOR: "Operator check-in",
  SPEAKER: "Pembicara",
  FINANCE: "Finance",
  VIEWER: "Viewer",
};
