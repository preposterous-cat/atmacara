"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState, type FormEvent } from "react";
import { CalendarDays, CircleCheck, Loader2, UserPlus } from "lucide-react";
import { toast } from "sonner";

import { signUpWithTenantAction } from "@/actions/onboarding";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Button, buttonVariants } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { cn } from "@/lib/utils";

const MIN_PASSWORD_LENGTH = 8;

/**
 * Self-service signup. Creating the account also creates the tenant
 * (institution) and an OWNER membership, so a successful submit lands the user
 * on a working dashboard.
 */
export function SignupForm() {
  const router = useRouter();

  const [name, setName] = useState("");
  const [organizationName, setOrganizationName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");

  const [error, setError] = useState<string | null>(null);
  const [confirmation, setConfirmation] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError(null);

    if (name.trim().length < 2) {
      setError("Nama minimal 2 karakter.");
      return;
    }

    if (organizationName.trim().length < 2) {
      setError("Nama instansi minimal 2 karakter.");
      return;
    }

    if (password.length < MIN_PASSWORD_LENGTH) {
      setError(`Password minimal ${MIN_PASSWORD_LENGTH} karakter.`);
      return;
    }

    setIsSubmitting(true);

    try {
      const result = await signUpWithTenantAction({
        name,
        organizationName,
        email,
        password,
      });

      if (!result.ok) {
        setError(result.error);
        toast.error(result.error);
        return;
      }

      if (result.needsEmailConfirmation) {
        setConfirmation(
          result.message ??
            "Pendaftaran berhasil. Silakan cek email Anda untuk mengonfirmasi akun.",
        );
        return;
      }

      toast.success("Akun dan instansi berhasil dibuat.");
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

  if (confirmation) {
    return (
      <Card>
        <CardHeader className="border-b">
          <div className="mb-2 flex items-center gap-2">
            <CalendarDays className="size-5 text-primary" />
            <span className="font-heading text-base font-semibold">
              Eventra
            </span>
          </div>
          <CardTitle>Periksa email Anda</CardTitle>
          <CardDescription>
            Satu langkah lagi sebelum dashboard aktif.
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-4 pt-4">
          <Alert>
            <CircleCheck className="size-4" />
            <AlertTitle>Pendaftaran hampir selesai</AlertTitle>
            <AlertDescription>{confirmation}</AlertDescription>
          </Alert>
          <Link
            href="/login"
            className={cn(buttonVariants({ variant: "outline" }), "w-full")}
          >
            Kembali ke halaman masuk
          </Link>
        </CardContent>
      </Card>
    );
  }

  return (
    <Card>
      <CardHeader className="border-b">
        <div className="mb-2 flex items-center gap-2">
          <CalendarDays className="size-5 text-primary" />
          <span className="font-heading text-base font-semibold">Eventra</span>
        </div>
        <CardTitle>Daftarkan instansi Anda</CardTitle>
        <CardDescription>
          Buat akun organizer dan ruang kerja instansi dalam satu langkah.
        </CardDescription>
      </CardHeader>

      <CardContent className="pt-4">
        <form onSubmit={handleSubmit} className="space-y-4" noValidate>
          {error ? (
            <Alert variant="destructive" aria-live="polite">
              <AlertTitle>Pendaftaran gagal</AlertTitle>
              <AlertDescription>{error}</AlertDescription>
            </Alert>
          ) : null}

          <div className="grid gap-2">
            <Label htmlFor="signup-name">Nama lengkap</Label>
            <Input
              id="signup-name"
              autoComplete="name"
              placeholder="Nama Anda"
              value={name}
              onChange={(event) => setName(event.target.value)}
              disabled={isSubmitting}
              maxLength={160}
              required
            />
          </div>

          <div className="grid gap-2">
            <Label htmlFor="signup-organization">Nama instansi / organisasi</Label>
            <Input
              id="signup-organization"
              autoComplete="organization"
              placeholder="Contoh: Dinas Pendidikan Kota Bandung"
              value={organizationName}
              onChange={(event) => setOrganizationName(event.target.value)}
              disabled={isSubmitting}
              maxLength={160}
              required
            />
            <p className="text-xs text-muted-foreground">
              Nama ini menjadi ruang kerja event Anda dan dapat diubah nanti.
            </p>
          </div>

          <div className="grid gap-2">
            <Label htmlFor="signup-email">Email</Label>
            <Input
              id="signup-email"
              type="email"
              autoComplete="email"
              placeholder="nama@instansi.go.id"
              value={email}
              onChange={(event) => setEmail(event.target.value)}
              disabled={isSubmitting}
              maxLength={254}
              required
            />
          </div>

          <div className="grid gap-2">
            <Label htmlFor="signup-password">Password</Label>
            <Input
              id="signup-password"
              type="password"
              autoComplete="new-password"
              placeholder="Minimal 8 karakter"
              value={password}
              onChange={(event) => setPassword(event.target.value)}
              disabled={isSubmitting}
              minLength={MIN_PASSWORD_LENGTH}
              maxLength={72}
              required
            />
          </div>

          <Button type="submit" className="w-full" disabled={isSubmitting}>
            {isSubmitting ? (
              <Loader2 className="size-4 animate-spin" />
            ) : (
              <UserPlus className="size-4" />
            )}
            {isSubmitting ? "Menyiapkan akun..." : "Buat akun & instansi"}
          </Button>
        </form>

        <p className="mt-4 text-center text-xs text-muted-foreground">
          Sudah punya akun?{" "}
          <Link href="/login" className="font-medium hover:underline">
            Masuk
          </Link>
        </p>
      </CardContent>
    </Card>
  );
}
