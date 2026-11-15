"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState, type FormEvent } from "react";
import { CalendarDays, Loader2, LogIn } from "lucide-react";
import { toast } from "sonner";

import { signInWithEmail, signInWithGoogle } from "@/actions/auth";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";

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

  return (
    <Card>
      <CardHeader className="border-b">
        <div className="mb-2 flex items-center gap-2">
          <CalendarDays className="size-5 text-primary" />
          <span className="font-heading text-base font-semibold">Eventra</span>
        </div>
        <CardTitle>Masuk ke dashboard</CardTitle>
        <CardDescription>
          Gunakan akun organizer yang terdaftar pada tenant Anda.
        </CardDescription>
      </CardHeader>

      <CardContent className="pt-4">
        <form onSubmit={handleSubmit} className="space-y-4" noValidate>
          {error ? (
            <Alert variant="destructive" aria-live="polite">
              <AlertTitle>Gagal masuk</AlertTitle>
              <AlertDescription>{error}</AlertDescription>
            </Alert>
          ) : null}

          <div className="grid gap-2">
            <Label htmlFor="login-email">Email</Label>
            <Input
              id="login-email"
              type="email"
              autoComplete="email"
              placeholder="nama@instansi.com"
              value={email}
              onChange={(event) => setEmail(event.target.value)}
              disabled={isBusy}
              required
            />
          </div>

          <div className="grid gap-2">
            <Label htmlFor="login-password">Password</Label>
            <Input
              id="login-password"
              type="password"
              autoComplete="current-password"
              value={password}
              onChange={(event) => setPassword(event.target.value)}
              disabled={isBusy}
              required
            />
          </div>

          <Button type="submit" className="w-full" disabled={isBusy}>
            {isSubmitting ? (
              <Loader2 className="size-4 animate-spin" />
            ) : (
              <LogIn className="size-4" />
            )}
            {isSubmitting ? "Memproses..." : "Masuk"}
          </Button>

          <div className="relative py-1 text-center">
            <span className="relative z-10 bg-card px-2 text-xs text-muted-foreground">
              atau
            </span>
            <span className="absolute inset-x-0 top-1/2 h-px bg-border" />
          </div>

          <Button
            type="button"
            variant="outline"
            className="w-full"
            onClick={handleGoogle}
            disabled={isBusy}
          >
            {isGoogleLoading ? (
              <Loader2 className="size-4 animate-spin" />
            ) : null}
            Lanjutkan dengan Google
          </Button>
        </form>

        <p className="mt-4 text-center text-xs text-muted-foreground">
          Belum punya akun?{" "}
          <Link href="/signup" className="font-medium hover:underline">
            Daftarkan instansi Anda
          </Link>
        </p>
      </CardContent>
    </Card>
  );
}

export function LoginPageFooter() {
  return (
    <p className="text-center text-xs text-muted-foreground">
      <Link href="/" className="hover:underline">
        Kembali ke beranda
      </Link>
    </p>
  );
}
