"use client";

import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Building2, CheckCircle2, TriangleAlert } from "lucide-react";
import { toast } from "sonner";

import { acceptTeamInvitationAction } from "@/actions/team";
import { TEAM_ROLE_LABELS } from "@/lib/team-types";
import { formatDate } from "@/lib/format";

type Invitation = {
  id: string;
  tenantName: string;
  tenantSlug: string;
  email: string;
  role: keyof typeof TEAM_ROLE_LABELS;
  status: "PENDING" | "ACCEPTED" | "EXPIRED" | "REVOKED";
  expiresAt: string;
  isExpired: boolean;
  isMember: boolean;
};

export function InviteAcceptance({
  token,
  invitation,
  userEmail,
}: {
  token: string;
  invitation: Invitation | null;
  userEmail: string | null;
}) {
  const router = useRouter();
  const [accepting, setAccepting] = useState(false);

  async function accept() {
    setAccepting(true);
    const result = await acceptTeamInvitationAction({ token });
    setAccepting(false);

    if (!result.success) {
      toast.error(result.error);
      return;
    }

    router.push("/dashboard");
  }

  const invalid =
    !invitation ||
    invitation.status !== "PENDING" ||
    invitation.isExpired;
  const emailMatches =
    userEmail?.toLowerCase() === invitation?.email.toLowerCase();

  return (
    <main className="flex min-h-screen items-center justify-center bg-parchment px-4 py-12">
      <section className="w-full max-w-md rounded-2xl border border-line bg-paper-white p-6 shadow-paper sm:p-8">
        <div className="flex size-12 items-center justify-center rounded-xl bg-meadow text-deep-forest">
          <Building2 className="size-6" aria-hidden="true" />
        </div>

        {invalid ? (
          <div className="mt-6">
            <div className="flex items-center gap-2 text-plum">
              <TriangleAlert className="size-5" aria-hidden="true" />
              <h1 className="font-heading text-2xl font-medium text-forest-ink">
                Undangan tidak tersedia
              </h1>
            </div>
            <p className="mt-3 text-sm leading-6 text-lichen-gray">
              Undangan ini tidak ditemukan, sudah digunakan, dibatalkan, atau
              sudah kedaluwarsa.
            </p>
            <Link
              href="/"
              className="mt-6 inline-flex h-10 items-center rounded-lg bg-forest-ink px-4 text-sm font-medium text-white hover:bg-deep-teal"
            >
              Kembali ke beranda
            </Link>
          </div>
        ) : (
          <>
            <h1 className="mt-6 font-heading text-2xl font-medium text-forest-ink">
              Anda diundang ke ruang kerja
            </h1>
            <p className="mt-2 text-sm leading-6 text-lichen-gray">
              Bergabung sebagai <strong>{TEAM_ROLE_LABELS[invitation.role]}</strong>{" "}
              di ruang kerja berikut.
            </p>

            <div className="mt-6 rounded-xl border border-line bg-parchment/60 p-4">
              <p className="font-medium text-forest-ink">{invitation.tenantName}</p>
              <p className="mt-1 text-sm text-lichen-gray">
                Undangan untuk {invitation.email}
              </p>
              <p className="mt-2 text-xs text-stone">
                Berlaku sampai {formatDate(invitation.expiresAt)}
              </p>
            </div>

            {!userEmail ? (
              <p className="mt-6 rounded-lg border border-warning-border bg-warning-soft px-3 py-3 text-sm text-saffron">
                Buat atau masuk dengan akun email {invitation.email} untuk menerima undangan.
              </p>
            ) : !emailMatches ? (
              <p className="mt-6 rounded-lg border border-danger-border bg-danger-soft px-3 py-3 text-sm text-plum">
                Anda masuk sebagai {userEmail}. Silakan masuk dengan email yang
                menerima undangan.
              </p>
            ) : (
              <button
                type="button"
                onClick={accept}
                disabled={accepting}
                className="mt-6 inline-flex h-10 w-full items-center justify-center gap-2 rounded-lg bg-forest-ink px-4 text-sm font-medium text-white hover:bg-deep-teal disabled:opacity-60"
              >
                <CheckCircle2 className="size-4" aria-hidden="true" />
                {accepting ? "Memproses..." : "Terima undangan"}
              </button>
            )}

            {!userEmail ? (
              <div className="mt-3 grid gap-2">
                <Link
                  href={`/signup?invite=${encodeURIComponent(token)}`}
                  className="inline-flex h-10 w-full items-center justify-center rounded-lg bg-forest-ink px-4 text-sm font-medium text-white hover:bg-deep-teal"
                >
                  Buat akun dan bergabung
                </Link>
                <Link
                  href={`/login?next=${encodeURIComponent(`/invite/${token}`)}`}
                  className="inline-flex h-10 w-full items-center justify-center rounded-lg border border-line px-4 text-sm font-medium text-forest-ink hover:bg-parchment"
                >
                  Sudah punya akun? Masuk
                </Link>
              </div>
            ) : null}
          </>
        )}
      </section>
    </main>
  );
}
