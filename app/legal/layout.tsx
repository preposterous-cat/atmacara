import Link from "next/link";
import type { ReactNode } from "react";
import { ArrowLeft } from "lucide-react";

import { PetalMark } from "@/components/site/brand-mark";
import { SiteFooter } from "@/components/site/site-footer";

export default function LegalLayout({ children }: { children: ReactNode }) {
  return (
    <div className="flex min-h-screen flex-col bg-parchment">
      <header className="border-b border-line bg-parchment/85 backdrop-blur-md">
        <div className="mx-auto flex h-16 w-full max-w-[900px] items-center justify-between gap-4 px-5">
          <Link href="/" className="flex items-center gap-2.5">
            <PetalMark className="size-8" />
            <span className="font-heading text-lg font-medium tracking-tight text-forest-ink">
              atmacara
            </span>
          </Link>

          <Link
            href="/signup"
            className="inline-flex items-center gap-1.5 text-sm font-medium text-lichen-gray transition-colors hover:text-forest-ink"
          >
            <ArrowLeft className="size-4" />
            Kembali ke pendaftaran
          </Link>
        </div>
      </header>

      <main className="mx-auto w-full max-w-[900px] flex-1 px-5 py-12">
        <article className="rounded-[29px] bg-paper-white p-6 shadow-paper md:p-10">
          {children}
        </article>
      </main>

      <SiteFooter />
    </div>
  );
}
