import Link from "next/link";
import { Suspense, type ReactNode } from "react";
import { CalendarDays, LayoutDashboard, Plus, Ticket } from "lucide-react";

import { buttonVariants } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import { TenantBadge } from "./tenant-badge";

const NAV_ITEMS = [
  { href: "/dashboard", label: "Dashboard", icon: LayoutDashboard },
  { href: "/dashboard/events/new", label: "Buat Event", icon: Plus },
  { href: "/my-tickets", label: "Tiket Saya", icon: Ticket },
] as const;

export default function DashboardLayout({
  children,
}: {
  children: ReactNode;
}) {
  return (
    <div className="min-h-screen bg-muted/30 lg:grid lg:grid-cols-[16rem_1fr]">
      <aside className="hidden border-r bg-background lg:flex lg:flex-col">
        <div className="flex h-16 items-center gap-2 border-b px-6">
          <CalendarDays className="size-5 text-primary" />
          <Link href="/dashboard" className="font-heading text-base font-semibold">
            Eventra
          </Link>
        </div>

        <nav className="flex flex-1 flex-col gap-1 p-3">
          {NAV_ITEMS.map((item) => (
            <Link
              key={item.href}
              href={item.href}
              className={cn(
                buttonVariants({ variant: "ghost" }),
                "justify-start gap-2",
              )}
            >
              <item.icon className="size-4" />
              {item.label}
            </Link>
          ))}
        </nav>

        <div className="border-t p-3">
          <Link
            href="/"
            className={cn(
              buttonVariants({ variant: "ghost", size: "sm" }),
              "w-full justify-start text-muted-foreground",
            )}
          >
            Lihat situs publik
          </Link>
        </div>
      </aside>

      <div className="flex min-h-screen flex-col">
        <header className="flex h-16 items-center justify-between gap-4 border-b bg-background px-4 md:px-6">
          <div className="flex items-center gap-4 lg:hidden">
            <Link
              href="/dashboard"
              className="flex items-center gap-2 font-heading text-sm font-semibold"
            >
              <CalendarDays className="size-4 text-primary" />
              Eventra
            </Link>
            <nav className="flex items-center gap-1">
              {NAV_ITEMS.map((item) => (
                <Link
                  key={item.href}
                  href={item.href}
                  className={cn(
                    buttonVariants({ variant: "ghost", size: "sm" }),
                    "text-muted-foreground",
                  )}
                >
                  {item.label}
                </Link>
              ))}
            </nav>
          </div>

          <div className="hidden text-sm font-medium text-muted-foreground lg:block">
            Organizer Dashboard
          </div>

          <Suspense
            fallback={
              <div className="h-9 w-40 animate-pulse rounded-lg bg-muted" />
            }
          >
            <TenantBadge />
          </Suspense>
        </header>

        <main className="flex-1 p-4 md:p-6 lg:p-8">{children}</main>
      </div>
    </div>
  );
}
