import type { Metadata } from "next";
import Link from "next/link";
import {
  ArrowRight,
  ArrowUpRight,
  CalendarRange,
  Check,
  CheckCircle2,
  Download,
  FileSpreadsheet,
  Flower2,
  Layers,
  Link2,
  QrCode,
  ScanLine,
  Search,
  ShieldCheck,
  Sparkles,
  Wallet,
  Zap,
} from "lucide-react";

import { FaqAccordion, type FaqItem } from "@/components/site/faq-accordion";
import { PetalMark } from "@/components/site/brand-mark";
import { SiteFooter } from "@/components/site/site-footer";
import { TypingPhrase } from "@/components/site/typing-phrase";
import { cn } from "@/lib/utils";

export const metadata: Metadata = {
  title: "Platform Manajemen Event Instansi & Korporasi",
  description:
    "Atmacara mengelola pendaftaran, kuota, check-in QR, sertifikat digital, dan laporan kegiatan untuk webinar, konferensi, dan acara organisasi.",
};

const NAV_LINKS = [
  { label: "Event", href: "/events" },
  { label: "Fitur", href: "#fitur" },
  { label: "Panduan", href: "#panduan" },
  { label: "Testimoni", href: "#testimoni" },
] as const;

// Plain-language guarantees shown in the hero panel. Each one answers a real
// concern an organizer has, without exposing implementation jargon.
const GUARANTEES = [
  {
    icon: Zap,
    title: "Kuota terjaga otomatis",
    description: "Pendaftar tidak pernah melebihi kapasitas acara.",
    tone: "bg-mint-surface",
  },
  {
    icon: Wallet,
    title: "Status pembayaran",
    description: "Status pembayaran tercatat bersama pendaftaran dan ikut ke rekap.",
    tone: "bg-lime-surface",
  },
  {
    icon: QrCode,
    title: "Tiket & check-in QR",
    description: "Pindai QR atau masukkan kode tiket secara manual.",
    tone: "bg-lavender-surface",
  },
  {
    icon: Sparkles,
    title: "Sertifikat digital",
    description: "Terbit setelah kehadiran dan evaluasi terpenuhi.",
    tone: "bg-blush-surface",
  },
  {
    icon: FileSpreadsheet,
    title: "Laporan siap unduh",
    description: "Rekap peserta dan kehadiran dalam satu file CSV.",
    tone: "bg-buttercream",
  },
  {
    icon: ShieldCheck,
    title: "Hak akses panitia",
    description: "Setiap petugas hanya melihat data sesuai tugasnya.",
    tone: "bg-sage-glow",
  },
] as const;

const GUARANTEE_FOOTNOTES = [
  "Ruang kerja terpisah per instansi",
  "Riwayat perubahan tersimpan",
  "Ruang kerja dibuat saat mendaftar",
] as const;

const QUICK_SEARCHES = ["Webinar", "Diklat", "Konferensi", "Offline"] as const;

const FLOW_STEPS = [
  {
    step: "01",
    icon: CalendarRange,
    title: "Buat event",
    description:
      "Tentukan jenis acara, kuota, jadwal, dan harga tiket. Draft tersimpan sampai Anda publikasikan.",
  },
  {
    step: "02",
    icon: Link2,
    title: "Sebar tautan",
    description:
      "Satu tautan pendaftaran publik per event dengan kuota yang diperbarui langsung dan pesan jelas saat kursi habis.",
  },
  {
    step: "03",
    icon: ScanLine,
    title: "Check-in hari-H",
    description:
      "Petugas memindai tiket peserta atau mengetik kodenya. Kehadiran langsung masuk ke rekap.",
  },
  {
    step: "04",
    icon: Download,
    title: "Sertifikat & laporan",
    description:
      "Sertifikat digital terbit sesuai syarat kehadiran, sementara rekap kehadiran siap diunduh dalam CSV.",
  },
] as const;

const FLOW_TINTS = [
  "bg-mint-surface",
  "bg-lime-surface",
  "bg-lavender-surface",
  "bg-blush-surface",
] as const;

