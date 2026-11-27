"use client";

import Image from "next/image";
import Link from "next/link";
import { useMemo, useState } from "react";
import {
  ArrowRight,
  Building2,
  CalendarDays,
  CalendarX2,
  Clock,
  MapPin,
  MonitorSmartphone,
  RotateCcw,
  Search,
  Users,
  Video,
  Wallet,
  X,
} from "lucide-react";

import type { EventType } from "@/lib/generated/prisma/enums";
import { formatCurrency, formatNumber } from "@/lib/format";
import { cn } from "@/lib/utils";
import type { PublicCatalogEvent } from "@/services/catalog";

/* -------------------------------------------------------------------------- */
/*  PRESENTATION HELPERS                                                      */
/*  Kept local to the catalog so the public directory can render the event    */
/*  time exactly as the organizer intends, regardless of the visitor locale.  */
/* -------------------------------------------------------------------------- */

const TIMEZONE_LABELS: Record<string, string> = {
  "Asia/Jakarta": "WIB",
  "Asia/Pontianak": "WIB",
  "Asia/Makassar": "WITA",
  "Asia/Jayapura": "WIT",
  "Asia/Singapore": "SGT",
  "Asia/Kuala_Lumpur": "MYT",
  UTC: "UTC",
};

const MONTHS_SHORT = [
  "Jan",
  "Feb",
  "Mar",
  "Apr",
  "Mei",
  "Jun",
  "Jul",
  "Agu",
  "Sep",
  "Okt",
  "Nov",
  "Des",
] as const;

function timezoneLabel(timeZone: string): string {
  return TIMEZONE_LABELS[timeZone] ?? timeZone.replace(/_/g, " ");
}

function pad(value: number): string {
  return String(value).padStart(2, "0");
}

/** Deterministic "15 Nov 2026 · 09.00" pair, built from explicit parts. */
function scheduleOf(iso: string, timeZone: string) {
  const date = new Date(iso);

  if (Number.isNaN(date.getTime())) {
    return { dateLabel: "Jadwal menyusul", timeLabel: "" };
  }

  try {
    const parts = new Intl.DateTimeFormat("en-GB", {
      timeZone,
      day: "2-digit",
      month: "2-digit",
      year: "numeric",
      hour: "2-digit",
      minute: "2-digit",
      hourCycle: "h23",
    }).formatToParts(date);

    const values = Object.fromEntries(
      parts.map((part) => [part.type, part.value]),
    );
    const monthIndex = Number(values.month) - 1;

    return {
      dateLabel: `${values.day} ${MONTHS_SHORT[monthIndex] ?? values.month} ${values.year}`,
      timeLabel: `${values.hour}.${values.minute}`,
    };
  } catch {
    return {
      dateLabel: `${pad(date.getUTCDate())} ${MONTHS_SHORT[date.getUTCMonth()]} ${date.getUTCFullYear()}`,
      timeLabel: `${pad(date.getUTCHours())}.${pad(date.getUTCMinutes())}`,
    };
  }
}

const TYPE_LABELS: Record<EventType, string> = {
  ONLINE: "Online",
  OFFLINE: "Offline",
  HYBRID: "Hybrid",
};

// Each event format keeps its own pastel home, like a specimen tray.
const TYPE_TINTS: Record<EventType, string> = {
  ONLINE: "bg-mint-surface",
  OFFLINE: "bg-lime-surface",
  HYBRID: "bg-lavender-surface",
};

const PLATFORM_LABELS: Record<
  NonNullable<PublicCatalogEvent["onlinePlatform"]>,
  string
> = {
  ZOOM: "Zoom",
  GOOGLE_MEET: "Google Meet",
  MICROSOFT_TEAMS: "Microsoft Teams",
  WEBEX: "Webex",
  YOUTUBE_LIVE: "YouTube Live",
  OTHER: "Platform online",
};

