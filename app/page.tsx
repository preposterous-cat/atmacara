import Link from "next/link";
import { ArrowRight, CalendarDays, Ticket, Users } from "lucide-react";

import { buttonVariants } from "@/components/ui/button";
import { cn } from "@/lib/utils";

const FEATURES = [
  {
    icon: CalendarDays,
    title: "Kelola event",
    description:
      "Buat webinar, conference, atau acara offline dengan kuota dan jadwal pendaftaran.",
  },
  {
    icon: Users,
    title: "Kendali kuota",
    description:
      "Klaim kursi atomik memastikan tidak ada overselling meski ratusan orang mendaftar bersamaan.",
  },
  {
    icon: Ticket,
    title: "Tiket & QR",
    description:
      "Setiap peserta mendapat kode tiket unik dan token QR aman untuk check-in.",
  },
] as const;

export default function Home() {
  return (
    <div className="flex flex-1 flex-col">
      <header className="border-b bg-background">
        <div className="mx-auto flex h-16 w-full max-w-6xl items-center justify-between px-4">
          <span className="flex items-center gap-2 font-heading text-base font-semibold">
            <CalendarDays className="size-5 text-primary" />
            Eventra
          </span>
          <nav className="flex items-center gap-2">
            <Link
              href="/my-tickets"
              className={cn(
                buttonVariants({ variant: "ghost" }),
                "gap-2",
              )}
            >
              <Ticket className="size-4" />
              Tiket Saya
            </Link>
            <Link
              href="/dashboard"
              className={buttonVariants({ variant: "outline" })}
            >
              Masuk Dashboard
            </Link>
          </nav>        </div>
      </header>

      <main className="flex flex-1 flex-col bg-muted/30">
        <section className="mx-auto w-full max-w-6xl px-4 py-20 md:py-28">
          <div className="max-w-3xl space-y-6">
            <p className="text-sm font-medium text-primary">
              Platform manajemen event
            </p>
            <h1 className="font-heading text-4xl font-semibold tracking-tight text-balance md:text-6xl">
              Kelola webinar dan event tanpa takut kuota bocor.
            </h1>
            <p className="max-w-2xl text-lg text-muted-foreground">
              Eventra membantu organizer membuat event, membuka pendaftaran
              publik, dan memastikan setiap kursi terisi tepat sesuai kapasitas.
            </p>
            <div className="flex flex-wrap items-center gap-3">
              <Link
                href="/dashboard"
                className={cn(buttonVariants({ size: "lg" }), "gap-2")}
              >
                Buka Dashboard
                <ArrowRight className="size-4" />
              </Link>
              <Link
                href="/dashboard/events/new"
                className={buttonVariants({ variant: "outline", size: "lg" })}
              >
                Buat Event
              </Link>
            </div>
          </div>

          <div className="mt-16 grid gap-4 md:grid-cols-3">
            {FEATURES.map((feature) => (
              <div
                key={feature.title}
                className="rounded-xl bg-background p-6 ring-1 ring-foreground/10"
              >
                <feature.icon className="size-5 text-primary" />
                <h2 className="mt-4 font-heading text-base font-semibold">
                  {feature.title}
                </h2>
                <p className="mt-1 text-sm text-muted-foreground">
                  {feature.description}
                </p>
              </div>
            ))}
          </div>
        </section>
      </main>

      <footer className="border-t bg-background py-6">
        <p className="text-center text-xs text-muted-foreground">
          Eventra — manajemen event untuk organizer modern.
        </p>
      </footer>
    </div>
  );
}
