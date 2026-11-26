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

/**
 * Operational tones for organizers: published sits on meadow, ongoing on sage,
 * closed registration on buttercream, cancelled on petal, and everything else
 * stays neutral so the list never looks alarmist.
 */
const STATUS_TONES: Record<EventStatus, string> = {
  DRAFT: "border-line bg-parchment text-stone",
  PUBLISHED: "border-forest-ink/15 bg-meadow text-deep-forest",
  REGISTRATION_CLOSED: "border-saffron/25 bg-buttercream text-saffron",
  ONGOING: "border-deep-forest/25 bg-sage-glow text-deep-forest",
  COMPLETED: "border-line bg-paper-white text-stone",
  CANCELLED: "border-danger-border bg-danger-soft text-danger",
  ARCHIVED: "border-line bg-paper-white text-mist",
};

export function EventStatusBadge({ status }: { status: EventStatus }) {
  return (
    <Badge variant="outline" className={STATUS_TONES[status]}>
      {STATUS_LABELS[status]}
    </Badge>
  );
}