const CAPABILITIES = [
  {
    icon: Zap,
    title: "Kuota yang tidak bisa terlampaui",
    description:
      "Meski ratusan orang mendaftar pada saat yang sama, kursi tetap diberikan berurutan dan tidak ada pendaftar yang melebihi kapasitas.",
  },
  {
    icon: ScanLine,
    title: "Check-in tetap jalan tanpa kamera",
    description:
      "Petugas bisa memindai QR atau mengetik kode tiket. Kedua metode tercatat dengan penanda berbeda di rekap kehadiran.",
  },
  {
    icon: ShieldCheck,
    title: "Akses panitia per tugas",
    description:
      "Setiap anggota panitia punya tugas dan batas akses sendiri, dan setiap perubahan tercatat.",
  },
  {
    icon: FileSpreadsheet,
    title: "Laporan siap diunduh",
    description:
      "Rekap peserta, kehadiran, dan pembayaran diunduh sebagai satu file CSV yang bisa dibuka di Excel dan langsung dilampirkan ke laporan kegiatan.",
  },
  {
    icon: Sparkles,
    title: "Sertifikat untuk yang hadir",
    description:
      "Peserta baru bisa mengunduh sertifikat setelah kehadirannya tercatat dan kuesioner wajib diisi.",
  },
  {
    icon: Layers,
    title: "Tampilan sesuai identitas instansi",
    description:
      "Logo, warna, dan alamat situs dapat disesuaikan agar setiap acara tetap terlihat resmi dan konsisten dengan instansi Anda.",
  },
] as const;

const CAPABILITY_TINTS = [
  "bg-mint-surface",
  "bg-lime-surface",
  "bg-lavender-surface",
  "bg-blush-surface",
  "bg-buttercream",
  "bg-sage-glow",
] as const;

interface Testimonial {
  quote: string;
  name: string;
  role: string;
  org: string;
  initials: string;
}

const TESTIMONIALS: readonly Testimonial[] = [
  {
    quote:
      "Diklat 1.200 peserta berjalan tanpa keluhan kuota penuh. Rekap kehadirannya langsung kami pakai untuk laporan kegiatan.",
    name: "Rani Prameswari",
    role: "Kepala Bagian Umum",
    org: "Instansi pemerintah daerah",
    initials: "RP",
  },
  {
    quote:
      "Sertifikat baru bisa diunduh setelah kuesioner terisi. Tingkat pengisian evaluasi naik drastis dibanding formulir manual.",
    name: "Bagas Hartono",
    role: "Wakil Dekan",
    org: "Kampus negeri",
    initials: "BH",
  },
  {
    quote:
      "Enam unit kerja memakai satu akun. Tiap unit bisa mandiri, sementara kantor pusat tetap punya kontrol penuh.",
    name: "Sinta Adelia",
    role: "Head of Corporate Events",
    org: "Perusahaan energi nasional",
    initials: "SA",
  },
  {
    quote:
      "Check-in QR di pintu masuk hanya butuh dua petugas. Antrean 400 tamu selesai di bawah 20 menit.",
    name: "Yoga Prasetya",
    role: "Event Director",
    org: "Event organizer",
    initials: "YP",
  },
  {
    quote:
      "Laporan unduhannya rapi dan kolomnya cocok dengan format pertanggungjawaban kami, jadi tim keuangan tidak perlu merapikan ulang.",
    name: "Nurul Hidayah",
    role: "Bendahara Kegiatan",
    org: "Sekretariat instansi",
    initials: "NH",
  },
  {
    quote:
      "Peserta dari daerah dengan sinyal lemah tetap bisa check-in karena petugas bisa mengetik kode tiket secara manual.",
    name: "Fajar Ramadhan",
    role: "Koordinator TIK",
    org: "Pemerintah kabupaten",
    initials: "FR",
  },
  {
    quote:
      "Pendaftaran dibuka pukul 08.00 dan 500 kursi habis dalam hitungan menit tanpa ada data ganda.",
    name: "Ayu Lestari",
    role: "Sekretaris Panitia",
    org: "Instansi pelatihan",
    initials: "AL",
  },
  {
    quote:
      "Peserta langsung menerima tiket dan pengingat jadwal. Pertanyaan lewat WhatsApp berkurang jauh dibanding tahun lalu.",
    name: "Dimas Prakoso",
    role: "Koordinator Acara",
    org: "Komunitas profesional",
    initials: "DP",
  },
];