function describeLocation(event: PublicCatalogEvent): string {
  const platform = event.onlinePlatform
    ? PLATFORM_LABELS[event.onlinePlatform]
    : "Platform online";
  const venue = [event.venueName, event.venueCity].filter(Boolean).join(", ");

  if (event.type === "ONLINE") return platform;
  if (event.type === "OFFLINE") return venue || "Lokasi diumumkan kemudian";
  return venue ? `${venue} · ${platform}` : platform;
}

function LocationIcon({ type }: { type: EventType }) {
  if (type === "ONLINE") {
    return <Video className="mt-0.5 size-4 shrink-0 text-mist" />;
  }
  if (type === "OFFLINE") {
    return <MapPin className="mt-0.5 size-4 shrink-0 text-mist" />;
  }
  return (
    <MonitorSmartphone className="mt-0.5 size-4 shrink-0 text-mist" />
  );
}

/* -------------------------------------------------------------------------- */
/*  FILTERS                                                                   */
/* -------------------------------------------------------------------------- */

type TypeFilter = EventType | "ALL";
type AvailabilityFilter = "ALL" | "AVAILABLE" | "FULL";

const TYPE_FILTERS: readonly { value: TypeFilter; label: string }[] = [
  { value: "ALL", label: "Semua" },
  { value: "ONLINE", label: "Online" },
  { value: "OFFLINE", label: "Offline" },
  { value: "HYBRID", label: "Hybrid" },
];

export interface CatalogBrowserProps {
  items: PublicCatalogEvent[];
  total: number;
  limit: number;
  initialQuery?: string;
}

