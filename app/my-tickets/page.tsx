import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { connection } from "next/server";
import { redirect } from "next/navigation";
import {
  CalendarDays,
  CalendarRange,
  Ticket,
} from "lucide-react";

import { TicketCard } from "@/components/attendee/ticket-card";
import { RoleNav } from "@/components/auth/role-nav";
import { SignOutButton } from "@/components/auth/sign-out-button";
import { PetalMark } from "@/components/site/brand-mark";
import { Badge } from "@/components/ui/badge";
import { buttonVariants } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { getViewer, type Viewer } from "@/lib/auth/access";
import { formatNumber } from "@/lib/format";
import { getMyRegistrations, type MyTicket } from "@/services/attendee";

export const metadata: Metadata = {
  title: "Tiket Saya",
};

export default function MyTicketsPage() {
  return (
    <div className="flex min-h-screen flex-col bg-parchment">
      <header className="border-b border-line bg-parchment/85 backdrop-blur-md">
        <div className="mx-auto flex h-16 w-full max-w-5xl items-center justify-between gap-4 px-4">
          <Link
            href="/"
            className="flex items-center gap-2.5 font-heading text-base font-medium text-forest-ink"
          >
            <PetalMark className="size-7" />
            Atmacara
          </Link>
          <nav className="flex items-center gap-1.5">
            <Link
              href="/events"
              className={buttonVariants({ variant: "ghost", size: "sm" })}
            >
              <CalendarRange className="size-4" />
              <span className="hidden sm:inline">Jelajahi event</span>
            </Link>
            <Suspense fallback={null}>
              <RoleNav current="tickets" />
            </Suspense>
            <SignOutButton className="gap-2 text-mist" />
          </nav>
        </div>
      </header>

      <main className="mx-auto w-full max-w-5xl flex-1 space-y-6 px-4 py-8 md:py-12">
        <div className="space-y-2">
          <span className="inline-flex items-center gap-2 rounded-full border border-forest-ink bg-meadow py-1.5 pr-1.5 pl-3 text-[13px] font-medium text-forest-ink">
            Portal peserta
          </span>
          <h1 className="font-heading text-3xl font-medium tracking-[-0.024em] text-forest-ink md:text-[47px] md:leading-[1]">
            Tiket Saya
          </h1>
          <p className="text-sm text-lichen-gray">
            Semua tiket, QR check-in, dan riwayat pendaftaran Anda dalam satu
            tempat.
          </p>
        </div>

        <Suspense fallback={<MyTicketsSkeleton />}>
          <MyTicketsSection />
        </Suspense>
      </main>

      <footer className="border-t border-line py-4">
        <p className="text-center text-xs text-mist">Dikelola dengan Atmacara</p>
      </footer>
    </div>
  );
}

async function MyTicketsSection() {
  // Tickets depend on the session and on "now" (upcoming vs. past split), so
  // this section must never be prerendered.
  await connection();

  const viewer = await getViewer();

  if (!viewer) {
    redirect(`/login?next=${encodeURIComponent("/my-tickets")}`);
  }

  const user = viewer.user;

  const { upcoming, past, totals } = await getMyRegistrations(
    user.id,
    user.email,
  );

  if (totals.registrations === 0) {
    return <EmptyTickets viewer={viewer} />;
  }

  return (
    <div className="space-y-8">
      <div className="grid gap-3 sm:grid-cols-3">
        <Stat label="Total tiket" value={totals.registrations} tint="bg-mint-surface" />
        <Stat label="Terkonfirmasi" value={totals.confirmed} tint="bg-lime-surface" />
        <Stat label="Sudah hadir" value={totals.attended} tint="bg-lavender-surface" />
      </div>

      <TicketGroup
        title="Akan datang & berlangsung"
        description="Tiket aktif yang dapat Anda gunakan untuk check-in dan masuk ke ruang meeting."
        emptyText="Tidak ada acara mendatang."
        tickets={upcoming}
        icon={<CalendarRange className="size-4 text-deep-forest" />}
      />

      <TicketGroup
        title="Riwayat acara"
        description="Acara yang telah selesai, termasuk status kehadiran Anda."
        emptyText="Belum ada riwayat acara."
        tickets={past}
        icon={<CalendarDays className="size-4 text-mist" />}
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
        <h2 className="flex items-center gap-2 font-heading text-lg font-medium text-forest-ink">
          {icon}
          {title}
          <Badge variant="outline">{formatNumber(tickets.length)}</Badge>
        </h2>
        <p className="text-sm text-lichen-gray">{description}</p>
      </div>

      {tickets.length === 0 ? (
        <p className="rounded-xl border border-dashed border-lichen-gray/35 bg-paper-white px-4 py-6 text-center text-sm text-mist">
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

function Stat({
  label,
  value,
  tint,
}: {
  label: string;
  value: number;
  tint: string;
}) {
  return (
    <div className={`rounded-xl p-5 shadow-paper ${tint}`}>
      <p className="text-[11px] font-medium tracking-[0.08em] text-lichen-gray uppercase">
        {label}
      </p>
      <p className="mt-1 font-heading text-[2rem] leading-none font-medium text-forest-ink">
        {formatNumber(value)}
      </p>
    </div>
  );
}

function EmptyTickets({ viewer }: { viewer: Viewer }) {
  const secondary = viewer.isSuperAdmin
    ? { href: "/admin", label: "Panel Super Admin" }
    : viewer.tenant
      ? { href: "/dashboard", label: "Buka dashboard" }
      : null;

  return (
    <Card className="mx-auto max-w-lg text-center">
      <CardHeader>
        <div className="mx-auto flex size-12 items-center justify-center rounded-full bg-sage-glow">
          <Ticket className="size-6 text-deep-forest" />
        </div>
        <CardTitle>Belum ada tiket</CardTitle>
        <CardDescription>
          Tiket akan muncul di sini setelah Anda mendaftar pada sebuah acara
          dengan akun ini atau dengan email akun Anda.
        </CardDescription>
      </CardHeader>
      <CardContent className="flex flex-col gap-2 sm:flex-row sm:justify-center">
        <Link
          href="/events"
          className={buttonVariants({ variant: secondary ? "outline" : "default" })}
        >
          Jelajahi acara
        </Link>
        {secondary ? (
          <Link href={secondary.href} className={buttonVariants()}>
            {secondary.label}
          </Link>
        ) : null}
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
            className="h-24 animate-pulse rounded-xl bg-paper-white/70"
          />
        ))}
      </div>
      <div className="space-y-3">
        <div className="h-6 w-64 animate-pulse rounded-full bg-paper-white/70" />
        {[0, 1].map((index) => (
          <div
            key={index}
            className="h-52 animate-pulse rounded-xl bg-paper-white/70"
          />
        ))}
      </div>
    </div>
  );
}