const FAQS: readonly FaqItem[] = [
  {
    question: "Bagaimana platform mencegah kuota terlampaui?",
    answer:
      "Sisa kursi dijaga di sisi server. Jika dua peserta mendaftar pada saat yang sama, hanya satu yang mendapat kursi terakhir, dan pendaftar berikutnya menerima pesan bahwa kuota sudah penuh.",
  },
  {
    question: "Apakah peserta bisa check-in tanpa kamera?",
    answer:
      "Ya. Halaman check-in menyediakan input kode tiket manual di samping pemindai QR. Keduanya tercatat pada rekap kehadiran dengan metode yang berbeda agar laporan tetap akurat.",
  },
  {
    question: "Apa syarat sertifikat bisa diunduh peserta?",
    answer:
      "Pendaftaran berstatus terkonfirmasi, kehadiran tercatat, kuesioner wajib sudah dikirim, serta sertifikat dan templatnya telah diaktifkan panitia. Semua syarat diperiksa ulang oleh sistem.",
  },
  {
    question: "Format laporan apa yang bisa saya unduh?",
    answer:
      "Rekap peserta dan kehadiran dapat diunduh sebagai CSV yang siap dibuka di Excel, memuat nama, instansi, status pendaftaran, waktu check-in, dan metode kehadiran.",
  },
  {
    question: "Bisakah satu akun mengelola beberapa instansi?",
    answer:
      "Setiap instansi memiliki ruang kerja terpisah dengan domain, logo, dan warna sendiri. Satu pengguna bisa menjadi pemilik di satu instansi dan peserta di instansi lain tanpa data yang tercampur.",
  },
  {
    question: "Bagaimana event berbayar dicatat?",
    answer:
      "Event berbayar tetap punya status pembayaran tersendiri yang ikut ke rekap peserta. Transaksi belum diproses di dalam platform, jadi konfirmasi pembayaran dilakukan panitia di luar sistem. Event gratis langsung terkonfirmasi tanpa langkah pembayaran.",
  },
];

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

function SectionPill({ children }: { children: React.ReactNode }) {
  return (
    <span className="inline-flex items-center gap-2 rounded-full border border-forest-ink bg-meadow py-1.5 pr-1.5 pl-3 text-[13px] font-medium text-forest-ink">
      {children}
      <span className="flex size-6 items-center justify-center rounded-full bg-forest-ink text-meadow">
        <ArrowRight className="size-3.5" />
      </span>
    </span>
  );
}

