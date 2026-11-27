import Link from "next/link";
import type { ReactNode } from "react";
import { ArrowDownToLine, ArrowRight, Star } from "lucide-react";

import { PetalMark } from "@/components/site/brand-mark";
import { cn } from "@/lib/utils";

const NAV_LINKS = [
  { label: "Event", href: "/events" },
  { label: "Fitur", href: "/#fitur" },
  { label: "Panduan", href: "/#panduan" },
  { label: "Testimoni", href: "/#testimoni" },
] as const;

const AVATAR_STACK = ["DP", "MH", "+9"] as const;

/**
 * Two-column auth frame from the brief: sticky translucent nav, a focused form
 * column on paper white, and a pastel botanical panel that only appears at lg.
 */
export function AuthShell({
  mode,
  children,
}: {
  mode: "login" | "signup";
  children: ReactNode;
}) {
  const otherAuth =
    mode === "login"
      ? { label: "Daftar", href: "/signup" }
      : { label: "Masuk", href: "/login" };

  return (
    <div className="flex min-h-screen flex-col bg-paper-white">
      <header className="sticky top-0 z-50 border-b border-line/70 bg-parchment/85 backdrop-blur-xl">
        <div className="mx-auto flex h-16 w-full max-w-[1240px] items-center justify-between gap-4 px-6 lg:px-8">
          <Link href="/" className="flex shrink-0 items-center gap-2.5">
            <span className="halo-gradient flex size-9 items-center justify-center rounded-xl p-[3px] shadow-paper">
              <span className="flex size-full items-center justify-center rounded-[9px] bg-paper-white">
                <PetalMark className="size-5" />
              </span>
            </span>
            <span className="font-heading text-[17px] font-medium tracking-tight text-forest-ink">
              atmacara
            </span>
          </Link>

          <nav className="hidden items-center gap-9 md:flex">
            {NAV_LINKS.map((link) => (
              <Link
                key={link.label}
                href={link.href}
                className="text-sm font-medium text-lichen-gray transition-colors hover:text-forest-ink"
              >
                {link.label}
              </Link>
            ))}
          </nav>

          <div className="flex shrink-0 items-center gap-2">
            <Link
              href={otherAuth.href}
              className="hidden rounded-full px-3 py-2 text-sm font-medium text-slate transition-colors hover:text-forest-ink sm:inline-flex"
            >
              {otherAuth.label}
            </Link>
            <Link
              href="/events"
              className="inline-flex h-9 items-center gap-1.5 rounded-full bg-forest-ink px-4 text-sm font-medium text-white shadow-paper transition-colors hover:bg-deep-teal"
            >
              Jelajahi event
              <ArrowRight className="size-3.5" />
            </Link>
          </div>
        </div>
      </header>

      <main className="grid flex-1 lg:grid-cols-[1fr_1.04fr]">
        <section className="flex flex-col justify-center bg-paper-white px-6 py-14 sm:px-12">
          <div className="mx-auto w-full max-w-[420px]">{children}</div>
        </section>

        <AuthBrandPanel />
      </main>
    </div>
  );
}

