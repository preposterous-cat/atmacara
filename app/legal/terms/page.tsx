import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "Ketentuan Layanan",
};

const SECTIONS = [
  {
    title: "Akun dan ruang kerja",
    body: [
      "Setiap akun organizer terhubung ke satu ruang kerja instansi. Pemilik ruang kerja bertanggung jawab atas undangan anggota, peran, dan akses yang diberikan.",
      "Jaga kerahasiaan kredensial akun Anda. Beri tahu tim Atmacara jika ada akses yang tidak Anda kenali.",
    ],
  },
  {
    title: "Konten dan data event",
    body: [
      "Penyelenggara bertanggung jawab atas kebenaran informasi event, termasuk jadwal, lokasi, harga, kuota, dan materi yang dipublikasikan.",
      "Atmacara menyediakan alat untuk mengelola pendaftaran, tiket, kehadiran, sertifikat, dan laporan. Keputusan operasional tetap berada pada penyelenggara.",
    ],
  },
  {
    title: "Pendaftaran dan pembayaran",
    body: [
      "Status pendaftaran mengikuti pengaturan event, termasuk persetujuan peserta dan daftar tunggu.",
      "Pembayaran tiket diproses melalui penyedia pembayaran yang tersedia. Ketentuan biaya dan pengembalian dana ditetapkan oleh penyelenggara event.",
    ],
  },
  {
    title: "Penggunaan yang wajar",
    body: [
      "Layanan tidak boleh digunakan untuk penipuan, spam, penyebaran konten melanggar hukum, atau upaya mengakses data instansi lain.",
      "Kami dapat membatasi akses jika ditemukan penyalahgunaan yang membahayakan pengguna lain atau layanan.",
    ],
  },
  {
    title: "Ketersediaan dan perubahan",
    body: [
      "Fitur dapat diperbarui dari waktu ke waktu agar lebih aman dan berguna. Pemeliharaan terjadwal akan diinformasikan melalui kanal resmi.",
    ],
  },
  {
    title: "Kontak",
    body: [
      "Pertanyaan tentang ketentuan ini dapat disampaikan melalui kanal dukungan yang tercantum di halaman utama Atmacara.",
    ],
  },
] as const;

export default function TermsPage() {
  return (
    <div className="space-y-8">
      <header className="space-y-3 border-b border-line pb-6">
        <p className="label-caps text-mist">Dokumen layanan</p>
        <h1 className="font-heading text-3xl font-medium tracking-[-0.024em] text-forest-ink md:text-[47px] md:leading-[1]">
          Ketentuan Layanan
        </h1>
        <p className="max-w-2xl text-sm leading-relaxed text-lichen-gray">
          Ringkasan aturan penggunaan Atmacara untuk penyelenggara, panitia, dan
          peserta event.
        </p>
        <p className="text-xs text-mist">Terakhir diperbarui: 18 November 2026</p>
      </header>

      <div className="space-y-7">
        {SECTIONS.map((section, index) => (
          <section key={section.title} className="space-y-2">
            <h2 className="font-heading text-lg font-medium text-forest-ink">
              {index + 1}. {section.title}
            </h2>
            {section.body.map((paragraph) => (
              <p
                key={paragraph}
                className="text-sm leading-relaxed text-lichen-gray"
              >
                {paragraph}
              </p>
            ))}
          </section>
        ))}
      </div>
    </div>
  );
}