export function CatalogBrowser({
  items,
  total,
  limit,
  initialQuery = "",
}: CatalogBrowserProps) {
  const [query, setQuery] = useState(initialQuery);
  const [typeFilter, setTypeFilter] = useState<TypeFilter>("ALL");
  const [availability, setAvailability] =
    useState<AvailabilityFilter>("ALL");

  const hasFilters =
    query.trim().length > 0 || typeFilter !== "ALL" || availability !== "ALL";

  const filtered = useMemo(() => {
    const needle = query.trim().toLowerCase();

    return items.filter((event) => {
      if (typeFilter !== "ALL" && event.type !== typeFilter) return false;

      if (availability === "AVAILABLE" && event.remainingQuota === 0) {
        return false;
      }
      if (availability === "FULL" && event.remainingQuota !== 0) {
        return false;
      }

      if (!needle) return true;

      return (
        event.title.toLowerCase().includes(needle) ||
        event.tenant.name.toLowerCase().includes(needle)
      );
    });
  }, [availability, items, query, typeFilter]);

  function resetFilters() {
    setQuery("");
    setTypeFilter("ALL");
    setAvailability("ALL");
  }

  return (
    <div>
      {/* ---------------------------------------------------------------- */}
      {/* FILTER BAR                                                        */}
      {/* ---------------------------------------------------------------- */}
      <div className="rounded-xl bg-paper-white p-4 shadow-paper sm:p-5">
        <div className="flex flex-col gap-3 lg:flex-row lg:items-center">
          <div className="relative flex-1">
            <Search className="pointer-events-none absolute top-1/2 left-3.5 size-4 -translate-y-1/2 text-mist" />
            <input
              type="search"
              value={query}
              onChange={(event) => setQuery(event.target.value)}
              placeholder="Cari judul event atau instansi…"
              aria-label="Cari event berdasarkan judul atau instansi"
              className="h-11 w-full rounded-lg border border-lichen-gray/35 bg-paper-white pr-10 pl-10 text-sm text-forest-ink transition-colors placeholder:text-mist focus:border-forest-ink focus:ring-2 focus:ring-forest-ink/15 focus:outline-none"
            />
            {query ? (
              <button
                type="button"
                onClick={() => setQuery("")}
                aria-label="Hapus pencarian"
                className="absolute top-1/2 right-2 flex size-7 -translate-y-1/2 items-center justify-center rounded-full text-mist transition-colors hover:bg-meadow hover:text-forest-ink"
              >
                <X className="size-4" />
              </button>
            ) : null}
          </div>

          <div
            role="group"
            aria-label="Filter tipe acara"
            className="flex flex-wrap items-center gap-1 rounded-full border border-line bg-parchment p-1"
          >
            {TYPE_FILTERS.map((option) => {
              const isActive = typeFilter === option.value;

              return (
                <button
                  key={option.value}
                  type="button"
                  onClick={() => setTypeFilter(option.value)}
                  aria-pressed={isActive}
                  className={cn(
                    "h-9 rounded-full px-3.5 text-sm font-medium transition-all",
                    isActive
                      ? "bg-forest-ink text-white shadow-paper"
                      : "text-slate hover:bg-paper-white hover:text-forest-ink",
                  )}
                >
                  {option.label}
                </button>
              );
            })}
          </div>

          <div>
            <label htmlFor="catalog-availability" className="sr-only">
              Status ketersediaan kuota
            </label>
            <select
              id="catalog-availability"
              value={availability}
              onChange={(event) =>
                setAvailability(event.target.value as AvailabilityFilter)
              }
              className="h-11 w-full rounded-lg border border-lichen-gray/35 bg-paper-white px-3 text-sm text-forest-ink transition-colors focus:border-forest-ink focus:ring-2 focus:ring-forest-ink/15 focus:outline-none lg:w-44"
            >
              <option value="ALL">Semua kuota</option>
              <option value="AVAILABLE">Masih tersedia</option>
              <option value="FULL">Kuota penuh</option>
            </select>
          </div>
        </div>

        <div className="mt-3 flex flex-wrap items-center justify-between gap-2 border-t border-line pt-3">
          <p className="text-xs text-stone">
            Menampilkan{" "}
            <span className="font-medium text-forest-ink">
              {formatNumber(filtered.length)}
            </span>{" "}
            dari {formatNumber(total)} event
            {total > limit ? (
              <span className="text-mist">
                {" "}
                · {formatNumber(limit)} jadwal terdekat
              </span>
            ) : null}
          </p>

          {hasFilters ? (
            <button
              type="button"
              onClick={resetFilters}
              className="inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-xs font-medium text-forest-ink transition-colors hover:bg-meadow"
            >
              <RotateCcw className="size-3.5" />
              Atur ulang filter
            </button>
          ) : (
            <p className="inline-flex items-center gap-1.5 text-xs text-mist">
              <Clock className="size-3.5" />
              Diurutkan dari jadwal terdekat
            </p>
          )}
        </div>
      </div>

      {/* ---------------------------------------------------------------- */}
      {/* RESULTS                                                           */}
      {/* ---------------------------------------------------------------- */}
      {items.length === 0 ? (
        <EmptyState
          title="Belum ada event mendatang"
          description="Event publik yang belum selesai akan muncul di direktori ini. Cek kembali beberapa saat lagi."
        />
      ) : filtered.length === 0 ? (
        <EmptyState
          title="Tidak ada event yang cocok"
          description="Coba kata kunci lain, ganti tipe acara, atau tampilkan seluruh ketersediaan kuota."
          action={
            <button
              type="button"
              onClick={resetFilters}
              className="inline-flex h-10 items-center gap-2 rounded-full border-[1.5px] border-forest-ink bg-transparent px-4 text-sm font-medium text-forest-ink transition-colors hover:bg-meadow"
            >
              <RotateCcw className="size-4" />
              Atur ulang filter
            </button>
          }
        />
      ) : (
        <div className="mt-8 grid gap-6 sm:grid-cols-2 xl:grid-cols-3">
          {filtered.map((event) => (
            <CatalogCard key={event.id} event={event} />
          ))}
        </div>
      )}
    </div>
  );
}

/* -------------------------------------------------------------------------- */
/*  EVENT CARD                                                                */
/* -------------------------------------------------------------------------- */

