import { ShieldCheck, LayoutDashboard, Ticket } from "lucide-react";
import Link from "next/link";
import { connection } from "next/server";

import { getViewer } from "@/lib/auth/access";
import { buttonVariants } from "@/components/ui/button";
import { cn } from "@/lib/utils";

export type ViewerArea = "admin" | "dashboard" | "tickets";

const AREA_META = {
  admin: {
    href: "/admin",
    label: "Panel Super Admin",
    icon: ShieldCheck,
  },
  dashboard: {
    href: "/dashboard",
    label: "Dashboard panitia",
    icon: LayoutDashboard,
  },
  tickets: {
    href: "/my-tickets",
    label: "Tiket Saya",
    icon: Ticket,
  },
} as const;

/**
 * Role-aware cross-navigation between the three authorized surfaces:
 * platform console, tenant dashboard, and attendee tickets.
 *
 * Only destinations the viewer can actually open are rendered, so no surface
 * ever strands the user (for example, a SUPER_ADMIN without a membership never
 * sees a "Dashboard panitia" link).
 *
 * Async server component: wrap in <Suspense> because it reads the session.
 */
export async function RoleNav({
  current,
  layout = "inline",
  only,
}: {
  current: ViewerArea;
  layout?: "inline" | "stack";
  only?: readonly ViewerArea[];
}) {
  await connection();

  const viewer = await getViewer();

  if (!viewer) return null;

  const allowed: ViewerArea[] = [];
  if (viewer.isSuperAdmin) allowed.push("admin");
  if (viewer.tenant) allowed.push("dashboard");
  allowed.push("tickets");

  const destinations = allowed.filter(
    (area) => area !== current && (!only || only.includes(area)),
  );

  if (destinations.length === 0) return null;

  return (
    <nav
      aria-label="Navigasi peran"
      className={cn(
        layout === "inline"
          ? "flex items-center gap-1.5"
          : "flex flex-col gap-1",
      )}
    >
      {destinations.map((area) => {
        const meta = AREA_META[area];

        return (
          <Link
            key={area}
            href={meta.href}
            className={cn(
              buttonVariants({
                variant: area === "admin" ? "outline" : "ghost",
                size: layout === "inline" ? "sm" : "default",
              }),
              layout === "inline"
                ? "gap-2"
                : "w-full justify-start gap-2 text-slate",
              area === "admin" &&
                layout === "inline" &&
                "border-forest-ink/20 text-forest-ink",
            )}
          >
            <meta.icon className="size-4" />
            <span className={layout === "inline" ? "hidden sm:inline" : ""}>
              {meta.label}
            </span>
          </Link>
        );
      })}
    </nav>
  );
}
