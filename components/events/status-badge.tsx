import { Badge } from "@/components/ui/badge";
import type { EventStatus } from "@/lib/generated/prisma/enums";

const STATUS_LABELS: Record<EventStatus, string> = {
  DRAFT: "Draft",
  PUBLISHED: "Terbit",
  REGISTRATION_CLOSED: "Pendaftaran Ditutup",
  ONGOING: "Berlangsung",
  COMPLETED: "Selesai",
  CANCELLED: "Dibatalkan",
  ARCHIVED: "Diarsipkan",
};

type BadgeVariant =
  | "default"
  | "secondary"
  | "destructive"
  | "outline"
  | "ghost"
  | "link";

const STATUS_VARIANTS: Record<EventStatus, BadgeVariant> = {
  DRAFT: "secondary",
  PUBLISHED: "default",
  REGISTRATION_CLOSED: "outline",
  ONGOING: "default",
  COMPLETED: "outline",
  CANCELLED: "destructive",
  ARCHIVED: "outline",
};

export function EventStatusBadge({ status }: { status: EventStatus }) {
  return (
    <Badge variant={STATUS_VARIANTS[status]}>{STATUS_LABELS[status]}</Badge>
  );
}
