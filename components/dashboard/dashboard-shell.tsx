"use client";

import {
  Suspense,
  useCallback,
  useEffect,
  useState,
  type ReactNode,
} from "react";
import Link from "next/link";
import { Menu, X } from "lucide-react";

import {
  Breadcrumbs,
  BreadcrumbsSkeleton,
} from "@/components/dashboard/breadcrumbs";
import { GlobalSearch } from "@/components/dashboard/global-search";
import { DrawerCloseProvider } from "@/components/dashboard/sidebar-drawer";
import { PetalMark } from "@/components/site/brand-mark";
import { cn } from "@/lib/utils";

/**
 * Tenant workspace chrome: a fixed 250px sidebar on desktop and an off-canvas
 * drawer on mobile.
 *
 * The server layout passes the session-dependent pieces (`roleNav`,
 * `navigation`, profile menu) as slots so this client component only owns the
 * drawer state. The navigation is streamed under `<Suspense>` because it reads
 * `usePathname()` and the badge counters, which Cache Components cannot
 * prerender without a boundary.
 */
export function DashboardShell({
  roleNav,
  navigation,
  profile,
  headerNotifications,
  headerProfile,
  children,
}: {
  roleNav: ReactNode;
  navigation: ReactNode;
  profile: ReactNode;
  headerNotifications: ReactNode;
  headerProfile: ReactNode;
  children: ReactNode;
}) {
  const [isOpen, setIsOpen] = useState(false);

  useEffect(() => {
    if (!isOpen) return;

    const previousOverflow = document.body.style.overflow;

    function handleKeyDown(event: KeyboardEvent) {
      if (event.key === "Escape") setIsOpen(false);
    }

    document.body.style.overflow = "hidden";
    window.addEventListener("keydown", handleKeyDown);

    return () => {
      document.body.style.overflow = previousOverflow;
      window.removeEventListener("keydown", handleKeyDown);
    };
  }, [isOpen]);

  const closeDrawer = useCallback(() => setIsOpen(false), []);

  return (
    <div className="min-h-screen bg-parchment">
      <button
        type="button"
        aria-label="Tutup navigasi"
        tabIndex={isOpen ? 0 : -1}
        onClick={closeDrawer}
        className={cn(
          "fixed inset-0 z-40 bg-forest-ink/40 backdrop-blur-sm transition-opacity lg:hidden",
          isOpen ? "opacity-100" : "pointer-events-none opacity-0",
        )}
      />

      <aside
        id="dashboard-sidebar"
        aria-label="Navigasi ruang kerja"
        className={cn(
          "fixed inset-y-0 left-0 z-50 flex w-[250px] flex-col bg-slate-900 text-white transition-transform duration-300 ease-out",
          isOpen
            ? "visible translate-x-0"
            : "invisible -translate-x-full lg:visible lg:translate-x-0",
        )}
      >
        <div className="flex h-16 shrink-0 items-center gap-2.5 border-b border-white/10 px-5">
          <span className="flex size-8 items-center justify-center rounded-lg bg-white/10">
            <PetalMark className="size-6" />
          </span>
          <div className="min-w-0">
            <Link
              href="/dashboard"
              onClick={closeDrawer}
              className="block font-heading text-[15px] leading-tight font-medium text-white"
            >
              Atmacara
            </Link>
            <p className="truncate text-[11px] leading-tight text-white/50">
              Ruang kerja panitia
            </p>
          </div>
          <button
            type="button"
            aria-label="Tutup navigasi"
            onClick={closeDrawer}
            className="ml-auto inline-flex size-8 items-center justify-center rounded-full text-white/70 transition-colors hover:bg-white/10 hover:text-white lg:hidden"
          >
            <X className="size-4" />
          </button>
        </div>

        <DrawerCloseProvider value={closeDrawer}>
          {navigation}
        </DrawerCloseProvider>

        <div className="shrink-0 border-t border-white/10 p-2">
          {profile}
        </div>
      </aside>

      <div className="flex min-h-screen flex-col lg:pl-[250px]">
        <header className="sticky top-0 z-30 h-16 border-b border-line bg-paper-white">
          <div className="flex h-full items-center gap-3 px-4 md:px-6">
            <div className="flex min-w-0 flex-1 items-center gap-2">
              <button
                type="button"
                aria-label="Buka navigasi"
                aria-expanded={isOpen}
                aria-controls="dashboard-sidebar"
                onClick={() => setIsOpen(true)}
                className="-ml-1 inline-flex size-9 shrink-0 items-center justify-center rounded-full text-forest-ink transition-colors hover:bg-parchment lg:hidden"
              >
                <Menu className="size-5" />
              </button>

              <Suspense fallback={<BreadcrumbsSkeleton />}>
                <Breadcrumbs />
              </Suspense>
            </div>

            <div className="flex shrink-0 items-center gap-1.5">
              {roleNav}
              <GlobalSearch />
              {headerNotifications}
              {headerProfile}
            </div>
          </div>
        </header>

        <main className="flex-1 p-4 md:p-6 lg:p-8">{children}</main>
      </div>
    </div>
  );
}