export default function Home() {
  return (
    <div className="flex flex-1 flex-col bg-parchment">
      {/* ---------------------------------------------------------------- */}
      {/* ANNOUNCEMENT                                                      */}
      {/* ---------------------------------------------------------------- */}
      <div className="border-b border-forest-ink/10 bg-mint-surface">
        <div className="mx-auto flex w-full max-w-[1200px] flex-wrap items-center justify-center gap-x-3 gap-y-1 px-5 py-2.5 text-center text-[13px] text-forest-ink">
          <span className="label-caps rounded-full bg-forest-ink px-2.5 py-1 text-meadow">
            Baru
          </span>
          <span>Sertifikat digital &amp; rekap kehadiran</span>
          <span className="hidden h-3 w-px bg-forest-ink/20 sm:block" />
          <Link
            href="/events"
            className="font-medium underline-offset-4 hover:underline"
          >
            Lihat event →
          </Link>
        </div>
      </div>

      <header className="sticky top-0 z-50 border-b border-line bg-parchment/85 backdrop-blur-md">
        <div className="mx-auto flex h-16 w-full max-w-[1200px] items-center justify-between gap-4 px-5">
          <Logo />

          <nav className="hidden items-center gap-1 lg:flex">
            {NAV_LINKS.map((link) => (
              <Link
                key={link.href}
                href={link.href}
                className="rounded-full px-3.5 py-2 text-sm font-medium text-slate transition-colors hover:bg-sage-glow hover:text-forest-ink"
              >
                {link.label}
              </Link>
            ))}
          </nav>

          <div className="flex items-center gap-2">
            <Link
              href="/login"
              className="inline-flex rounded-full px-3.5 py-2 text-sm font-medium text-slate transition-colors hover:text-forest-ink"
            >
              Masuk
            </Link>
            <Link
              href="/signup"
              className="inline-flex h-10 items-center gap-2 rounded-full bg-forest-ink px-5 text-sm font-medium text-white shadow-paper transition-colors hover:bg-deep-teal"
            >
              Mulai buat event
            </Link>
          </div>
        </div>
      </header>

      <main className="flex flex-1 flex-col">
        {/* ---------------------------------------------------------------- */}
        {/* HERO                                                              */}
        {/* ---------------------------------------------------------------- */}
        <section className="relative overflow-hidden bg-parchment">
          <div className="mx-auto w-full max-w-[1200px] px-5 pt-14 pb-8 md:pt-20">
            <div className="grid gap-6 lg:grid-cols-[1.15fr_0.85fr] lg:gap-x-10 lg:gap-y-8">
              <div className="lg:col-start-1 lg:row-start-1">
                <span className="inline-flex items-center gap-2 rounded-full border border-forest-ink bg-meadow py-1.5 pr-3 pl-2.5 text-[13px] font-medium text-forest-ink">
                  <Flower2 className="size-4" />
                  Ruang kerja penyelenggara acara
                </span>

                <h1
                  aria-label="Platform Manajemen Event Terpadu untuk Instansi Pemerintah, Kampus, Korporasi, dan Event Organizer."
                  className="mt-6 max-w-3xl font-heading text-[3.1rem] leading-[0.94] font-medium tracking-[-0.024em] text-balance text-forest-ink md:text-[4.5rem]"
                >
                  <span aria-hidden="true">
                    Platform Manajemen Event untuk{" "}
                    <span className="block min-h-[1.02em] text-deep-forest">
                      <TypingPhrase />
                    </span>
                  </span>
                </h1>
              </div>

              <div className="max-w-md lg:col-start-2 lg:row-start-1 lg:self-end">
                <p className="text-[19px] leading-[1.35] text-lichen-gray">
                  Kelola pendaftaran, kuota, check-in QR, sertifikat, dan
                  laporan acara dalam satu ruang kerja untuk instansi, kampus,
                  dan korporasi.
                </p>
              </div>

              <div className="flex flex-wrap items-center gap-3 lg:col-start-1 lg:row-start-2 lg:self-start">
                <Link
                  href="/signup"
                  className="inline-flex h-11 items-center gap-2 rounded-full bg-forest-ink px-6 text-sm font-medium text-white shadow-paper transition-colors hover:bg-deep-teal"
                >
                  Mulai buat event
                  <ArrowRight className="size-4" />
                </Link>
                <Link
                  href="/events"
                  className="inline-flex h-11 items-center gap-2 rounded-full border-[1.5px] border-forest-ink px-6 text-sm font-medium text-forest-ink transition-colors hover:bg-meadow"
                >
                  <CalendarRange className="size-4" />
                  Lihat semua event
                </Link>
              </div>

              <div className="max-w-md lg:col-start-2 lg:row-start-2 lg:self-start">
                <form
                  action="/events"
                  method="get"
                  className="flex w-full flex-col gap-1.5 rounded-xl border border-lichen-gray/30 bg-paper-white p-1.5 shadow-paper sm:flex-row"
                >
                  <label htmlFor="hero-search" className="sr-only">
                    Cari event
                  </label>
                  <div className="flex flex-1 items-center gap-2 rounded-lg px-2.5">
                    <Search className="size-4 shrink-0 text-mist" />
                    <input
                      id="hero-search"
                      name="q"
                      type="search"
                      placeholder="Cari webinar, diklat, konferensi…"
                      className="h-10 w-full min-w-0 bg-transparent text-sm text-forest-ink placeholder:text-mist focus:outline-none"
                    />
                  </div>
                  <button
                    type="submit"
                    className="inline-flex h-10 shrink-0 items-center justify-center gap-2 rounded-full bg-forest-ink px-4 text-sm font-medium text-white transition-colors hover:bg-deep-teal"
                  >
                    Cari
                    <ArrowRight className="size-4" />
                  </button>
                </form>

                <div className="mt-4 flex flex-wrap items-center gap-2 text-xs text-stone">
                  <span className="label-caps text-mist">Populer</span>
                  {QUICK_SEARCHES.map((term) => (
                    <Link
                      key={term}
                      href={`/events?q=${encodeURIComponent(term)}`}
                      className="rounded-full border border-lichen-gray/25 bg-paper-white px-3 py-1 text-stone transition-colors hover:border-forest-ink hover:text-forest-ink"
                    >
                      {term}
                    </Link>
                  ))}
                </div>
              </div>
            </div>

            <HeroGuaranteePanel />
          </div>
        </section>

        {/* ---------------------------------------------------------------- */}
        {/* FLOW / PASTEL MODULES                                             */}
        {/* ---------------------------------------------------------------- */}
        <section
          id="panduan"
          className="scroll-mt-24 px-5 py-20 md:py-24"
        >
          <div className="mx-auto max-w-[1200px]">
            <div className="grid grid-cols-1 gap-6 lg:grid-cols-[1fr_0.8fr] lg:items-end">
              <div>
                <SectionPill>Alur kerja</SectionPill>
                <h2 className="mt-5 max-w-2xl font-heading text-4xl leading-[1] font-medium tracking-[-0.024em] text-forest-ink md:text-[47px]">
                  Dari draf acara sampai laporan kegiatan.
                </h2>
              </div>
              <p className="max-w-md text-[17px] leading-[1.35] text-lichen-gray lg:justify-self-end">
                Empat tahap yang sama untuk webinar internal, pelatihan, dan
                konferensi korporat, tanpa spreadsheet terpisah.
              </p>
            </div>

            <div className="mt-12 grid grid-cols-1 gap-5 md:grid-cols-2">
              {FLOW_STEPS.map((step, index) => (
                <article
                  key={step.step}
                  className={cn(
                    "card-lift rounded-[29px] p-7 shadow-paper",
                    FLOW_TINTS[index],
                  )}
                >
                  <div className="flex items-start justify-between">
                    <span className="flex size-11 items-center justify-center rounded-full bg-paper-white text-forest-ink shadow-paper">
                      <step.icon className="size-5" />
                    </span>
                    <span className="label-caps text-forest-ink/50">
                      {step.step}
                    </span>
                  </div>

                  <h3 className="mt-6 font-heading text-[22px] leading-[1.2] font-medium text-forest-ink">
                    {step.title}
                  </h3>
                  <p className="mt-2 max-w-md text-[15px] leading-[1.4] text-lichen-gray">
                    {step.description}
                  </p>

                  <div className="mt-6">{renderFlowMock(step.step)}</div>
                </article>
              ))}
            </div>
          </div>
        </section>

        {/* ---------------------------------------------------------------- */}
        {/* CAPABILITIES                                                      */}
        {/* ---------------------------------------------------------------- */}
        <section id="fitur" className="scroll-mt-24 px-5 pb-20 md:pb-24">
          <div className="mx-auto max-w-[1200px]">
            <div className="grid grid-cols-1 gap-6 lg:grid-cols-[1fr_0.8fr] lg:items-end">
              <div>
                <SectionPill>Kapabilitas</SectionPill>
                <h2 className="mt-5 max-w-2xl font-heading text-4xl leading-[1] font-medium tracking-[-0.024em] text-balance text-forest-ink md:text-[47px]">
                  Kontrol dari pendaftaran sampai laporan.
                </h2>
              </div>
              <p className="max-w-md text-[17px] leading-[1.35] text-lichen-gray lg:justify-self-end">
                Setiap kegiatan tercatat rapi: siapa yang mendaftar, kapan
                hadir, dan panitia mana yang memverifikasi.
              </p>
            </div>

            <div className="mt-12 grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
              {CAPABILITIES.map((item, index) => (
                <article
                  key={item.title}
                  className="card-lift rounded-xl bg-paper-white p-6 shadow-paper"
                >
                  <span
                    className={cn(
                      "flex size-10 items-center justify-center rounded-full text-forest-ink",
                      CAPABILITY_TINTS[index],
                    )}
                  >
                    <item.icon className="size-4.5" />
                  </span>
                  <h3 className="mt-5 font-heading text-[19px] leading-[1.2] font-medium text-forest-ink">
                    {item.title}
                  </h3>
                  <p className="mt-2 text-sm leading-relaxed text-lichen-gray">
                    {item.description}
                  </p>
                </article>
              ))}
            </div>

            <div className="mt-5 grid grid-cols-1 gap-4 rounded-[29px] bg-paper-white p-6 shadow-paper md:grid-cols-[1.1fr_0.9fr] md:p-7">
              <div>
                <p className="font-heading text-[22px] leading-[1.2] font-medium text-forest-ink">
                  Ringkasan operasional
                </p>
                <p className="mt-2 max-w-md text-sm leading-relaxed text-lichen-gray">
                  Satu data peserta dipakai untuk pendaftaran, kehadiran,
                  sertifikat, dan pembayaran, jadi rekapnya utuh saat
                  dilaporkan.
                </p>
              </div>

              <dl className="grid grid-cols-2 gap-3">
                {[
                  { value: "0", label: "Pendaftar melebihi kuota" },
                  { value: "5", label: "Peran panitia" },
                  { value: "3", label: "Metode check-in" },
                  { value: "CSV", label: "Format laporan" },
                ].map((row) => (
                  <div
                    key={row.label}
                    className="rounded-xl bg-parchment px-4 py-3.5"
                  >
                    <dd className="font-heading text-[2rem] leading-none font-medium text-forest-ink">
                      {row.value}
                    </dd>
                    <dt className="mt-1.5 text-xs leading-snug text-lichen-gray">
                      {row.label}
                    </dt>
                  </div>
                ))}
              </dl>
            </div>
          </div>
        </section>

        {/* ---------------------------------------------------------------- */}
        {/* TESTIMONIALS                                                      */}
        {/* ---------------------------------------------------------------- */}
        <section
          id="testimoni"
          className="scroll-mt-24 overflow-hidden border-y border-line bg-parchment py-20 md:py-24"
        >
          <div className="mx-auto max-w-[1200px] px-5">
            <div className="grid grid-cols-1 gap-6 lg:grid-cols-[1fr_0.8fr] lg:items-end">
              <div>
                <SectionPill>Testimoni</SectionPill>
                <h2 className="mt-5 max-w-2xl font-heading text-4xl leading-[1] font-medium tracking-[-0.024em] text-balance text-forest-ink md:text-[47px]">
                  Dari panitia yang sudah melewatinya.
                </h2>
              </div>
              <p className="max-w-md text-[17px] leading-[1.35] text-lichen-gray lg:justify-self-end">
                Pengalaman dari pemerintah daerah, kampus, dan korporasi yang
                menggelar acara rutin.
              </p>
            </div>
          </div>

          <div className="mt-12 space-y-4">
            <TestimonialRail
              items={TESTIMONIALS.slice(0, 4)}
              duration="46s"
            />
            <TestimonialRail
              items={TESTIMONIALS.slice(4)}
              duration="54s"
              reverse
            />
          </div>
        </section>

        {/* ---------------------------------------------------------------- */}
        {/* FAQ                                                               */}
        {/* ---------------------------------------------------------------- */}
        <section
          id="faq"
          className="scroll-mt-24 px-5 py-20 md:py-24"
        >
          <div className="mx-auto grid max-w-[1200px] grid-cols-1 gap-10 lg:grid-cols-[0.8fr_1.2fr] lg:items-start">
            <div className="lg:sticky lg:top-28">
              <SectionPill>Pertanyaan umum</SectionPill>
              <h2 className="mt-5 font-heading text-4xl leading-[1] font-medium tracking-[-0.024em] text-forest-ink md:text-[47px]">
                Hal yang paling sering ditanyakan panitia.
              </h2>
              <p className="mt-4 max-w-sm text-[17px] leading-[1.35] text-lichen-gray">
                Belum menemukan jawabannya? Mulai dari ruang kerja instansi
                Anda dan susun event pertama.
              </p>
              <Link
                href="/signup"
                className="mt-6 inline-flex items-center gap-1.5 text-sm font-medium text-forest-ink underline-offset-4 hover:underline"
              >
                Buat ruang kerja instansi
                <ArrowUpRight className="size-4" />
              </Link>
            </div>

            <FaqAccordion items={FAQS} />
          </div>
        </section>

        {/* ---------------------------------------------------------------- */}
        {/* INTEGRATIONS / FINAL CTA                                          */}
        {/* ---------------------------------------------------------------- */}
        <section className="px-5 pb-20">
          <div
            className="relative mx-auto max-w-[1200px] overflow-hidden rounded-[29px] px-6 py-16 text-center shadow-paper md:px-12"
            style={{
              background:
                "linear-gradient(135deg, #0b3b2e 0%, #003d3d 46%, #001f1f 100%)",
            }}
          >
            <h2 className="mx-auto max-w-2xl font-heading text-4xl leading-[1] font-medium tracking-[-0.024em] text-white text-balance md:text-[47px]">
              Siap menggelar acara berikutnya tanpa kuota terlampaui?
            </h2>
            <p className="mx-auto mt-4 max-w-xl text-[17px] leading-[1.35] text-white/75">
              Buat ruang kerja instansi, publikasikan event pertama, dan biarkan
              sistem menjaga kapasitas serta rekap kehadiran Anda.
            </p>

            <div className="mt-8 flex flex-wrap items-center justify-center gap-3">
              <Link
                href="/signup"
                className="inline-flex h-11 items-center gap-2 rounded-full bg-forest-ink px-6 text-sm font-medium text-white transition-colors hover:bg-deep-forest"
              >
                Mulai buat event
                <ArrowRight className="size-4" />
              </Link>
              <Link
                href="/events"
                className="inline-flex h-11 items-center gap-2 rounded-full border-[1.5px] border-white/70 px-6 text-sm font-medium text-white transition-colors hover:bg-white/10"
              >
                <CalendarRange className="size-4" />
                Lihat semua event
              </Link>
            </div>
          </div>
        </section>
      </main>

      <SiteFooter />
    </div>
  );
}

