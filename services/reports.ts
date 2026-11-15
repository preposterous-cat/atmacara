import "server-only";

import { assertTenantRole, EVENT_MANAGER_ROLES } from "@/lib/auth/authorize";
import { toCsv } from "@/lib/csv";
import { AppError } from "@/lib/errors";
import type {
  AttendanceMethod,
  PaymentStatus,
  RegistrationStatus,
} from "@/lib/generated/prisma/enums";
import { formatDateCompact, formatDateTimeCompact } from "@/lib/format";
import { prisma } from "@/lib/prisma";

/**
 * ============================================================================
 *  SPJ (SURAT PERTANGGUNG JAWABAN) ATTENDEE REPORT
 * ============================================================================
 * Registrant + attendance recap for a single event, exported as CSV.
 *
 * Who may export: OWNER / ADMIN / ORGANIZER of the event's tenant. The report
 * contains participant PII, so STAFF and FINANCE are intentionally excluded.
 *
 * CSV (not XLSX) is deliberate: it opens natively in Excel and LibreOffice, is
 * auditable as plain text, and needs no spreadsheet dependency in the bundle.
 */

/** Safety valve: one action response should stay small and fast to render. */
const MAX_REPORT_ROWS = 10_000;

const REGISTRATION_STATUS_LABELS: Record<RegistrationStatus, string> = {
  PENDING_APPROVAL: "Menunggu persetujuan",
  PENDING_PAYMENT: "Menunggu pembayaran",
  WAITLISTED: "Daftar tunggu",
  CONFIRMED: "Terkonfirmasi",
  CANCELLED: "Dibatalkan",
  EXPIRED: "Kedaluwarsa",
  REFUNDED: "Dikembalikan",
  REJECTED: "Ditolak",
};

const PAYMENT_STATUS_LABELS: Record<PaymentStatus, string> = {
  NOT_REQUIRED: "Tidak diperlukan",
  PENDING: "Menunggu",
  PAID: "Lunas",
  FAILED: "Gagal",
  EXPIRED: "Kedaluwarsa",
  REFUNDED: "Dikembalikan",
  PARTIALLY_REFUNDED: "Dikembalikan sebagian",
  CHALLENGE: "Sengketa",
};

const ATTENDANCE_METHOD_LABELS: Record<AttendanceMethod, string> = {
  QR_SCAN: "Pindai QR",
  SELF_CHECK_IN: "Check-in mandiri",
  MANUAL: "Manual",
  IMPORT: "Impor",
};

export interface EventAttendeeReportTotals {
  /** Registrations included in the CSV (everything except CANCELLED). */
  registrations: number;
  confirmed: number;
  attended: number;
  cancelled: number;
}

export interface EventAttendeeReportExport {
  filename: string;
  content: string;
  mimeType: "text/csv;charset=utf-8";
  rowCount: number;
  totals: EventAttendeeReportTotals;
  eventTitle: string;
}

const CSV_HEADERS = [
  "No",
  "Nama Peserta",
  "Email",
  "Instansi",
  "Jabatan",
  "No. Telepon",
  "Kode Tiket",
  "Status Pendaftaran",
  "Status Pembayaran",
  "Status Kehadiran",
  "Waktu Check-in",
  "Metode Check-in",
] as const;

export async function buildEventAttendeeCsv(
  eventId: string,
  userId: string,
): Promise<EventAttendeeReportExport> {
  const event = await prisma.event.findFirst({
    where: { id: eventId, deletedAt: null },
    select: {
      id: true,
      tenantId: true,
      title: true,
      slug: true,
      timezone: true,
      startAt: true,
      tenant: { select: { name: true, slug: true } },
    },
  });

  if (!event) {
    throw new AppError("EVENT_NOT_FOUND", "Event tidak ditemukan.");
  }

  // Cross-tenant protection: the role check runs against the event's tenant,
  // never against a tenant id supplied by the client.
  await assertTenantRole(prisma, {
    tenantId: event.tenantId,
    userId,
    roles: EVENT_MANAGER_ROLES,
  });

  const grouped = await prisma.registration.groupBy({
    by: ["status"],
    where: { eventId: event.id, tenantId: event.tenantId },
    _count: { _all: true },
  });

  let registrations = 0;
  let cancelled = 0;

  for (const group of grouped) {
    if (group.status === "CANCELLED") {
      cancelled += group._count._all;
    } else {
      registrations += group._count._all;
    }
  }

  if (registrations > MAX_REPORT_ROWS) {
    throw new AppError(
      "VALIDATION",
      `Laporan memiliki lebih dari ${MAX_REPORT_ROWS} baris. Hubungi dukungan untuk ekspor bertahap.`,
    );
  }

  const rows = await prisma.registration.findMany({
    where: {
      eventId: event.id,
      tenantId: event.tenantId,
      status: { not: "CANCELLED" },
    },
    select: {
      attendeeName: true,
      attendeeEmail: true,
      attendeeOrganization: true,
      attendeeJobTitle: true,
      attendeePhone: true,
      registrationCode: true,
      status: true,
      paymentStatus: true,
      checkedInAt: true,
      checkInMethod: true,
    },
    orderBy: [{ attendeeName: "asc" }, { createdAt: "asc" }],
    take: MAX_REPORT_ROWS,
  });

  let confirmed = 0;
  let attended = 0;

  const cells = rows.map((row, index) => {
    if (row.status === "CONFIRMED") confirmed += 1;
    if (row.checkedInAt) attended += 1;

    return [
      index + 1,
      row.attendeeName,
      row.attendeeEmail,
      row.attendeeOrganization ?? "",
      row.attendeeJobTitle ?? "",
      row.attendeePhone ?? "",
      row.registrationCode,
      REGISTRATION_STATUS_LABELS[row.status],
      PAYMENT_STATUS_LABELS[row.paymentStatus],
      row.checkedInAt ? "Hadir" : "Tidak hadir",
      row.checkedInAt
        ? formatDateTimeCompact(row.checkedInAt.toISOString(), event.timezone)
        : "",
      row.checkInMethod
        ? ATTENDANCE_METHOD_LABELS[row.checkInMethod]
        : "",
    ] satisfies readonly unknown[];
  });

  const datePart =
    formatDateCompact(event.startAt.toISOString(), event.timezone).replace(
      /-/g,
      "",
    ) || "event";

  return {
    filename: `spj-${event.tenant.slug}-${event.slug}-${datePart}.csv`,
    content: toCsv(CSV_HEADERS, cells),
    mimeType: "text/csv;charset=utf-8",
    rowCount: rows.length,
    totals: { registrations, confirmed, attended, cancelled },
    eventTitle: event.title,
  };
}
