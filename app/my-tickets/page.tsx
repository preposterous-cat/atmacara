import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { connection } from "next/server";
import { redirect } from "next/navigation";
import {
  CalendarDays,
  CalendarRange,
  LayoutDashboard,
  Ticket,
} from "lucide-react";

import { TicketCard } from "@/components/attendee/ticket-card";
import { Badge } from "@/components/ui/badge";
import { buttonVariants } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { getCurrentUser } from "@/lib/auth/session";
import { formatNumber } from "@/lib/format";
import { getMyRegistrations, type MyTicket } from "@/services/attendee";

export const metadata: Metadata = {
  title: "Tiket Saya",
};

export default function MyTicketsPage() {
  return (
    <div className="flex min-h-screen flex-col bg-muted/30">
      <header className="border-b bg-background">
        <div className="mx-auto flex h-16 w-full max-w-5xl items-center justify-between gap-4 px-4">
          <Link
            href="/"
            className="flex items-center gap-2 font-heading text-base font-semibold"
          >
            <CalendarDays className="size-5 text-primary" />
            Eventra
          </Link>
          <nav className="flex items-center gap-1.5">
            <Link
              href="/my-tickets"
              className={buttonVariants({ variant: "ghost" })}
              aria-current="page"
            >
              <Ticket className="size-4" />
              <span className="hidden sm:inline">Tiket Saya</span>
            </Link>
            <Link
              href="/dashboard"
              className={buttonVariants({ variant: "outline" })}
            >
              <LayoutDashboard className="size-4" />
              <span className="hidden sm:inline">Dashboard</span>
            </Link>
          </nav>
        </div>
      </header>

      <main className="mx-auto w-full max-w-5xl flex-1 space-y-6 px-4 py-8 md:py-12">
        <div className="space-y-1">
          <h1 className="font-heading text-2xl font-semibold tracking-tight md:text-3xl">
            Tiket Saya
          </h1>
          <p className="text-sm text-muted-foreground">
            Semua tiket, QR check-in, dan riwayat pendaftaran Anda dalam satu
            tempat.
          </p>
        </div>

        <Suspense fallback={<MyTicketsSkeleton />}>
          <MyTicketsSection />
        </Suspense>
      </main>

      <footer className="border-t bg-background py-4">
        <p className="text-center text-xs text-muted-foreground">
          Dikelola dengan Eventra
        </p>
      </footer>
    </div>
  );
}

async function MyTicketsSection() {
  // Tickets depend on the session and on "now" (upcoming vs. past split), so
  // this section must never be prerendered.
  await connection();

  const user = await getCurrentUser();

  if (!user) {
    redirect(`/login?next=${encodeURIComponent("/my-tickets")}`);
  }

  const { upcoming, past, totals } = await getMyRegistrations(
    user.id,
    user.email,
  );

  if (totals.registrations === 0) {
    return <EmptyTickets />;
  }

  return (
    <div className="space-y-8">
      <div className="grid gap-3 sm:grid-cols-3">
        <Stat label="Total tiket" value={totals.registrations} />
        <Stat label="Terkonfirmasi" value={totals.confirmed} />
        <Stat label="Sudah hadir" value={totals.attended} />
      </div>

      <TicketGroup
        title="Akan datang & berlangsung"
        description="Tiket aktif yang dapat Anda gunakan untuk check-in dan masuk ke ruang meeting."
        emptyText="Tidak ada acara mendatang."
        tickets={upcoming}
        icon={<CalendarRange className="size-4 text-primary" />}
      />

      <TicketGroup
        title="Riwayat acara"
        description="Acara yang telah selesai, termasuk status kehadiran Anda."
        emptyText="Belum ada riwayat acara."
        tickets={past}
        icon={<CalendarDays className="size-4 text-muted-foreground" />}
      />
    </div>
  );
}

function TicketGroup({
  title,
  description,
  emptyText,
  tickets,
  icon,
}: {
  title: string;
  description: string;
  emptyText: string;
  tickets: MyTicket[];
  icon: React.ReactNode;
}) {
  return (
    <section className="space-y-3">
      <div className="space-y-1">
        <h2 className="flex items-center gap-2 font-heading text-lg font-semibold">
          {icon}
          {title}
          <Badge variant="outline">{formatNumber(tickets.length)}</Badge>
        </h2>
        <p className="text-sm text-muted-foreground">{description}</p>
      </div>

      {tickets.length === 0 ? (
        <p className="rounded-xl border border-dashed bg-background px-4 py-6 text-center text-sm text-muted-foreground">
          {emptyText}
        </p>
      ) : (
        <div className="space-y-4">
          {tickets.map((ticket) => (
            <TicketCard key={ticket.id} ticket={ticket} />
          ))}
        </div>
      )}
    </section>
  );
}

function Stat({ label, value }: { label: string; value: number }) {
  return (
    <Card>
      <CardContent className="pt-4">
        <p className="text-xs text-muted-foreground">{label}</p>
        <p className="font-heading text-2xl font-semibold">
          {formatNumber(value)}
        </p>
      </CardContent>
    </Card>
  );
}

function EmptyTickets() {
  return (
    <Card className="mx-auto max-w-lg text-center">
      <CardHeader>
        <div className="mx-auto flex size-12 items-center justify-center rounded-full bg-muted">
          <Ticket className="size-6 text-muted-foreground" />
        </div>
        <CardTitle>Belum ada tiket</CardTitle>
        <CardDescription>
          Tiket akan muncul di sini setelah Anda mendaftar pada sebuah acara
          dengan akun ini atau dengan email akun Anda.
        </CardDescription>
      </CardHeader>
      <CardContent className="flex flex-col gap-2 sm:flex-row sm:justify-center">
        <Link href="/" className={buttonVariants({ variant: "outline" })}>
          Jelajahi acara
        </Link>
        <Link href="/dashboard" className={buttonVariants()}>
          Buka dashboard
        </Link>
      </CardContent>
    </Card>
  );
}

function MyTicketsSkeleton() {
  return (
    <div className="space-y-8">
      <div className="grid gap-3 sm:grid-cols-3">
        {[0, 1, 2].map((index) => (
          <div
            key={index}
            className="h-20 animate-pulse rounded-xl bg-muted"
          />
        ))}
      </div>
      <div className="space-y-3">
        <div className="h-6 w-64 animate-pulse rounded bg-muted" />
        {[0, 1].map((index) => (
          <div
            key={index}
            className="h-52 animate-pulse rounded-xl bg-muted"
          />
        ))}
      </div>
    </div>
  );
}
