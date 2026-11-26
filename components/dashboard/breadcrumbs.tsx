"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { ChevronRight } from "lucide-react";

import { cn } from "@/lib/utils";

interface Crumb {
  label: string;
  href?: string;
}

function buildCrumbs(pathname: string): Crumb[] {
  const home: Crumb = { label: "Beranda", href: "/dashboard" };
  const events: Crumb = { label: "Semua event", href: "/dashboard/events" };

  if (pathname === "/dashboard") {
    return [{ label: "Beranda" }];
  }

  if (pathname === "/dashboard/events") {
    return [home, { label: "Semua event" }];
  }

  if (pathname === "/dashboard/activity") {
    return [home, { label: "Aktivitas" }];
  }

  if (pathname === "/dashboard/audit-log") {
    return [home, { label: "Audit Log" }];
  }

  if (pathname === "/dashboard/team") {
    return [home, { label: "Administrasi" }, { label: "Team & Access" }];
  }

  if (pathname === "/dashboard/finance") {
    return [home, { label: "Keuangan" }, { label: "Ringkasan keuangan" }];
  }

  if (pathname === "/dashboard/finance/reports") {
    return [
      home,
      { label: "Keuangan", href: "/dashboard/finance" },
      { label: "Laporan keuangan" },
    ];
  }

  if (pathname === "/dashboard/finance/reconciliation") {
    return [
      home,
      { label: "Keuangan", href: "/dashboard/finance" },
      { label: "Rekonsiliasi" },
    ];
  }

  if (pathname === "/dashboard/finance/expenses") {
    return [
      home,
      { label: "Keuangan", href: "/dashboard/finance" },
      { label: "Pengeluaran event" },
    ];
  }

  if (pathname === "/dashboard/settings") {
    return [home, { label: "Settings" }];
  }

  if (pathname === "/dashboard/events/new") {
    return [home, events, { label: "Buat event" }];
  }

  const detailMatch = pathname.match(/^\/dashboard\/events\/([^/]+)(\/.*)?$/);

  if (detailMatch) {
    const [, eventId, rest = ""] = detailMatch;
    const detail: Crumb = {
      label: "Detail event",
      href: `/dashboard/events/${eventId}`,
    };

    if (rest === "/edit") {
      return [home, events, detail, { label: "Edit event" }];
    }

    if (rest === "/check-in") {
      return [home, events, detail, { label: "Check-in" }];
    }

    if (rest === "/certificate") {
      return [home, events, detail, { label: "Sertifikat & survei" }];
    }

    return [home, events, { label: "Detail event" }];
  }

  return [home, { label: "Ruang kerja" }];
}

/**
 * Path-aware breadcrumb for the dashboard header.
 *
 * Desktop shows the full trail; mobile keeps only the current page so the
 * search, bell and avatar still fit on a 390px screen.
 */
export function Breadcrumbs() {
  const pathname = usePathname();
  const crumbs = buildCrumbs(pathname);

  return (
    <nav aria-label="Breadcrumb" className="min-w-0">
      <ol className="flex min-w-0 items-center gap-1.5 text-sm">
        {crumbs.map((crumb, index) => {
          const isLast = index === crumbs.length - 1;

          return (
            <li
              key={`${crumb.label}-${index}`}
              className={cn(
                "flex min-w-0 items-center gap-1.5",
                !isLast && "hidden sm:flex",
              )}
            >
              {index > 0 ? (
                <ChevronRight
                  className="hidden size-3.5 shrink-0 text-mist sm:block"
                  aria-hidden
                />
              ) : null}

              {crumb.href && !isLast ? (
                <Link
                  href={crumb.href}
                  className="truncate text-lichen-gray transition-colors hover:text-forest-ink"
                >
                  {crumb.label}
                </Link>
              ) : (
                <span
                  aria-current={isLast ? "page" : undefined}
                  className={cn(
                    "truncate",
                    isLast
                      ? "font-medium text-forest-ink"
                      : "text-lichen-gray",
                  )}
                >
                  {crumb.label}
                </span>
              )}
            </li>
          );
        })}
      </ol>
    </nav>
  );
}

/** Static placeholder shown while the pathname streams in. */
export function BreadcrumbsSkeleton() {
  return (
    <span aria-hidden className="flex items-center gap-1.5">
      <span className="hidden h-3 w-14 animate-pulse rounded bg-parchment sm:block" />
      <span className="hidden h-3 w-8 animate-pulse rounded bg-parchment sm:block" />
      <span className="h-3 w-20 animate-pulse rounded bg-parchment" />
    </span>
  );
}
