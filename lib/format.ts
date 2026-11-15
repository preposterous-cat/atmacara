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
