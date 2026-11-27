import type { Metadata } from "next";
import { DM_Sans } from "next/font/google";
import "./globals.css";

import { Toaster } from "@/components/ui/sonner";

// Single typeface for the whole product. Lattice calls for Matter; DM Sans is
// the closest open substitute with the same warm geometric character.
const dmSans = DM_Sans({
  variable: "--font-dm-sans",
  subsets: ["latin"],
  weight: ["400", "500", "600", "700"],
  display: "swap",
});

export const metadata: Metadata = {
  title: {
    default: "Atmacara | Platform Manajemen Event Instansi & Korporasi",
    template: "%s | Atmacara",
  },
  description:
    "Platform manajemen webinar, konferensi, dan acara organisasi: kuota terjaga otomatis, tiket QR, sertifikat digital, dan laporan siap unduh untuk instansi, kampus, maupun korporasi.",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html
      lang="id"
      data-scroll-behavior="smooth"
      className={`${dmSans.variable} h-full antialiased`}
    >
      <body className="flex min-h-full flex-col">
        {children}
        <Toaster />
      </body>
    </html>
  );
}
