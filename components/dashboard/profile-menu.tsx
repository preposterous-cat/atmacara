"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  Building2,
  ChevronsUpDown,
  Globe,
  Loader2,
  LogOut,
  Settings,
} from "lucide-react";

import { signOut } from "@/actions/auth";
import { switchTenantAction } from "@/actions/tenant";
import type { TenantRole } from "@/lib/generated/prisma/enums";
import { cn } from "@/lib/utils";

function getInitials(name: string, email: string): string {
  const parts = name
    .trim()
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2);

  if (parts.length > 0) {
    return parts.map((part) => part[0]?.toUpperCase() ?? "").join("");
  }

  return email[0]?.toUpperCase() ?? "?";
}

const MENU_ITEM_CLASS =
  "flex w-full items-center gap-2.5 rounded-lg px-3 py-2 text-sm text-white/75 transition-colors hover:bg-white/5 hover:text-white";

/**
 * Account menu for the tenant workspace.
 *
 * Only destinations that exist are rendered. Profile, account settings and
 * notification preferences are absent because the app has no such pages yet;
 * adding them as menu items would create dead ends.
 */
export function ProfileMenu({
  name,
  email,
  roleLabel,
  tenantName,
  tenantId,
  tenants,
  variant = "sidebar",
}: {
  name: string;
  email: string;
  roleLabel: string;
  tenantName: string;
  tenantId: string;
  tenants: Array<{ id: string; name: string; slug: string; role: TenantRole }>;
  variant?: "sidebar" | "header";
}) {
  const router = useRouter();
  const [isOpen, setIsOpen] = useState(false);
  const [isSigningOut, setIsSigningOut] = useState(false);
  const [switchingTenant, setSwitchingTenant] = useState(false);
  const containerRef = useRef<HTMLDivElement>(null);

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

  async function handleSignOut() {
    setIsSigningOut(true);

    try {
      // `signOut()` redirects; the thrown redirect error is handled by Next.js.
      await signOut();
    } finally {
      setIsSigningOut(false);
    }
  }

  async function switchTenant(id: string) {
    if (id === tenantId) return;
    setSwitchingTenant(true);
    try {
      await switchTenantAction({ tenantId: id });
      router.refresh();
    } finally {
      setSwitchingTenant(false);
    }
  }

  return (
    <div ref={containerRef} className="relative">
      <button
        type="button"
        aria-haspopup="menu"
        aria-expanded={isOpen}
        aria-label={`Menu akun ${name}`}
        onClick={() => setIsOpen((current) => !current)}
        className={cn(
          "flex items-center transition-colors",
          variant === "header"
            ? "gap-1.5 rounded-full p-0.5 hover:bg-parchment"
            : "w-full gap-3 rounded-xl p-2 text-left hover:bg-white/5",
        )}
      >
        <span
          aria-hidden
          className={cn(
            "flex shrink-0 items-center justify-center rounded-full bg-meadow font-semibold text-forest-ink",
            variant === "header" ? "size-9 text-xs" : "size-10 text-sm",
          )}
        >
          {getInitials(name, email)}
        </span>
        {variant === "sidebar" ? (
          <span className="min-w-0 flex-1">
            <span className="block truncate text-sm font-medium text-white">
              {name}
            </span>
            <span className="mt-1 inline-flex max-w-full items-center rounded-full border border-white/15 bg-white/10 px-2 py-0.5 text-[10px] font-medium tracking-[0.04em] text-white/70">
              {roleLabel}
            </span>
          </span>
        ) : null}
        <ChevronsUpDown
          className={cn(
            "size-4 shrink-0 transition-transform",
            variant === "header"
              ? "hidden text-mist sm:block"
              : "text-white/40",
            isOpen && "rotate-180",
          )}
          aria-hidden
        />
      </button>

      {isOpen ? (
        <div
          role="menu"
          aria-label="Menu akun"
          className={cn(
            "absolute z-50 overflow-hidden rounded-xl border border-white/10 bg-slate-950 shadow-xl",
            variant === "header"
              ? "top-full right-0 mt-2 w-64"
              : "right-0 bottom-full left-0 mb-2",
          )}
        >
          <div className="border-b border-white/10 px-3 py-3">
            <p className="truncate text-sm font-medium text-white">{name}</p>
            <p className="truncate text-xs text-white/50">{email}</p>
            <p className="mt-1 flex items-center gap-1.5 text-xs text-white/40">
              <Building2 className="size-3.5 shrink-0" aria-hidden />
              <span className="truncate">{tenantName}</span>
              <span aria-hidden>·</span>
              <span className="shrink-0">{roleLabel}</span>
            </p>
            {tenants.length > 1 ? (
              <div className="mt-3 space-y-1 border-t border-white/10 pt-2">
                <p className="px-1 text-[10px] font-medium tracking-wide text-white/35 uppercase">Workspace</p>
                {tenants.map((tenant) => (
                  <button
                    key={tenant.id}
                    type="button"
                    disabled={switchingTenant}
                    onClick={() => void switchTenant(tenant.id)}
                    className={cn(MENU_ITEM_CLASS, tenant.id === tenantId && "bg-white/10 text-white")}
                  >
                    <Building2 className="size-4 shrink-0 text-white/50" aria-hidden />
                    <span className="min-w-0 flex-1 truncate text-left">{tenant.name}</span>
                    <span className="text-[10px] text-white/45">{tenant.role}</span>
                  </button>
                ))}
              </div>
            ) : null}
          </div>

          <div className="p-1">
            <Link
              role="menuitem"
              href="/"
              onClick={() => setIsOpen(false)}
              className={MENU_ITEM_CLASS}
            >
              <Globe className="size-4 shrink-0 text-white/50" aria-hidden />
              Lihat situs publik
            </Link>
            <Link
              role="menuitem"
              href="/dashboard/settings"
              onClick={() => setIsOpen(false)}
              className={MENU_ITEM_CLASS}
            >
              <Settings className="size-4 shrink-0 text-white/50" aria-hidden />
              Settings
            </Link>
            <button
              role="menuitem"
              type="button"
              onClick={() => void handleSignOut()}
              disabled={isSigningOut}
              className={cn(
                MENU_ITEM_CLASS,
                "text-red-400 hover:bg-red-500/10 hover:text-red-300",
              )}
            >
              {isSigningOut ? (
                <Loader2 className="size-4 shrink-0 animate-spin" aria-hidden />
              ) : (
                <LogOut className="size-4 shrink-0" aria-hidden />
              )}
              {isSigningOut ? "Keluar..." : "Keluar"}
            </button>
          </div>
        </div>
      ) : null}
    </div>
  );
}

/** Static placeholder shown while the account data streams in. */
export function ProfileMenuSkeleton({
  variant = "sidebar",
}: {
  variant?: "sidebar" | "header";
}) {
  if (variant === "header") {
    return (
      <span
        aria-hidden
        className="block size-10 animate-pulse rounded-full bg-parchment"
      />
    );
  }

  return (
    <div aria-hidden className="flex items-center gap-3 p-2">
      <span className="size-10 shrink-0 animate-pulse rounded-full bg-white/10" />
      <span className="min-w-0 flex-1 space-y-2">
        <span className="block h-3 w-24 animate-pulse rounded bg-white/10" />
        <span className="block h-3 w-12 animate-pulse rounded bg-white/10" />
      </span>
    </div>
  );
}
