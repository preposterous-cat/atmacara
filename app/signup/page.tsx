import type { Metadata } from "next";
import Link from "next/link";

import { SignupForm } from "@/components/auth/signup-form";

export const metadata: Metadata = {
  title: "Daftar",
};

export default function SignupPage() {
  return (
    <div className="flex min-h-screen flex-col items-center justify-center gap-4 bg-muted/30 p-4">
      <div className="w-full max-w-md">
        <SignupForm />
        <p className="mt-4 text-center text-xs text-muted-foreground">
          <Link href="/" className="hover:underline">
            Kembali ke beranda
          </Link>
        </p>
      </div>
    </div>
  );
}
