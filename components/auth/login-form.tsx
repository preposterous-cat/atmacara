"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState, type FormEvent } from "react";
import { ArrowRight, Loader2, Mail } from "lucide-react";
import { toast } from "sonner";

import {
  signInWithEmail,
  signInWithGoogle,
} from "@/actions/auth";
import {
  AUTH_FIELD_CLASS,
  AuthDivider,
  AuthError,
  AuthLogo,
  GoogleGlyph,
  SocialButton,
} from "@/components/auth/auth-ui";
import { PasswordInput } from "@/components/auth/password-input";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { cn } from "@/lib/utils";

export function LoginForm({ nextPath }: { nextPath: string }) {
  const router = useRouter();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [isGoogleLoading, setIsGoogleLoading] = useState(false);

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError(null);
    setIsSubmitting(true);

    try {
      const result = await signInWithEmail(email, password);

      if (!result.ok) {
        setError(result.error);
        toast.error(result.error);
        return;
      }

      toast.success("Berhasil masuk.");
      router.replace(nextPath);
      router.refresh();
    } catch {
      const message =
        "Tidak dapat menghubungi server. Periksa koneksi Anda lalu coba lagi.";
      setError(message);
      toast.error(message);
    } finally {
      setIsSubmitting(false);
    }
  }

  async function handleGoogle() {
    setError(null);
    setIsGoogleLoading(true);

    try {
      const result = await signInWithGoogle(nextPath);

      if (!result.ok) {
        setError(result.error);
        toast.error(result.error);
      }
    } catch {
      const message =
        "Tidak dapat memulai login Google. Periksa koneksi Anda lalu coba lagi.";
      setError(message);
      toast.error(message);
    } finally {
      setIsGoogleLoading(false);
    }
  }

  const isBusy = isSubmitting || isGoogleLoading;

  return (
    <div>
      <AuthLogo />

      <h1 className="mt-8 font-heading text-[34px] leading-[1.05] font-medium tracking-[-0.03em] text-forest-ink">
        Masuk ke ruang kerja
      </h1>
      <p className="mt-3 text-[15px] leading-relaxed text-lichen-gray">
        Kelola event, peserta, dan tiket dalam satu ruang kerja.
      </p>

      <div className="mt-8">
        <SocialButton
          label="Google"
          glyph={
            isGoogleLoading ? (
              <Loader2 className="size-[18px] animate-spin" />
            ) : (
              <GoogleGlyph className="size-[18px]" />
            )
          }
          isLoading={isGoogleLoading}
          disabled={isBusy}
          onClick={handleGoogle}
        />

        <AuthDivider>atau masuk dengan email</AuthDivider>

        <form onSubmit={handleSubmit} className="space-y-5" noValidate>
          {error ? <AuthError title="Gagal masuk">{error}</AuthError> : null}

          <div className="space-y-2">
            <Label
              htmlFor="login-email"
              className="text-sm font-medium text-slate-800"
            >
              Email
            </Label>
            <div className="relative">
              <Mail className="pointer-events-none absolute top-1/2 left-3.5 size-[18px] -translate-y-1/2 text-mist" />
              <Input
                id="login-email"
                type="email"
                autoComplete="email"
                placeholder="nama@instansi.com"
                value={email}
                onChange={(event) => setEmail(event.target.value)}
                disabled={isBusy}
                required
                className={AUTH_FIELD_CLASS}
              />
            </div>
          </div>

          <div className="space-y-2">
            <Label
              htmlFor="login-password"
              className="text-sm font-medium text-slate-800"
            >
              Password
            </Label>
            <PasswordInput
              id="login-password"
              autoComplete="current-password"
              placeholder="Masukkan password Anda"
              value={password}
              onChange={setPassword}
              disabled={isBusy}
            />
          </div>

          <Button
            type="submit"
            disabled={isBusy}
            className={cn(
              "group h-12 w-full rounded-xl text-[15px] font-medium",
              "shadow-[0_14px_30px_-14px_rgba(0,31,31,0.55)] transition-all",
              "hover:-translate-y-px hover:shadow-[0_18px_36px_-14px_rgba(0,31,31,0.6)]",
            )}
          >
            {isSubmitting ? "Memproses..." : "Masuk"}
            {isSubmitting ? (
              <Loader2 className="size-4 animate-spin" />
            ) : (
              <ArrowRight className="size-4 transition-transform group-hover:translate-x-0.5" />
            )}
          </Button>
        </form>
      </div>

      <p className="mt-7 text-center text-sm text-lichen-gray">
        Belum punya akun?{" "}
          <Link
          href={nextPath.startsWith("/invite/") ? `/signup?invite=${encodeURIComponent(nextPath.slice("/invite/".length))}` : "/signup"}
          className="font-medium text-forest-ink underline decoration-forest-ink/40 decoration-2 underline-offset-4 transition-colors hover:decoration-forest-ink"
        >
          Buat akun
        </Link>
      </p>

      <p className="mt-3 text-center text-xs text-mist">
        <Link href="/" className="transition-colors hover:text-forest-ink">
          Kembali ke beranda
        </Link>
      </p>
    </div>
  );
}
