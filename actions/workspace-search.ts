"use server";

import { z } from "zod";

import { runAction, type ActionResult } from "@/lib/action-result";
import { getViewer } from "@/lib/auth/access";
import { AppError } from "@/lib/errors";
import type { EventStatus } from "@/lib/generated/prisma/enums";
import { formatDateTime } from "@/lib/format";
import { parseInput } from "@/lib/validation";
import {
  WORKSPACE_PAGES,
  type WorkspaceSearchItem,
} from "@/lib/workspace-search";
import { searchTenantEvents } from "@/services/event-search";

const searchSchema = z.object({
  query: z
    .string()
    .trim()
    .min(2, "Ketik minimal 2 karakter.")
    .max(80, "Pencarian terlalu panjang."),
});

const STATUS_LABELS: Record<EventStatus, string> = {
  DRAFT: "Draft",
  PUBLISHED: "Terbit",
  REGISTRATION_CLOSED: "Pendaftaran ditutup",
  ONGOING: "Berlangsung",
  COMPLETED: "Selesai",
  CANCELLED: "Dibatalkan",
  ARCHIVED: "Diarsipkan",
};

/**
 * Global search for the dashboard header.
 *
 * Searches the active tenant's events and the workspace's real static pages.
 * It is not a public endpoint: the viewer and their membership are resolved
 * before any event query runs.
 */
export async function searchWorkspaceAction(input: {
  query: string;
}): Promise<ActionResult<WorkspaceSearchItem[]>> {
  return runAction(async () => {
    const { query } = parseInput(searchSchema, input);

    const viewer = await getViewer();

    if (!viewer) {
      throw new AppError("UNAUTHORIZED", "Sesi Anda sudah berakhir.");
    }

    if (!viewer.tenant) {
      throw new AppError("FORBIDDEN", "Ruang kerja tidak ditemukan.");
    }

    const normalized = query.toLowerCase();

    const pages = WORKSPACE_PAGES.filter((page) =>
      `${page.title} ${page.description}`.toLowerCase().includes(normalized),
    ).slice(0, 4);

    const hits = await searchTenantEvents(viewer.tenant.id, query);

    const events: WorkspaceSearchItem[] = hits.map((event) => ({
      id: `event:${event.id}`,
      title: event.title,
      description: `${STATUS_LABELS[event.status]} · ${formatDateTime(
        event.startAt.toISOString(),
        event.timezone,
      )}`,
      href: `/dashboard/events/${event.id}`,
      kind: "event",
    }));

    return [...events, ...pages];
  });
}
