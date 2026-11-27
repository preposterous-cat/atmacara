import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "Kebijakan Privasi",
};

const SECTIONS = [
  {
    title: "Data yang dikumpulkan",
    body: [
      "Saat Anda membuat akun, kami menyimpan nama, email, nama instansi, dan peran Anda di ruang kerja.",
      "Penyelenggara juga dapat mengunggah data event dan peserta, seperti nama, kontak, status pendaftaran, kehadiran, dan hasil evaluasi.",
    ],
  },
  {
    title: "Cara data digunakan",
    body: [
      "Data dipakai untuk menjalankan akun, pendaftaran, tiket, check-in, sertifikat, dan laporan event.",
      "Kami juga menggunakan data terbatas untuk dukungan pengguna, keamanan, dan peningkatan keandalan layanan.",
    ],
  },
  {
    title: "Peran penyelenggara",
    body: [
      "Penyelenggara bertanggung jawab memastikan data peserta dikumpulkan dan digunakan sesuai aturan yang berlaku di instansinya.",
      "Anggota ruang kerja hanya dapat melihat data sesuai peran yang diberikan oleh pemilik ruang kerja.",
    ],
  },
  {
    title: "Penyimpanan dan keamanan",
    body: [
      "Akses data dibatasi berdasarkan peran. Koneksi ke layanan menggunakan enkripsi transportasi, dan ruang kerja antar instansi dipisahkan.",
      "Data disimpan selama akun dan ruang kerja aktif, atau sesuai kebutuhan operasional dan kewajiban yang berlaku.",
    ],
  },
  {
    title: "Berbagi data",
    body: [
      "Data dapat dibagikan kepada penyedia infrastruktur dan pembayaran sejauh diperlukan untuk menjalankan layanan.",
      "Kami tidak menjual data pribadi kepada pihak lain.",
    ],
  },
  {
    title: "Hak dan kontrol",
    body: [
      "Peserta dapat meminta akses, koreksi, atau penghapusan data melalui penyelenggara event yang bersangkutan.",
      "Pemilik ruang kerja dapat mengelola anggota, peran, dan data instansi dari dashboard.",
    ],
  },
  {
    title: "Kontak",
    body: [
      "Pertanyaan tentang kebijakan ini dapat disampaikan melalui kanal dukungan yang tercantum di halaman utama Atmacara.",
    ],
  },
] as const;

export default function PrivacyPage() {
  return (
    <div className="space-y-8">
      <header className="space-y-3 border-b border-line pb-6">
        <p className="label-caps text-mist">Dokumen layanan</p>
        <h1 className="font-heading text-3xl font-medium tracking-[-0.024em] text-forest-ink md:text-[47px] md:leading-[1]">
          Kebijakan Privasi
        </h1>
        <p className="max-w-2xl text-sm leading-relaxed text-lichen-gray">
          Ringkasan data yang diproses Atmacara dan cara kami menjaganya.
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
