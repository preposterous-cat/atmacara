import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { connection } from "next/server";
import {
  ArrowRight,
  CalendarRange,
  ScanLine,
  ShieldCheck,
  Sparkles,
  Ticket,
} from "lucide-react";

import { CatalogBrowser } from "@/components/catalog/catalog-browser";
import { PetalMark } from "@/components/site/brand-mark";
import { SiteFooter } from "@/components/site/site-footer";
import { getPublicEventsCatalog } from "@/services/catalog";

export const metadata: Metadata = {
  title: "Direktori Event Publik",
  description:
    "Telusuri webinar, konferensi, dan acara organisasi. Sisa kuota, zona waktu, dan lokasi acara tampil lengkap.",
};

const TRUST_ITEMS = [
  "Sisa kuota terbaru",
  "Check-in QR",
  "Sertifikat digital",
  "Laporan siap unduh",
] as const;

const ATTENDEE_FLOW = [
  {
    icon: CalendarRange,
    title: "Pilih event",
    description:
      "Telusuri direktori publik atau buka tautan resmi yang dibagikan instansi.",
  },
  {
    icon: Ticket,
    title: "Daftar & terima tiket",
    description:
      "Kuota dikonfirmasi saat itu juga, lalu kode tiket unik langsung terbit.",
  },
  {
    icon: ScanLine,
    title: "Check-in di lokasi",
    description:
      "Pindai QR di meja registrasi atau sebutkan kode tiket kepada petugas.",
  },
] as const;

function Logo() {
  return (
    <Link href="/" className="flex items-center gap-2.5">
      <PetalMark className="size-8" />
      <span className="font-heading text-lg font-medium tracking-tight text-forest-ink">
        atmacara
      </span>
    </Link>
  );
}