function CatalogCard({ event }: { event: PublicCatalogEvent }) {
  const href = `/${event.tenant.slug}/${event.slug}`;
  const remaining = event.remainingQuota;
  const isFull = remaining === 0;
  const isLow =
    remaining !== null &&
    !isFull &&
    event.quota !== null &&
    remaining <= Math.max(1, Math.round(event.quota * 0.2));

  const quotaUsed =
    event.quota === null || event.quota === 0
      ? 0
      : Math.min(
          100,
          Math.round((event.registeredCount / event.quota) * 100),
        );

  const schedule = scheduleOf(event.startAt, event.timezone);
  const zone = timezoneLabel(event.timezone);

  return (
    <Link
      href={href}
      className="card-lift group flex h-full flex-col overflow-hidden rounded-xl bg-paper-white shadow-paper outline-none focus-visible:ring-2 focus-visible:ring-forest-ink/40"
    >
      {/* COVER ---------------------------------------------------------- */}
      <div className="relative aspect-[16/9] w-full overflow-hidden bg-parchment">
        {event.coverImageUrl ? (
          <Image
            src={event.coverImageUrl}
            alt={`Sampul ${event.title}`}
            fill
            sizes="(max-width: 640px) 100vw, (max-width: 1280px) 50vw, 33vw"
            className="object-cover transition-transform duration-500 group-hover:scale-[1.04]"
          />
        ) : (
          <div className="relative flex size-full items-center justify-center bg-parchment">
            <div className="flex flex-col items-center gap-2">
              <span className="flex size-12 items-center justify-center rounded-full bg-sage-glow text-deep-forest shadow-paper">
                <CalendarDays className="size-5" />
              </span>
              <span className="text-[10px] font-medium tracking-[0.22em] text-mist uppercase">
                Atmacara
              </span>
            </div>
          </div>
        )}

        <div className="absolute inset-x-3 top-3 flex items-start justify-between gap-2">
          <span
            className={cn(
              "inline-flex items-center gap-1.5 rounded-full border border-forest-ink/15 px-2.5 py-1 text-[10px] font-medium tracking-[0.08em] uppercase shadow-paper",
              TYPE_TINTS[event.type],
              "text-forest-ink",
            )}
          >
            {event.type === "ONLINE" ? (
              <Video className="size-3" />
            ) : event.type === "OFFLINE" ? (
              <MapPin className="size-3" />
            ) : (
              <MonitorSmartphone className="size-3" />
            )}
            {TYPE_LABELS[event.type]}
          </span>

          {isFull ? (
            <span className="rounded-full border border-plum/25 bg-petal px-2.5 py-1 text-[10px] font-medium tracking-[0.08em] text-plum uppercase shadow-paper">
              Kuota penuh
            </span>
          ) : isLow ? (
            <span className="rounded-full border border-saffron/25 bg-buttercream px-2.5 py-1 text-[10px] font-medium tracking-[0.08em] text-saffron uppercase shadow-paper">
              Hampir penuh
            </span>
          ) : null}
        </div>
      </div>

      {/* BODY ----------------------------------------------------------- */}
      <div className="flex flex-1 flex-col gap-3 p-5">
        <p className="flex min-w-0 items-center gap-1.5 text-xs font-medium text-stone">
          <Building2
            className="size-3.5 shrink-0 text-deep-forest"
            aria-hidden
          />
          <span className="truncate">{event.tenant.name}</span>
        </p>

        <div>
          <h2 className="line-clamp-2 font-heading text-lg leading-snug font-medium tracking-tight text-forest-ink">
            {event.title}
          </h2>
          {event.summary ? (
            <p className="mt-1.5 line-clamp-2 text-sm leading-relaxed text-lichen-gray">
              {event.summary}
            </p>
          ) : null}
        </div>

        <dl className="space-y-2 text-sm">
          <div className="flex items-start gap-2">
            <CalendarDays className="mt-0.5 size-4 shrink-0 text-mist" />
            <span className="min-w-0 text-stone">
              <span className="font-medium text-forest-ink">
                {schedule.dateLabel}
              </span>
              {schedule.timeLabel ? (
                <span className="text-mist"> · {schedule.timeLabel}</span>
              ) : null}{" "}
              <span className="rounded-full bg-parchment px-1.5 py-0.5 text-[10px] tracking-[0.04em] text-stone">
                {zone}
              </span>
            </span>
          </div>
          <div className="flex items-start gap-2 text-stone">
            <LocationIcon type={event.type} />
            <span className="line-clamp-1">{describeLocation(event)}</span>
          </div>
        </dl>

        {/* QUOTA ------------------------------------------------------- */}
        <div className="mt-auto space-y-2 border-t border-line pt-3.5">
          {remaining === null ? (
            <p className="flex items-center gap-1.5 text-xs text-mist">
              <Users className="size-3.5" />
              Kuota tidak dibatasi
            </p>
          ) : (
            <div className="space-y-1.5">
              <div className="flex items-center justify-between gap-2 text-xs">
                <span
                  className={cn(
                    "inline-flex items-center gap-1.5 font-medium",
                    isFull ? "text-plum" : "text-stone",
                  )}
                >
                  <Users
                    className={cn(
                      "size-3.5",
                      isFull ? "text-plum" : "text-mist",
                    )}
                  />
                  {isFull
                    ? "Kuota penuh"
                    : `Tersisa ${formatNumber(remaining)} kursi`}
                </span>
                <span className="text-mist">
                  {formatNumber(event.registeredCount)}/
                  {formatNumber(event.quota ?? 0)}
                </span>
              </div>
              <div className="h-1.5 w-full overflow-hidden rounded-full bg-parchment">
                <div
                  className={cn(
                    "h-full rounded-full transition-all",
                    isFull
                      ? "bg-plum"
                      : isLow
                        ? "bg-saffron"
                        : "bg-deep-forest",
                  )}
                  style={{ width: `${quotaUsed}%` }}
                />
              </div>
            </div>
          )}

          <div className="flex items-center justify-between gap-2 pt-1">
            <span className="inline-flex items-center gap-1.5 text-xs text-mist">
              <Wallet className="size-3.5" />
              {event.isPaid
                ? formatCurrency(event.price, event.currency)
                : "Tanpa biaya"}
            </span>
            <span className="inline-flex items-center gap-1.5 text-xs font-medium text-forest-ink">
              Lihat detail &amp; daftar
              <ArrowRight className="size-3.5 transition-transform group-hover:translate-x-0.5" />
            </span>
          </div>
        </div>
      </div>
    </Link>
  );
}

/* -------------------------------------------------------------------------- */
/*  EMPTY STATES                                                              */
/* -------------------------------------------------------------------------- */

function EmptyState({
  title,
  description,
  action,
}: {
  title: string;
  description: string;
  action?: React.ReactNode;
}) {
  return (
    <div className="mt-8 flex flex-col items-center justify-center gap-4 rounded-[29px] border border-dashed border-lichen-gray/40 bg-paper-white px-6 py-16 text-center shadow-paper">
      <div className="flex size-14 items-center justify-center rounded-full bg-sage-glow">
        <CalendarX2 className="size-6 text-deep-forest" />
      </div>
      <div className="max-w-sm space-y-1.5">
        <p className="font-heading text-lg font-medium tracking-tight text-forest-ink">
          {title}
        </p>
        <p className="text-sm leading-relaxed text-lichen-gray">{description}</p>
      </div>
      {action ?? (
        <Link
          href="/"
          className="inline-flex h-10 items-center gap-2 rounded-full border-[1.5px] border-forest-ink bg-transparent px-4 text-sm font-medium text-forest-ink transition-colors hover:bg-meadow"
        >
          Kembali ke beranda
        </Link>
      )}
    </div>
  );
}