function AuthBrandPanel() {
  return (
    <aside className="relative hidden overflow-hidden border-l border-line bg-parchment lg:flex lg:flex-col lg:justify-between lg:p-12 xl:p-16">
      <div aria-hidden className="brand-mesh absolute inset-0" />
      <div aria-hidden className="brand-grid absolute inset-0" />
      <div
        aria-hidden
        className="pointer-events-none absolute -top-24 -left-16 size-80 rounded-full bg-meadow/50 blur-3xl"
      />
      <div
        aria-hidden
        className="pointer-events-none absolute -right-20 bottom-0 size-96 rounded-full bg-lavender-surface/70 blur-3xl"
      />

      <div className="relative z-10 flex items-center gap-3">
        <span className="flex size-9 items-center justify-center rounded-xl border border-line bg-paper-white/80 shadow-paper backdrop-blur">
          <PetalMark className="size-5" />
        </span>
        <span className="text-[15px] font-medium text-forest-ink">
          Ruang kerja Atmacara
        </span>
      </div>

      <div className="relative z-10 my-10 flex justify-center">
        <ProductMock />
      </div>

      <figure className="relative z-10 max-w-[460px] rounded-2xl border border-line/80 bg-paper-white/75 p-5 shadow-paper backdrop-blur-sm">
        <div className="flex items-center gap-1 text-deep-forest">
          {Array.from({ length: 5 }).map((_, index) => (
            <Star key={index} className="size-4 fill-current" />
          ))}
        </div>
        <blockquote className="mt-3 font-heading text-[19px] leading-[1.45] font-medium text-forest-ink">
          &ldquo;Atmacara mengubah pekerjaan panitia yang biasanya berhari-hari
          menjadi satu alur yang rapi. Semua tim kini bekerja dari data yang
          sama.&rdquo;
        </blockquote>
        <figcaption className="mt-5 flex items-center justify-between gap-5">
          <div className="flex items-center gap-3">
            <span className="flex size-11 items-center justify-center rounded-full bg-gradient-to-br from-meadow to-mint-surface font-heading text-sm font-medium text-forest-ink ring-1 ring-forest-ink/10">
              RA
            </span>
            <div>
              <p className="text-sm font-medium text-forest-ink">Rani Astuti</p>
              <p className="text-[13px] text-stone">
                Koordinator Acara · Komunitas Profesional
              </p>
            </div>
          </div>

          <div className="hidden items-center gap-3 border-l border-line pl-5 xl:flex">
            <div className="flex -space-x-2">
              {AVATAR_STACK.map((initials, index) => (
                <span
                  key={initials}
                  className={cn(
                    "flex size-8 items-center justify-center rounded-full text-[10px] font-medium ring-2 ring-paper-white",
                    index === AVATAR_STACK.length - 1
                      ? "bg-lavender-surface text-iris"
                      : "bg-meadow text-forest-ink",
                  )}
                >
                  {initials}
                </span>
              ))}
            </div>
            <p className="text-[11px] leading-tight whitespace-nowrap text-stone">
              Peran terpisah
            </p>
          </div>
        </figcaption>
      </figure>
    </aside>
  );
}

function ProductMock() {
  return (
    <div className="brand-float w-full max-w-[400px] overflow-hidden rounded-2xl border border-line bg-paper-white/90 shadow-paper ring-1 ring-forest-ink/5 backdrop-blur-xl">
      <div className="flex items-center justify-between gap-3 border-b border-line px-4 py-3">
        <div className="flex items-center gap-2.5">
          <span className="flex size-6 items-center justify-center rounded-lg bg-meadow/60 ring-1 ring-forest-ink/5">
            <PetalMark className="size-4" />
          </span>
          <span className="text-xs font-medium text-stone">
            Ringkasan event
          </span>
        </div>
        <span className="inline-flex items-center gap-1.5 rounded-full bg-mint-surface px-2.5 py-1 text-[11px] font-medium text-deep-forest">
          <span className="size-1.5 animate-pulse rounded-full bg-deep-forest" />
          Aktif
        </span>
      </div>

      <div className="space-y-3 p-4">
        <p className="rounded-xl border border-forest-ink/5 bg-parchment px-3 py-2.5 text-[13px] leading-relaxed text-stone">
          Webinar nasional · 2 sesi · kuota 500 peserta
        </p>

        <div className="grid grid-cols-3 gap-2">
          <MiniStat label="Pendaftar" value="500" tone="bg-mint-surface" />
          <MiniStat label="Check-in" value="463" highlighted />
          <MiniStat label="Sertifikat" value="401" tone="bg-lime-surface" />
        </div>

        <div className="flex items-center justify-between gap-3 pt-1">
          <span className="text-[11px] text-mist">Rekap siap diunduh</span>
          <span className="inline-flex items-center gap-1 rounded-full bg-forest-ink px-2.5 py-1 text-[11px] font-medium text-white">
            CSV
            <ArrowDownToLine className="size-3" />
          </span>
        </div>
      </div>
    </div>
  );
}

function MiniStat({
  label,
  value,
  tone,
  highlighted = false,
}: {
  label: string;
  value: string;
  tone?: string;
  highlighted?: boolean;
}) {
  return (
    <div
      className={cn(
        "rounded-xl border px-2 py-3 text-center",
        highlighted
          ? "border-deep-forest/25 bg-meadow ring-1 ring-deep-forest/15"
          : cn("border-forest-ink/5", tone),
      )}
    >
      <p className="font-heading text-lg font-medium text-forest-ink">
        {value}
      </p>
      <p className="mt-0.5 text-[10px] tracking-[0.04em] text-stone uppercase">
        {label}
      </p>
    </div>
  );
}
