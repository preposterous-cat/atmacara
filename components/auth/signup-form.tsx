"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState, type FormEvent } from "react";
import {
  ArrowRight,
  Building2,
  Check,
  CircleCheck,
  Loader2,
  Mail,
  UserRound,
} from "lucide-react";
import { toast } from "sonner";

import { signInWithGoogle } from "@/actions/auth";
import { signUpWithTenantAction } from "@/actions/onboarding";
import {
  AUTH_FIELD_CLASS,
  AuthDivider,
  AuthError,
  AuthLogo,
  GoogleGlyph,
  SocialButton,
} from "@/components/auth/auth-ui";
import { PasswordInput } from "@/components/auth/password-input";
import { Button, buttonVariants } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { cn } from "@/lib/utils";

const MIN_PASSWORD_LENGTH = 8;

const STRENGTH_LABELS = ["", "Lemah", "Cukup", "Kuat", "Sangat kuat"] as const;

/** Four-step heuristic mirrored by the segmented meter in the form. */
function passwordScore(password: string): number {
  if (!password) return 0;

  let score = 0;
  if (password.length >= MIN_PASSWORD_LENGTH) score += 1;
  if (password.length >= 12) score += 1;
  if (/[a-z]/.test(password) && /[A-Z]/.test(password)) score += 1;
  if (/\d/.test(password) && /[^A-Za-z0-9]/.test(password)) score += 1;

  return Math.min(4, score);
}

/**
 * Self-service signup. Creating the account also creates the tenant
 * (institution) and an OWNER membership, so a successful submit lands the user
 * on a working dashboard.
 */