/* -------------------------------------------------------------------------- */
/*  HERO GUARANTEE PANEL                                                      */
/*  The single halo gradient on the page. Instead of a fake dashboard, the     */
/*  panel highlights real service guarantees in plain language, each on its   */
/*  own pastel tile like a specimen tray.                                     */
/* -------------------------------------------------------------------------- */

function HeroGuaranteePanel() {
  return (
    <div className="halo-gradient relative mt-12 overflow-hidden rounded-[29px] p-3 shadow-paper md:mt-16 md:p-6">
      <div className="rounded-[22px] bg-paper-white p-4 shadow-paper md:p-6">
        <div className="flex flex-wrap items-start justify-between gap-3 border-b border-line pb-4">
          <div className="max-w-xl">
            <p className="label-caps text-mist">Sudah termasuk</p>
            <p className="mt-1.5 font-heading text-[22px] leading-[1.2] font-medium text-forest-ink">
              Enam hal yang biasanya dicari panitia.
            </p>
          </div>
        </div>

        <div className="mt-4 grid gap-2.5 sm:grid-cols-2 lg:grid-cols-3">
          {GUARANTEES.map((item) => (
            <div key={item.title} className={cn("rounded-xl p-4", item.tone)}>
              <span className="flex size-8 items-center justify-center rounded-full bg-paper-white text-forest-ink shadow-paper">
                <item.icon className="size-4" />
              </span>
              <p className="mt-3 text-sm font-medium text-forest-ink">
                {item.title}
              </p>
              <p className="mt-1 text-xs leading-relaxed text-lichen-gray">
                {item.description}
              </p>
            </div>
          ))}
        </div>

        <div className="mt-3 flex flex-wrap items-center gap-x-5 gap-y-2 rounded-xl bg-parchment px-4 py-3">
          {GUARANTEE_FOOTNOTES.map((note) => (
            <span
              key={note}
              className="inline-flex items-center gap-1.5 text-xs text-stone"
            >
              <Check className="size-3.5 text-deep-forest" />
              {note}
            </span>
          ))}
        </div>
      </div>
    </div>
  );
}

