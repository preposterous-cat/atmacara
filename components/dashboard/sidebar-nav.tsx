"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  Activity,
  Home,
  CalendarPlus,
  CalendarRange,
  ClipboardList,
  Users,
  WalletCards,
  ChevronDown,
  Ticket,
  type LucideIcon,
} from "lucide-react";

import { loadSidebarBadgesAction } from "@/actions/nav-badges";
import {
  NavCountBadge,
  NavDotBadge,
  NavWarningBadge,
} from "@/components/dashboard/nav-badges";
import { useDrawerClose } from "@/components/dashboard/sidebar-drawer";
import type { SidebarBadges } from "@/lib/dashboard-badges";
import type { TenantRole } from "@/lib/generated/prisma/enums";
import { cn } from "@/lib/utils";

interface NavLink {
  kind: "link";
  href: string;
  label: string;
  icon: LucideIcon;
  isActive: (pathname: string) => boolean;
  /** Blue dot when this counter is above zero. */
  dot?: keyof SidebarBadges;
}

interface NavLeaf {
  href: string;
  label: string;
  isActive: (pathname: string) => boolean;
  /** Orange warning icon when this counter is above zero. */
  warning?: keyof SidebarBadges;
}

interface NavGroup {
  kind: "group";
  id: string;
  label: string;
  icon: LucideIcon;
  children: readonly NavLeaf[];
  /** Red count badge on the group header. */
  count?: keyof SidebarBadges;
}

type NavEntry = NavLink | NavGroup;

interface NavSection {
  label: string;
  items: readonly NavEntry[];
}

const NAV_SECTIONS: readonly NavSection[] = [
  {
    label: "Ruang kerja",
    items: [
      {
        kind: "link",
        href: "/dashboard",
        label: "Beranda",
        icon: Home,
        isActive: (pathname) => pathname === "/dashboard",
      },
      {
        kind: "link",
        href: "/dashboard/events",
        label: "Semua event",
        icon: CalendarRange,
        dot: "draftEvents",
        isActive: (pathname) =>
          pathname === "/dashboard/events" ||
          (pathname.startsWith("/dashboard/events/") &&
            pathname !== "/dashboard/events/new"),
      },
      {
        kind: "link",
        href: "/dashboard/events/new",
        label: "Buat event",
        icon: CalendarPlus,
        isActive: (pathname) => pathname === "/dashboard/events/new",
      },
      {
        kind: "link",
        href: "/dashboard/activity",
        label: "Aktivitas",
        icon: Activity,
        isActive: (pathname) => pathname.startsWith("/dashboard/activity"),
      },
    ],
  },
  {
    label: "Administrasi",
    items: [
      {
        kind: "link",
        href: "/dashboard/team",
        label: "Team & Access",
        icon: Users,
        isActive: (pathname) => pathname.startsWith("/dashboard/team"),
      },
      {
        kind: "link",
        href: "/dashboard/audit-log",
        label: "Audit Log",
        icon: ClipboardList,
        isActive: (pathname) => pathname.startsWith("/dashboard/audit-log"),
      },
    ],
  },
  {
    label: "Keuangan",
    items: [
      {
        kind: "link",
        href: "/dashboard/finance",
        label: "Ringkasan keuangan",
        icon: WalletCards,
        isActive: (pathname) => pathname === "/dashboard/finance",
      },
      {
        kind: "link",
        href: "/dashboard/finance/reports",
        label: "Laporan keuangan",
        icon: ClipboardList,
        isActive: (pathname) => pathname.startsWith("/dashboard/finance/reports"),
      },
      {
        kind: "link",
        href: "/dashboard/finance/reconciliation",
        label: "Rekonsiliasi",
        icon: Activity,
        isActive: (pathname) => pathname.startsWith("/dashboard/finance/reconciliation"),
      },
      {
        kind: "link",
        href: "/dashboard/finance/expenses",
        label: "Pengeluaran event",
        icon: WalletCards,
        isActive: (pathname) => pathname.startsWith("/dashboard/finance/expenses"),
      },
    ],
  },
  {
    label: "Akses pribadi",
    items: [
      {
        kind: "link",
        href: "/my-tickets",
        label: "Tiket Saya",
        icon: Ticket,
        dot: "pendingPayments",
        isActive: (pathname) => pathname.startsWith("/my-tickets"),
      },
    ],
  },
];