export function SignupForm({
  inviteToken,
  invitationEmail,
  invitationTenantName,
}: {
  inviteToken?: string;
  invitationEmail?: string;
  invitationTenantName?: string;
}) {
  const router = useRouter();

  const [name, setName] = useState("");
  const [organizationName, setOrganizationName] = useState("");
  const [email, setEmail] = useState(invitationEmail ?? "");
  const [password, setPassword] = useState("");
  const [agreed, setAgreed] = useState(false);

  const [error, setError] = useState<string | null>(null);
  const [confirmation, setConfirmation] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [isGoogleLoading, setIsGoogleLoading] = useState(false);
  const [confirmationHref, setConfirmationHref] = useState("/login");

  const strength = passwordScore(password);
  const strengthLabel = password
    ? STRENGTH_LABELS[strength]
    : "Minimal 8 karakter";

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError(null);

    if (name.trim().length < 2) {
      setError("Nama minimal 2 karakter.");
      return;
    }

    if (!inviteToken && organizationName.trim().length < 2) {
      setError("Nama instansi minimal 2 karakter.");
      return;
    }

    if (password.length < MIN_PASSWORD_LENGTH) {
      setError(`Password minimal ${MIN_PASSWORD_LENGTH} karakter.`);
      return;
    }

    if (!agreed) {
      setError(
        "Setujui Ketentuan Layanan dan Kebijakan Privasi untuk melanjutkan.",
      );
      return;
    }

    setIsSubmitting(true);

    try {
      const result = await signUpWithTenantAction({
        name,
        organizationName: inviteToken ? undefined : organizationName,
        email,
        password,
        inviteToken,
      });

      if (!result.ok) {
        setError(result.error);
        toast.error(result.error);
        return;
      }

      if (result.needsEmailConfirmation) {
        setConfirmationHref(
          inviteToken ? `/invite/${encodeURIComponent(inviteToken)}` : "/login",
        );
        setConfirmation(
          result.message ??
            "Pendaftaran berhasil. Silakan cek email Anda untuk mengonfirmasi akun.",
        );
        return;
      }

      toast.success(
        inviteToken
          ? "Akun berhasil dibuat dan undangan diterima."
          : "Akun dan instansi berhasil dibuat.",
      );
      router.replace("/dashboard");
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
      const result = await signInWithGoogle();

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

  if (confirmation) {
    return (
      <div>
        <AuthLogo />

        <h1 className="mt-8 font-heading text-[34px] leading-[1.05] font-medium tracking-[-0.03em] text-forest-ink">
          Periksa email Anda
        </h1>
        <p className="mt-3 text-[15px] leading-relaxed text-lichen-gray">
          {inviteToken
            ? "Satu langkah lagi sebelum Anda bergabung ke ruang kerja yang mengundang Anda."
            : "Satu langkah lagi sebelum ruang kerja Anda aktif."}
        </p>

        <div className="mt-8 rounded-2xl border border-line bg-mint-surface/60 p-5">
          <p className="flex items-center gap-2 text-sm font-medium text-forest-ink">
            <CircleCheck className="size-4 text-deep-forest" />
            Pendaftaran hampir selesai
          </p>
          <p className="mt-2 text-sm leading-relaxed text-lichen-gray">
            {confirmation}
          </p>
        </div>

        <Link
          href={confirmationHref}
          className={cn(
            buttonVariants({ variant: "outline" }),
            "mt-6 h-12 w-full rounded-xl",
          )}
        >
          Kembali ke halaman masuk
        </Link>

        <p className="mt-7 text-center text-xs text-mist">
          <Link href="/" className="transition-colors hover:text-forest-ink">
            Kembali ke beranda
          </Link>
        </p>
      </div>
    );
  }

  return (
    <div>
      <AuthLogo />

      <h1 className="mt-8 font-heading text-[34px] leading-[1.05] font-medium tracking-[-0.03em] text-forest-ink">
        {inviteToken ? "Buat akun untuk bergabung" : "Buat akun penyelenggara"}
      </h1>
      <p className="mt-3 text-[15px] leading-relaxed text-lichen-gray">
        {inviteToken
          ? `Akun Anda akan bergabung ke ${invitationTenantName ? `ruang kerja ${invitationTenantName}` : "ruang kerja yang mengundang Anda"}.`
          : "Satu ruang kerja untuk seluruh event instansi Anda."}
      </p>

      <div className="mt-8">
        {!inviteToken ? (
          <>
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
            <AuthDivider>atau daftar dengan email</AuthDivider>
          </>
        ) : null}

        <form onSubmit={handleSubmit} className="space-y-5" noValidate>
          {error ? (
            <div className="space-y-2">
              <AuthError title="Pendaftaran gagal">{error}</AuthError>
              {inviteToken && error.startsWith("Email ini sudah terdaftar") ? (
                <Link
                  href={`/login?next=${encodeURIComponent(`/invite/${inviteToken}`)}`}
                  className="inline-flex text-sm font-medium text-deep-teal underline underline-offset-2"
                >
                  Masuk untuk menerima undangan
                </Link>
              ) : null}
            </div>
          ) : null}

          <div className="space-y-2">
            <Label
              htmlFor="signup-name"
              className="text-sm font-medium text-slate-800"
            >
              Nama lengkap
            </Label>
            <div className="relative">
              <UserRound className="pointer-events-none absolute top-1/2 left-3.5 size-[18px] -translate-y-1/2 text-mist" />
              <Input
                id="signup-name"
                autoComplete="name"
                placeholder="Nama Anda"
                value={name}
                onChange={(event) => setName(event.target.value)}
                disabled={isBusy}
                maxLength={160}
                required
                className={AUTH_FIELD_CLASS}
              />
            </div>
          </div>

          {!inviteToken ? (
            <div className="space-y-2">
              <Label
                htmlFor="signup-organization"
                className="text-sm font-medium text-slate-800"
              >
                Nama instansi
              </Label>
              <div className="relative">
                <Building2 className="pointer-events-none absolute top-1/2 left-3.5 size-[18px] -translate-y-1/2 text-mist" />
                <Input
                  id="signup-organization"
                  autoComplete="organization"
                  placeholder="Contoh: Dinas Pendidikan Kota Bandung"
                  value={organizationName}
                  onChange={(event) => setOrganizationName(event.target.value)}
                  disabled={isBusy}
                  maxLength={160}
                  required
                  className={AUTH_FIELD_CLASS}
                />
              </div>
              <p className="text-xs leading-relaxed text-mist">
                Dipakai sebagai nama ruang kerja dan bisa diubah nanti.
              </p>
            </div>
          ) : null}

          <div className="space-y-2">
            <Label
              htmlFor="signup-email"
              className="text-sm font-medium text-slate-800"
            >
              {inviteToken ? "Email undangan" : "Email"}
            </Label>
            <div className="relative">
              <Mail className="pointer-events-none absolute top-1/2 left-3.5 size-[18px] -translate-y-1/2 text-mist" />
              <Input
                id="signup-email"
                type="email"
                autoComplete="email"
                placeholder="nama@instansi.go.id"
                value={email}
                onChange={(event) => setEmail(event.target.value)}
                disabled={isBusy}
                readOnly={Boolean(inviteToken && invitationEmail)}
                maxLength={254}
                required
                className={AUTH_FIELD_CLASS}
              />
            </div>
            {inviteToken && invitationEmail ? (
              <p className="text-xs leading-relaxed text-mist">
                Email ini berasal dari undangan dan tidak dapat diubah.
              </p>
            ) : null}
          </div>

          <div className="space-y-2">
            <Label
              htmlFor="signup-password"
              className="text-sm font-medium text-slate-800"
            >
              Password
            </Label>
            <PasswordInput
              id="signup-password"
              autoComplete="new-password"
              placeholder="Minimal 8 karakter"
              value={password}
              onChange={setPassword}
              disabled={isBusy}
              minLength={MIN_PASSWORD_LENGTH}
              maxLength={72}
            />

            <div
              role="status"
              aria-live="polite"
              className="mt-2.5 flex items-center gap-3"
            >
              <div aria-hidden className="grid flex-1 grid-cols-4 gap-1.5">
                {[0, 1, 2, 3].map((index) => (
                  <span
                    key={index}
                    className={cn(
                      "h-1 rounded-full transition-colors",
                      index >= strength
                        ? "bg-line"
                        : index < 2
                          ? "bg-deep-forest"
                          : "bg-meadow",
                    )}
                  />
                ))}
              </div>
              <span
                className={cn(
                  "text-xs font-medium",
                  strength >= 3 ? "text-deep-forest" : "text-lichen-gray",
                )}
              >
                {strengthLabel}
              </span>
            </div>
          </div>

          <label
            htmlFor="signup-terms"
            className="flex items-start gap-3 text-[13px] leading-relaxed text-lichen-gray"
          >
            <span className="relative mt-0.5 flex size-[18px] shrink-0">
              <input
                id="signup-terms"
                type="checkbox"
                checked={agreed}
                onChange={(event) => setAgreed(event.target.checked)}
                disabled={isBusy}
                className="peer size-[18px] appearance-none rounded-[5px] border border-forest-ink/25 bg-paper-white transition-colors checked:border-forest-ink checked:bg-forest-ink focus-visible:ring-4 focus-visible:ring-forest-ink/10 focus-visible:outline-none disabled:opacity-60"
              />
              <Check className="pointer-events-none absolute inset-0 m-auto size-3 text-white opacity-0 transition-opacity peer-checked:opacity-100" />
            </span>
            <span>
              Saya menyetujui{" "}
              <Link
                href="/legal/terms"
                className="font-medium text-forest-ink underline decoration-forest-ink/40 decoration-2 underline-offset-2 transition-colors hover:decoration-forest-ink"
              >
                Ketentuan Layanan
              </Link>{" "}
              dan{" "}
              <Link
                href="/legal/privacy"
                className="font-medium text-forest-ink underline decoration-forest-ink/40 decoration-2 underline-offset-2 transition-colors hover:decoration-forest-ink"
              >
                Kebijakan Privasi
              </Link>
              .
            </span>
          </label>

          <Button
            type="submit"
            disabled={isBusy}
            className={cn(
              "group h-12 w-full rounded-xl text-[15px] font-medium",
              "shadow-[0_14px_30px_-14px_rgba(0,31,31,0.55)] transition-all",
              "hover:-translate-y-px hover:shadow-[0_18px_36px_-14px_rgba(0,31,31,0.6)]",
            )}
          >
            {isSubmitting ? "Menyiapkan akun..." : "Buat akun"}
            {isSubmitting ? (
              <Loader2 className="size-4 animate-spin" />
            ) : (
              <ArrowRight className="size-4 transition-transform group-hover:translate-x-0.5" />
            )}
          </Button>
        </form>
      </div>

      <p className="mt-7 text-center text-sm text-lichen-gray">
        Sudah punya akun?{" "}
        <Link
          href="/login"
          className="font-medium text-forest-ink underline decoration-forest-ink/40 decoration-2 underline-offset-4 transition-colors hover:decoration-forest-ink"
        >
          Masuk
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