/* -------------------------------------------------------------------------- */
/*  TESTIMONIAL RAILS                                                         */
/*  Two duplicated rails moving in opposite directions. Hovering pauses the    */
/*  rail, and reduced-motion users get a plain wrapped list instead.           */
/* -------------------------------------------------------------------------- */

function TestimonialRail({
  items,
  duration,
  reverse = false,
}: {
  items: readonly Testimonial[];
  duration: string;
  reverse?: boolean;
}) {
  return (
    <div className="marquee-mask relative overflow-hidden py-1 motion-reduce:overflow-visible motion-reduce:[mask-image:none]">
      <div
        style={{ animationDuration: duration }}
        className={cn(
          "flex w-max hover:[animation-play-state:paused] motion-reduce:w-full motion-reduce:flex-wrap motion-reduce:animate-none",
          reverse ? "animate-marquee-reverse" : "animate-marquee",
        )}
      >
        {[0, 1].map((copy) => (
          <ul
            key={copy}
            aria-hidden={copy === 1}
            className={cn(
              "flex shrink-0 gap-4 pr-4 motion-reduce:w-full motion-reduce:flex-wrap motion-reduce:justify-center motion-reduce:px-5",
              copy === 1 && "motion-reduce:hidden",
            )}
          >
            {items.map((item) => (
              <TestimonialCard key={`${copy}-${item.name}`} item={item} />
            ))}
          </ul>
        ))}
      </div>
    </div>
  );
}