export default function EventsCatalogPage({
  searchParams,
}: PageProps<"/events">) {
  return (
    <div className="flex min-h-screen flex-col bg-parchment">
      <header className="sticky top-0 z-50 border-b border-line bg-parchment/85 backdrop-blur-md">
        <div className="mx-auto flex h-16 w-full max-w-[1200px] items-center justify-between gap-4 px-5">
          <Logo />

          <nav className="hidden items-center gap-1 lg:flex">
            <Link
              href="/"
              className="rounded-full px-3.5 py-2 text-sm font-medium text-slate transition-colors hover:bg-sage-glow hover:text-forest-ink"
            >
              Beranda
            </Link>
            <Link
              href="/events"
              aria-current="page"
              className="rounded-full border border-forest-ink bg-meadow px-3.5 py-2 text-sm font-medium text-forest-ink"
            >
              Event
            </Link>
            <Link
              href="/#fitur"
              className="rounded-full px-3.5 py-2 text-sm font-medium text-slate transition-colors hover:bg-sage-glow hover:text-forest-ink"
            >
              Fitur
            </Link>
            <Link
              href="/#panduan"
              className="rounded-full px-3.5 py-2 text-sm font-medium text-slate transition-colors hover:bg-sage-glow hover:text-forest-ink"
            >
              Panduan
            </Link>
          </nav>

          <div className="flex items-center gap-1.5 sm:gap-2">
            <Link
              href="/login"
              className="inline-flex h-10 items-center rounded-full px-3 text-sm font-medium text-slate transition-colors hover:text-forest-ink sm:px-3.5"
            >
              Masuk
            </Link>
            <Link
              href="/my-tickets"
              aria-label="Tiket Saya"
              className="hidden h-10 items-center gap-2 rounded-full px-3.5 text-sm font-medium text-slate transition-colors hover:text-forest-ink sm:inline-flex"
            >
              <Ticket className="size-4" />
              Tiket Saya
            </Link>
            <Link
              href="/signup"
              className="inline-flex h-10 items-center gap-2 whitespace-nowrap rounded-full bg-forest-ink px-4 text-sm font-medium text-white shadow-paper transition-colors hover:bg-deep-teal sm:px-5"
            >
              <span className="sm:hidden">Buat event</span>
              <span className="hidden sm:inline">Mulai buat event</span>
              <ArrowRight className="size-4" />
            </Link>
          </div>
        </div>
      </header>

      <main className="flex flex-1 flex-col bg-parchment">
        {/* ---------------------------------------------------------------- */}
        {/* HERO                                                              */}
        {/* ---------------------------------------------------------------- */}
        <section className="relative bg-parchment pt-14 pb-28 md:pt-20 md:pb-32">
          <div className="relative mx-auto grid w-full max-w-[1200px] gap-10 px-5 lg:grid-cols-[1.35fr_1fr] lg:items-center">
            <div>
              <span className="inline-flex items-center gap-2 rounded-full border border-forest-ink bg-meadow py-1.5 pr-1.5 pl-3 text-[13px] font-medium text-forest-ink">
                <CalendarRange className="size-3.5" />
                Direktori publik
                <span className="flex size-6 items-center justify-center rounded-full bg-forest-ink text-meadow">
                  <ArrowRight className="size-3.5" />
                </span>
              </span>

              <h1 className="mt-5 max-w-2xl font-heading text-4xl leading-[0.96] font-medium tracking-[-0.024em] text-balance text-forest-ink md:text-[47px]">
                Direktori Event Publik
              </h1>

              <p className="mt-5 max-w-2xl text-[17px] leading-[1.35] text-lichen-gray">
                Webinar, konferensi, dan acara organisasi dari berbagai
                penyelenggara. Sisa kursi, zona waktu, dan lokasi tampil di
                setiap kartu.
              </p>

              <div className="mt-6 flex flex-wrap items-center gap-2">
                {TRUST_ITEMS.map((item) => (
                  <span
                    key={item}
                    className="inline-flex items-center gap-1.5 rounded-full border border-line bg-paper-white px-3 py-1 text-xs text-stone"
                  >
                    <Sparkles className="size-3 text-deep-forest" />
                    {item}
                  </span>
                ))}
              </div>
            </div>

            <div className="rounded-xl bg-paper-white p-6 shadow-paper">
              <p className="label-caps text-mist">Alur peserta</p>

              <ol className="mt-4 space-y-3.5">
                {ATTENDEE_FLOW.map((step, index) => (
                  <li key={step.title} className="flex gap-3">
                    <span className="flex size-8 shrink-0 items-center justify-center rounded-full bg-meadow text-[11px] font-medium text-deep-forest">
                      {String(index + 1).padStart(2, "0")}
                    </span>
                    <div className="min-w-0">
                      <p className="flex items-center gap-1.5 text-sm font-medium text-forest-ink">
                        <step.icon className="size-3.5 text-deep-forest" />
                        {step.title}
                      </p>
                      <p className="mt-0.5 text-xs leading-relaxed text-lichen-gray">
                        {step.description}
                      </p>
                    </div>
                  </li>
                ))}
              </ol>

              <p className="mt-4 flex items-center gap-2 border-t border-line pt-3.5 text-[11px] tracking-[0.04em] text-mist">
                <ShieldCheck className="size-3.5 shrink-0 text-deep-forest" />
                Data peserta terpisah di setiap ruang kerja penyelenggara.
              </p>
            </div>
          </div>
        </section>

        {/* ---------------------------------------------------------------- */}
        {/* DIRECTORY                                                         */}
        {/* ---------------------------------------------------------------- */}
        <section className="relative z-10 mx-auto -mt-20 w-full max-w-[1200px] px-5 pb-20 md:pb-24">
          <Suspense fallback={<CatalogSkeleton />}>
            <CatalogSection searchParams={searchParams} />
          </Suspense>
        </section>
      </main>

      <SiteFooter />
    </div>
  );
}

async function CatalogSection({
  searchParams,
}: {
  searchParams: PageProps<"/events">["searchParams"];
}) {
  // Catalog visibility depends on "now" (endAt >= now), so it must be resolved
  // per request rather than during prerendering. Reading `searchParams` here
  // (instead of in the page shell) keeps the rest of the page streamable.
  await connection();

  const [catalog, params] = await Promise.all([
    getPublicEventsCatalog(),
    searchParams,
  ]);

  const rawQuery = params.q;
  const initialQuery = (
    Array.isArray(rawQuery) ? rawQuery[0] : rawQuery
  )?.slice(0, 80);

  return (
    <CatalogBrowser
      items={catalog.items}
      total={catalog.total}
      limit={catalog.limit}
      initialQuery={initialQuery ?? ""}
    />
  );
}

function CatalogSkeleton() {
  return (
    <div>
      <div className="h-28 animate-pulse rounded-xl bg-paper-white shadow-paper" />
      <div className="mt-8 grid gap-6 sm:grid-cols-2 xl:grid-cols-3">
        {Array.from({ length: 6 }).map((_, index) => (
          <div
            key={index}
            className="h-[27rem] animate-pulse rounded-xl bg-paper-white/70"
          />
        ))}
      </div>
    </div>
  );
}
