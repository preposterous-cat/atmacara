const DATE_TIME_FORMATTERS = new Map<string, Intl.DateTimeFormat>();
const DATE_FORMATTERS = new Map<string, Intl.DateTimeFormat>();

function getDateTimeFormatter(timeZone: string): Intl.DateTimeFormat {
  const cached = DATE_TIME_FORMATTERS.get(timeZone);
  if (cached) return cached;

  const formatter = new Intl.DateTimeFormat("id-ID", {
    dateStyle: "full",
    timeStyle: "short",
    timeZone,
  });

  DATE_TIME_FORMATTERS.set(timeZone, formatter);
  return formatter;
}

function getDateFormatter(timeZone: string): Intl.DateTimeFormat {
  const cached = DATE_FORMATTERS.get(timeZone);
  if (cached) return cached;

  const formatter = new Intl.DateTimeFormat("id-ID", {
    dateStyle: "full",
    timeZone,
  });

  DATE_FORMATTERS.set(timeZone, formatter);
  return formatter;
}

export function formatDateTime(
  iso: string | null | undefined,
  timeZone = "Asia/Jakarta",
): string {
  if (!iso) return "—";

  try {
    return getDateTimeFormatter(timeZone).format(new Date(iso));
  } catch {
    return iso;
  }
}

export function formatDate(
  iso: string | null | undefined,
  timeZone = "Asia/Jakarta",
): string {
  if (!iso) return "—";

  try {
    return getDateFormatter(timeZone).format(new Date(iso));
  } catch {
    return iso;
  }
}

/**
 * Converts an ISO timestamp into the value expected by `<input type="datetime-local">`
 * for the given timezone (defaults to the event timezone, WIB). Using the
 * event timezone keeps round-trips stable regardless of the browser locale.
 */
export function formatDateTimeLocal(
  iso: string | null | undefined,
  timeZone = "Asia/Jakarta",
): string {
  if (!iso) return "";

  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return "";

  try {
    const parts = new Intl.DateTimeFormat("en-CA", {
      timeZone,
      year: "numeric",
      month: "2-digit",
      day: "2-digit",
      hour: "2-digit",
      minute: "2-digit",
      hourCycle: "h23",
    }).formatToParts(date);

    const values = Object.fromEntries(
      parts.map((part) => [part.type, part.value]),
    );

    return `${values.year}-${values.month}-${values.day}T${values.hour}:${values.minute}`;
  } catch {
    const pad = (value: number) => String(value).padStart(2, "0");
    return `${date.getUTCFullYear()}-${pad(date.getUTCMonth() + 1)}-${pad(
      date.getUTCDate(),
    )}T${pad(date.getUTCHours())}:${pad(date.getUTCMinutes())}`;
  }
}

/**
 * Compact `YYYY-MM-DD HH:mm` in the given timezone, used for spreadsheet
 * exports where a locale-formatted date ("Minggu, 15 November 2026 pukul ...")
 * would not be parseable by Excel.
 */
export function formatDateTimeCompact(
  iso: string | null | undefined,
  timeZone = "Asia/Jakarta",
): string {
  const parts = getCompactParts(iso, timeZone, false);

  return parts ? `${parts.date} ${parts.time}` : "";
}

/** Compact `YYYY-MM-DD` in the given timezone (report filenames, headers). */
export function formatDateCompact(
  iso: string | null | undefined,
  timeZone = "Asia/Jakarta",
): string {
  return getCompactParts(iso, timeZone, true)?.date ?? "";
}

function getCompactParts(
  iso: string | null | undefined,
  timeZone: string,
  dateOnly: boolean,
): { date: string; time: string } | null {
  if (!iso) return null;

  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return null;

  try {
    const parts = new Intl.DateTimeFormat("en-CA", {
      timeZone,
      year: "numeric",
      month: "2-digit",
      day: "2-digit",
      ...(dateOnly
        ? {}
        : {
            hour: "2-digit",
            minute: "2-digit",
            hourCycle: "h23" as const,
          }),
    }).formatToParts(date);

    const values = Object.fromEntries(
      parts.map((part) => [part.type, part.value]),
    );

    return {
      date: `${values.year}-${values.month}-${values.day}`,
      time: dateOnly ? "" : `${values.hour}:${values.minute}`,
    };
  } catch {
    const pad = (value: number) => String(value).padStart(2, "0");
    const utcDate = `${date.getUTCFullYear()}-${pad(date.getUTCMonth() + 1)}-${pad(
      date.getUTCDate(),
    )}`;

    return {
      date: utcDate,
      time: dateOnly
        ? ""
        : `${pad(date.getUTCHours())}:${pad(date.getUTCMinutes())}`,
    };
  }
}

export function formatCurrency(amount: string, currency = "IDR"): string {
  const value = Number(amount);

  if (!Number.isFinite(value)) return amount;

  try {
    return new Intl.NumberFormat("id-ID", {
      style: "currency",
      currency,
      maximumFractionDigits: 0,
    }).format(value);
  } catch {
    return `${currency} ${value.toLocaleString("id-ID")}`;
  }
}

export function formatNumber(value: number): string {
  return new Intl.NumberFormat("id-ID").format(value);
}