function TestimonialCard({ item }: { item: Testimonial }) {
  return (
    <li className="w-[19rem] shrink-0 sm:w-[21.5rem]">
      <figure className="flex h-full flex-col rounded-xl bg-lavender-surface p-6 shadow-paper">
        <span
          aria-hidden="true"
          className="font-heading text-[47px] leading-[0.7] text-forest-ink/25"
        >
          “
        </span>
        <blockquote className="mt-2 text-sm leading-relaxed text-forest-ink">
          {item.quote}
        </blockquote>
        <figcaption className="mt-auto flex items-center gap-3 border-t border-forest-ink/10 pt-4">
          <span className="flex size-10 shrink-0 items-center justify-center rounded-full bg-paper-white text-xs font-medium text-forest-ink">
            {item.initials}
          </span>
          <div className="min-w-0">
            <p className="truncate text-sm font-medium text-forest-ink">
              {item.name}
            </p>
            <p className="truncate text-xs text-lichen-gray">
              {item.role} · {item.org}
            </p>
          </div>
        </figcaption>
      </figure>
    </li>
  );
}

/* -------------------------------------------------------------------------- */
/*  FLOW MOCKS                                                                */
/*  Pure markup illustrations so the visuals stay crisp, themeable, and cheap  */
/*  to render. Each mock is a paper-white product surface on a pastel card.    */
/* -------------------------------------------------------------------------- */