/** Group that owns the active page, so it starts expanded. */
function getActiveGroupId(pathname: string): string | null {
  for (const section of NAV_SECTIONS) {
    for (const entry of section.items) {
      if (
        entry.kind === "group" &&
        entry.children.some((child) => child.isActive(pathname))
      ) {
        return entry.id;
      }
    }
  }

  return null;
}

function countLabel(key: keyof SidebarBadges, value: number): string {
  switch (key) {
    case "pendingApprovals":
      return `${value} pendaftaran menunggu persetujuan`;
    case "draftEvents":
      return `${value} event masih draft`;
    case "pendingPayments":
      return `${value} tiket menunggu pembayaran`;
  }
}

/**
 * Sidebar navigation for the tenant workspace.
 *
 * Reads the current pathname to highlight the active page and to open the
 * nested group that contains it. The layout wraps this component in
 * `<Suspense>`: Cache Components cannot prerender `usePathname()` without a
 * boundary, so the static shell streams the navigation in after hydration.
 *
 * Badge counts start from the server render and then refresh through a small
 * Server Action. A poll plus a refresh on focus keeps them current without a
 * page reload, and `key`-driven marks replay the pop animation on change.
 */
export function SidebarNav({
  initialBadges,
  role,
}: {
  initialBadges: SidebarBadges;
  role: TenantRole;
}) {
  const pathname = usePathname();
  const closeDrawer = useDrawerClose();
  const [openGroupId, setOpenGroupId] = useState<string | null>(() =>
    getActiveGroupId(pathname),
  );
  const [badges, setBadges] = useState<SidebarBadges>(initialBadges);

  // Counts start from the server render, then every navigation refreshes them
  // and an interval keeps them current while the tab stays open.
  useEffect(() => {
    let cancelled = false;
    let inFlight = false;

    async function refresh() {
      if (cancelled || inFlight) return;
      if (document.visibilityState === "hidden") return;

      inFlight = true;

      try {
        const result = await loadSidebarBadgesAction();

        if (!cancelled && result.success) {
          setBadges(result.data);
        }
      } catch {
        // Keep the last known values; the next poll retries.
      } finally {
        inFlight = false;
      }
    }

    void refresh();

    const interval = window.setInterval(() => void refresh(), 20_000);
    const handleFocus = () => void refresh();
    const handleVisibility = () => {
      if (document.visibilityState === "visible") void refresh();
    };

    window.addEventListener("focus", handleFocus);
    document.addEventListener("visibilitychange", handleVisibility);

    return () => {
      cancelled = true;
      window.clearInterval(interval);
      window.removeEventListener("focus", handleFocus);
      document.removeEventListener("visibilitychange", handleVisibility);
    };
  }, [pathname]);

  return (
    <nav className="flex-1 space-y-6 overflow-y-auto px-3 py-5">
      {NAV_SECTIONS.map((section) => (
        <div key={section.label}>
          <p className="px-3 pb-2 text-[10px] font-medium tracking-[0.14em] text-white/40 uppercase">
            {section.label}
          </p>
          <ul className="space-y-1">
            {section.items.map((entry) => {
              if (
                entry.kind === "link" &&
                entry.href === "/dashboard/audit-log" &&
                role !== "OWNER" &&
                role !== "ADMIN"
              ) {
                return null;
              }

              if (
                entry.kind === "link" &&
                entry.href === "/dashboard/events/new" &&
                (role === "STAFF" || role === "FINANCE")
              ) {
                return null;
              }

              if (
                entry.kind === "link" &&
                entry.href.startsWith("/dashboard/finance") &&
                role !== "OWNER" &&
                role !== "ADMIN" &&
                role !== "FINANCE"
              ) {
                return null;
              }

              if (entry.kind === "link") {
                const active = entry.isActive(pathname);

                return (
                  <li key={entry.href}>
                    <Link
                      href={entry.href}
                      onClick={closeDrawer}
                      aria-current={active ? "page" : undefined}
                      className={cn(
                        "relative flex h-10 items-center gap-3 rounded-lg px-3 text-sm transition-colors",
                        active
                          ? "bg-white/10 font-medium text-white"
                          : "text-white/65 hover:bg-white/5 hover:text-white",
                      )}
                    >
                      {active ? (
                        <span
                          aria-hidden
                          className="absolute inset-y-2 left-0 w-[3px] rounded-r-full bg-meadow"
                        />
                      ) : null}
                      <entry.icon
                        className={cn(
                          "size-4 shrink-0",
                          active ? "text-meadow" : "text-white/50",
                        )}
                      />
                      <span className="flex-1">{entry.label}</span>
                      {entry.dot ? (
                        <NavDotBadge
                          show={badges[entry.dot] > 0}
                          label={countLabel(entry.dot, badges[entry.dot])}
                        />
                      ) : null}
                    </Link>
                  </li>
                );
              }

              const expanded = openGroupId === entry.id;
              const containsActive = entry.children.some((child) =>
                child.isActive(pathname),
              );

              return (
                <li key={entry.id}>
                  <button
                    type="button"
                    aria-expanded={expanded}
                    aria-controls={`nav-group-${entry.id}`}
                    onClick={() => setOpenGroupId(expanded ? null : entry.id)}
                    className={cn(
                      "flex h-10 w-full items-center gap-3 rounded-lg px-3 text-sm transition-colors",
                      containsActive
                        ? "font-medium text-white"
                        : "text-white/65 hover:bg-white/5 hover:text-white",
                      expanded && "bg-white/5",
                    )}
                  >
                    <entry.icon
                      className={cn(
                        "size-4 shrink-0",
                        containsActive ? "text-meadow" : "text-white/50",
                      )}
                    />
                    <span className="flex-1 text-left">{entry.label}</span>
                    {entry.count ? (
                      <NavCountBadge
                        value={badges[entry.count]}
                        label={countLabel(entry.count, badges[entry.count])}
                      />
                    ) : null}
                    <ChevronDown
                      aria-hidden
                      className={cn(
                        "size-4 shrink-0 text-white/40 transition-transform duration-200",
                        expanded && "rotate-180 text-white/70",
                      )}
                    />
                  </button>

                  {expanded ? (
                    <ul id={`nav-group-${entry.id}`} className="mt-1 ml-5">
                      {entry.children.map((child) => {
                        if (child.href === "/dashboard/events/new" && (role === "STAFF" || role === "FINANCE")) {
                          return null;
                        }

                        const active = child.isActive(pathname);

                        return (
                          <li key={child.href}>
                            <Link
                              href={child.href}
                              onClick={closeDrawer}
                              aria-current={active ? "page" : undefined}
                              className={cn(
                                "flex h-9 items-center gap-2 rounded-r-lg border-l-2 pr-3 pl-4 text-sm transition-colors",
                                active
                                  ? "border-meadow bg-white/5 font-medium text-white"
                                  : "border-white/10 text-white/60 hover:border-white/25 hover:bg-white/5 hover:text-white",
                              )}
                            >
                              <span className="flex-1">{child.label}</span>
                              {child.warning ? (
                                <NavWarningBadge
                                  value={badges[child.warning]}
                                  label={countLabel(
                                    child.warning,
                                    badges[child.warning],
                                  )}
                                />
                              ) : null}
                            </Link>
                          </li>
                        );
                      })}
                    </ul>
                  ) : null}
                </li>
              );
            })}
          </ul>
        </div>
      ))}
    </nav>
  );
}

/** Static placeholder shown while the navigation streams in. */
export function SidebarNavSkeleton() {
  return (
    <div
      aria-hidden
      className="flex-1 space-y-6 overflow-hidden px-3 py-5"
    >
      {[0, 1].map((section) => (
        <div key={section} className="space-y-2">
          <div className="mx-3 h-2.5 w-20 animate-pulse rounded bg-white/10" />
          <div className="h-10 animate-pulse rounded-lg bg-white/5" />
          {section === 0 ? (
            <div className="ml-5 h-9 animate-pulse rounded-r-lg bg-white/5" />
          ) : null}
        </div>
      ))}
    </div>
  );
}
