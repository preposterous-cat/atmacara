import Link from "next/link";
import { ArrowUpRight, ShieldCheck } from "lucide-react";

import { PetalMark } from "@/components/site/brand-mark";

const LINK_GROUPS = [
  {
    title: "Produk",
    links: [
      { label: "Event", href: "/events" },
      { label: "Alur platform", href: "/#panduan" },
      { label: "Kapabilitas", href: "/#fitur" },
      { label: "Tiket Saya", href: "/my-tickets" },
    ],
  },
  {
    title: "Institusi",
    links: [
      { label: "Pemerintah daerah", href: "/#fitur" },
      { label: "Kampus & sekolah", href: "/#fitur" },
      { label: "Korporasi", href: "/#fitur" },
      { label: "Event organizer", href: "/#fitur" },
    ],
  },
  {
    title: "Bantuan",
    links: [
      { label: "Panduan penyelenggara", href: "/#panduan" },
      { label: "Pertanyaan umum", href: "/#faq" },
      { label: "Masuk dashboard", href: "/dashboard" },
      { label: "Daftar instansi", href: "/signup" },
    ],
  },
] as const;

export function SiteFooter() {
  return (
    <footer className="border-t border-line bg-parchment text-forest-ink">
      <div className="mx-auto w-full max-w-[1200px] px-5 py-16">
        <div className="grid gap-10 md:grid-cols-[1.6fr_1fr_1fr_1fr]">
          <div className="max-w-sm space-y-4">
            <Link href="/" className="flex items-center gap-2.5">
              <PetalMark className="size-8" />
              <span className="font-heading text-lg font-medium tracking-tight text-forest-ink">
                atmacara
              </span>
            </Link>
            <p className="text-sm leading-relaxed text-lichen-gray">
              Ruang kerja acara untuk instansi dan korporasi: kuota terjaga
              otomatis, check-in QR, sertifikat digital, dan laporan siap unduh
              dalam satu platform.
            </p>
            <p className="inline-flex items-center gap-2 rounded-full border border-forest-ink/15 bg-paper-white px-3 py-1.5 text-[11px] font-medium tracking-[0.08em] text-stone uppercase">
              <ShieldCheck className="size-3.5 text-deep-forest" />
              Data terpisah per instansi · Hak akses · Riwayat perubahan
            </p>
          </div>

          {LINK_GROUPS.map((group) => (
            <div key={group.title} className="space-y-3">
              <p className="label-caps text-mist">{group.title}</p>
              <ul className="space-y-2 text-sm">
                {group.links.map((link) => (
                  <li key={link.label}>
                    <Link
                      href={link.href}
                      className="text-lichen-gray transition-colors hover:text-forest-ink"
                    >
                      {link.label}
                    </Link>
                  </li>
                ))}
              </ul>
            </div>
          ))}
        </div>

        <div className="mt-12 rounded-[29px] bg-meadow px-6 py-6 shadow-paper md:px-8">
          <div className="flex flex-col items-start justify-between gap-4 sm:flex-row sm:items-center">
            <div>
              <p className="font-heading text-[22px] leading-[1.2] font-medium text-forest-ink">
                Siap memindahkan acara ke satu ruang kerja?
              </p>
              <p className="mt-1 text-sm text-lichen-gray">
                Ruang kerja instansi dipakai ulang untuk setiap event.
              </p>
            </div>
            <Link
              href="/signup"
              className="inline-flex h-11 shrink-0 items-center gap-2 rounded-full bg-forest-ink px-5 text-sm font-medium text-white transition-colors hover:bg-deep-teal"
            >
              Mulai buat event
              <ArrowUpRight className="size-4" />
            </Link>
          </div>
        </div>
      </div>

      <div className="border-t border-line">
        <div className="mx-auto flex w-full max-w-[1200px] flex-col items-center justify-between gap-2 px-5 py-6 text-xs text-mist sm:flex-row">
          <p>© 2026 Atmacara. Platform manajemen event instansi &amp; korporasi.</p>
          <p className="tracking-[0.08em] uppercase">
            Dibangun untuk acara yang tertata dan mudah ditelusuri.
          </p>
        </div>
      </div>
    </footer>
  );
}
