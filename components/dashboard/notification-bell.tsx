"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  Bell,
  BellOff,
  CircleAlert,
  CreditCard,
  TriangleAlert,
  type LucideIcon,
} from "lucide-react";

import { loadSidebarBadgesAction } from "@/actions/nav-badges";
import type { SidebarBadges } from "@/lib/dashboard-badges";
import {
  getDashboardNotifications,
  getNotificationTotal,
  type DashboardNotification,
  type NotificationTone,
} from "@/lib/dashboard-notifications";
import { cn } from "@/lib/utils";

const TONE_STYLES: Record<
  NotificationTone,
  { icon: LucideIcon; box: string; count: string }
> = {
  danger: {
    icon: CircleAlert,
    box: "bg-danger-soft text-danger",
    count: "bg-danger-soft text-danger",
  },
  warning: {
    icon: TriangleAlert,
    box: "bg-buttercream text-saffron",
    count: "bg-buttercream text-saffron",
  },
  info: {
    icon: CreditCard,
    box: "bg-mint-surface text-deep-forest",
    count: "bg-mint-surface text-deep-forest",
  },
};

/**
 * Header notification bell.
 *
 * There is no notifications table yet, so the bell reports live outstanding
 * work from the same counters as the sidebar. The count refreshes in place
 * every 30 seconds, on window focus, and after navigation. It stays visible
 * until the underlying items are resolved, which is more useful than a fake
 * read/unread flag.
 */
export function NotificationBell({
  initialBadges,
}: {
  initialBadges: SidebarBadges;
}) {
  const pathname = usePathname();
  const [badges, setBadges] = useState<SidebarBadges>(initialBadges);
  const [isOpen, setIsOpen] = useState(false);
  const containerRef = useRef<HTMLDivElement>(null);

  const items = getDashboardNotifications(badges);
  const total = getNotificationTotal(items);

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

    const interval = window.setInterval(() => void refresh(), 30_000);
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

  useEffect(() => {
    if (!isOpen) return;

    function handlePointerDown(event: PointerEvent) {
      if (!containerRef.current?.contains(event.target as Node)) {
        setIsOpen(false);
      }
    }

    function handleKeyDown(event: KeyboardEvent) {
      if (event.key === "Escape") setIsOpen(false);
    }

    document.addEventListener("pointerdown", handlePointerDown);
    document.addEventListener("keydown", handleKeyDown);

    return () => {
      document.removeEventListener("pointerdown", handlePointerDown);
      document.removeEventListener("keydown", handleKeyDown);
    };
  }, [isOpen]);

  return (
    <div ref={containerRef} className="relative">
      <span aria-live="polite" className="sr-only">
        {total > 0
          ? `${total} notifikasi perlu perhatian`
          : "Tidak ada notifikasi"}
      </span>

      <button
        type="button"
        aria-haspopup="dialog"
        aria-expanded={isOpen}
        aria-label={
          total > 0 ? `${total} notifikasi perlu perhatian` : "Notifikasi"
        }
        onClick={() => setIsOpen((current) => !current)}
        className={cn(
          "relative inline-flex size-9 items-center justify-center rounded-full text-lichen-gray transition-colors hover:bg-parchment hover:text-forest-ink",
          isOpen && "bg-parchment text-forest-ink",
        )}
      >
        <Bell className="size-5" aria-hidden />
        {total > 0 ? (
          <span
            aria-hidden
            className="absolute -top-0.5 -right-0.5 inline-flex h-4 min-w-4 items-center justify-center rounded-full bg-red-500 px-1 text-[9px] leading-none font-semibold text-white tabular-nums ring-2 ring-paper-white"
          >
            {total > 99 ? "99+" : total}
          </span>
        ) : null}
      </button>

      {isOpen ? (
        <div
          role="dialog"
          aria-label="Notifikasi"
          className="fixed inset-x-4 top-[4.5rem] z-50 overflow-hidden rounded-xl border border-line bg-paper-white shadow-xl sm:absolute sm:inset-x-auto sm:top-full sm:right-0 sm:mt-2 sm:w-80"
        >
          <div className="flex items-start justify-between gap-3 border-b border-line px-4 py-3">
            <div>
              <p className="text-sm font-medium text-forest-ink">Notifikasi</p>
              <p className="text-xs text-lichen-gray">
                {total > 0
                  ? `${total} hal perlu perhatian`
                  : "Tidak ada hal baru"}
              </p>
            </div>
            {total > 0 ? (
              <span className="rounded-full bg-red-500 px-2 py-0.5 text-[10px] font-semibold text-white tabular-nums">
                {total > 99 ? "99+" : total}
              </span>
            ) : null}
          </div>

          {items.length === 0 ? (
            <div className="flex flex-col items-center gap-2 px-4 py-10 text-center">
              <span className="flex size-10 items-center justify-center rounded-full bg-parchment text-mist">
                <BellOff className="size-5" aria-hidden />
              </span>
              <p className="text-sm font-medium text-forest-ink">
                Belum ada notifikasi
              </p>
              <p className="text-xs text-lichen-gray">
                Semua pekerjaan di ruang kerja sudah beres.
              </p>
            </div>
          ) : (
            <ul className="max-h-80 overflow-y-auto p-1.5">
              {items.map((item) => (
                <li key={item.id}>
                  <NotificationRow
                    item={item}
                    onNavigate={() => setIsOpen(false)}
                  />
                </li>
              ))}
            </ul>
          )}

          <div className="border-t border-line bg-parchment/50 px-4 py-2">
            <Link
              href="/dashboard"
              onClick={() => setIsOpen(false)}
              className="text-xs font-medium text-forest-ink hover:underline"
            >
              Buka daftar event
            </Link>
          </div>
        </div>
      ) : null}
    </div>
  );
}

function NotificationRow({
  item,
  onNavigate,
}: {
  item: DashboardNotification;
  onNavigate: () => void;
}) {
  const tone = TONE_STYLES[item.tone];
  const Icon = tone.icon;

  return (
    <Link
      href={item.href}
      onClick={onNavigate}
      className="flex items-start gap-3 rounded-lg px-2.5 py-2.5 transition-colors hover:bg-parchment"
    >
      <span
        aria-hidden
        className={cn(
          "flex size-8 shrink-0 items-center justify-center rounded-lg",
          tone.box,
        )}
      >
        <Icon className="size-4" />
      </span>
      <span className="min-w-0 flex-1">
        <span className="block text-sm font-medium text-forest-ink">
          {item.title}
        </span>
        <span className="mt-0.5 block text-xs text-lichen-gray">
          {item.description}
        </span>
      </span>
      <span
        className={cn(
          "mt-0.5 inline-flex h-5 min-w-5 shrink-0 items-center justify-center rounded-full px-1.5 text-[10px] font-semibold tabular-nums",
          tone.count,
        )}
      >
        {item.count}
      </span>
    </Link>
  );
}

/** Static placeholder shown while the counters stream in. */
export function NotificationBellSkeleton() {
  return (
    <span
      aria-hidden
      className="inline-block size-9 animate-pulse rounded-full bg-parchment"
    />
  );
}