function renderFlowMock(step: string) {
  switch (step) {
    case "01":
      return (
        <div className="rounded-xl bg-paper-white p-4 shadow-paper">
          <div className="flex items-center justify-between">
            <span className="label-caps text-mist">Event baru</span>
            <span className="rounded-full bg-lime-surface px-2 py-0.5 text-[10px] font-medium text-deep-forest uppercase">
              Draft
            </span>
          </div>
          <div className="mt-3 space-y-2">
            <MockField label="Judul" value="Nama acara Anda" />
            <div className="grid grid-cols-2 gap-2">
              <MockField label="Kuota" value="500 kursi" />
              <MockField label="Jenis" value="Hybrid" />
            </div>
            <MockField label="Jadwal" value="20 Nov 2026 · 09.00 WIB" />
          </div>
        </div>
      );

    case "02":
      return (
        <div className="rounded-xl bg-paper-white p-4 shadow-paper">
          <p className="label-caps text-mist">Tautan publik</p>
          <div className="mt-3 flex items-center gap-2 rounded-lg bg-parchment px-3 py-2.5">
            <Link2 className="size-4 shrink-0 text-deep-forest" />
            <span className="min-w-0 flex-1 truncate font-mono text-xs text-lichen-gray">
              atmacara.id/instansi-anda/nama-acara
            </span>
            <span className="rounded-full bg-meadow px-2 py-1 text-[10px] font-medium text-forest-ink">
              Salin
            </span>
          </div>
          <div className="mt-3 flex flex-wrap gap-2 text-xs">
            <span className="rounded-full bg-parchment px-2.5 py-1 text-lichen-gray">
              412 terdaftar
            </span>
            <span className="rounded-full bg-parchment px-2.5 py-1 text-lichen-gray">
              88 kursi tersisa
            </span>
            <span className="rounded-full bg-sage-glow px-2.5 py-1 text-deep-forest">
              Pendaftaran dibuka
            </span>
          </div>
        </div>
      );

    case "03":
      return (
        <div className="rounded-xl bg-paper-white p-4 shadow-paper">
          <div className="flex items-center justify-between">
            <p className="label-caps text-mist">Check-in</p>
            <span className="rounded-full bg-parchment px-2 py-0.5 text-[10px] text-stone">
              Pintu A
            </span>
          </div>
          <div className="mt-3 flex items-center gap-3">
            <div className="relative flex size-14 items-center justify-center rounded-xl border-2 border-dashed border-deep-forest/40 bg-parchment">
              <QrCode className="size-7 text-deep-forest" />
            </div>
            <div className="min-w-0 flex-1 rounded-lg bg-meadow px-3 py-2">
              <p className="flex items-center gap-1.5 text-xs font-medium text-deep-forest">
                <CheckCircle2 className="size-3.5" />
                EVT-8F2K · Hadir
              </p>
              <p className="mt-0.5 truncate text-[10px] text-deep-forest/70">
                Input manual · 08.41 WIB
              </p>
            </div>
          </div>
          <div className="mt-3 h-1.5 w-full overflow-hidden rounded-full bg-parchment">
            <div className="h-full w-[72%] rounded-full bg-deep-forest" />
          </div>
          <p className="mt-1.5 label-caps text-mist">312 / 432 peserta hadir</p>
        </div>
      );

    default:
      return (
        <div className="rounded-xl bg-paper-white p-4 shadow-paper">
          <div className="flex items-center justify-between">
            <p className="label-caps text-mist">Sertifikat</p>
            <span className="inline-flex items-center gap-1 rounded-full bg-lavender-surface px-2 py-0.5 text-[10px] font-medium text-iris uppercase">
              <Sparkles className="size-3" />
              PDF
            </span>
          </div>
          <div className="mt-3 rounded-lg bg-parchment p-4">
            <div className="mx-auto h-1 w-10 rounded-full bg-deep-forest/40" />
            <p className="mt-3 text-center font-heading text-sm font-medium text-forest-ink">
              Sertifikat Kehadiran
            </p>
            <p className="mt-1 text-center text-[10px] text-stone">
              Nama acara Anda
            </p>
            <div className="mt-3 space-y-1.5">
              <div className="mx-auto h-1.5 w-4/5 rounded-full bg-paper-white" />
              <div className="mx-auto h-1.5 w-3/5 rounded-full bg-paper-white" />
            </div>
            <div className="mt-3 flex items-center justify-between">
              <span className="label-caps text-mist">Verified</span>
              <FileSpreadsheet className="size-4 text-deep-forest" />
            </div>
          </div>
        </div>
      );
  }
}

function MockField({ label, value }: { label: string; value: string }) {
  return (
    <div className="rounded-lg bg-parchment px-2.5 py-1.5">
      <p className="label-caps text-mist">{label}</p>
      <p className="truncate text-xs text-slate">{value}</p>
    </div>
  );
}
