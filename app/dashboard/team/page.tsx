import type { Metadata } from "next";
import type { ReactNode } from "react";
import { Suspense } from "react";
import { connection } from "next/server";
import { Users, UserPlus, ShieldCheck, Clock3 } from "lucide-react";

import { UsersDataTable } from "@/components/dashboard/users-data-table";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { requireDashboardViewer } from "@/lib/auth/access";
import { canManageTeam } from "@/lib/auth/authorize";
import { TEAM_ROLE_LABELS } from "@/lib/team-types";
import { getTeamOverview } from "@/services/team";

export const metadata: Metadata = { title: "Team & Access" };

export default function TeamPage() {
  return (
    <Suspense fallback={<TeamSkeleton />}>
      <TeamContent />
    </Suspense>
  );
}

async function TeamContent() {
  await connection();
  const { tenant, user } = await requireDashboardViewer();
  const team = await getTeamOverview({ tenantId: tenant.id, viewerId: user.id, viewerRole: tenant.role });
  const active = team.members.filter((member) => member.status === "ACTIVE").length;
  const suspended = team.members.length - active;
  const roleCount = team.members.reduce<Record<string, number>>((counts, member) => {
    counts[member.role] = (counts[member.role] ?? 0) + 1;
    return counts;
  }, {});

  return (
    <div className="mx-auto max-w-6xl space-y-6">
      <header className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <p className="text-xs font-semibold tracking-[0.14em] text-deep-teal uppercase">Administrasi ruang kerja</p>
          <h1 className="mt-2 font-heading text-3xl font-medium tracking-[-0.024em] text-forest-ink">Team &amp; Access</h1>
          <p className="mt-1 max-w-2xl text-sm text-lichen-gray">Kelola anggota, undangan, dan akses ke workspace {tenant.name}.</p>
        </div>
        <span className="inline-flex w-fit items-center gap-2 rounded-full bg-mint-surface px-3 py-1.5 text-xs font-medium text-deep-teal"><ShieldCheck className="size-4" />Role Anda: {TEAM_ROLE_LABELS[tenant.role]}</span>
      </header>

      <section aria-label="Ringkasan tim" className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
        <SummaryCard label="Total anggota" value={team.members.length} detail="Membership di workspace ini" icon={<Users className="size-4" />} />
        <SummaryCard label="Aktif" value={active} detail="Memiliki akses aktif" icon={<ShieldCheck className="size-4" />} />
        <SummaryCard label="Undangan pending" value={team.invitations.length} detail="Belum bergabung" icon={<UserPlus className="size-4" />} />
        <SummaryCard label="Ditangguhkan" value={suspended} detail="Akses sementara nonaktif" icon={<Clock3 className="size-4" />} />
      </section>

      <Card>
        <CardHeader className="border-b">
          <CardTitle>Distribusi role</CardTitle>
          <CardDescription>Komposisi akses anggota berdasarkan peran mereka.</CardDescription>
        </CardHeader>
        <CardContent className="flex flex-wrap gap-2 pt-5">
          {Object.entries(TEAM_ROLE_LABELS).map(([role, label]) => <span key={role} className="rounded-full border border-line bg-paper-white px-3 py-1.5 text-xs text-forest-ink">{label}<span className="ml-2 font-semibold text-deep-teal">{roleCount[role] ?? 0}</span></span>)}
        </CardContent>
      </Card>

      <RoleGuide />

      {!canManageTeam(tenant.role) ? <p className="rounded-lg border border-line bg-paper-white px-4 py-3 text-sm text-lichen-gray">Anda dapat melihat anggota workspace. Untuk mengundang anggota atau mengubah akses, hubungi Owner atau Admin.</p> : null}
      <UsersDataTable tenantId={tenant.id} team={team} />
    </div>
  );
}

function TeamSkeleton() {
  return <div className="mx-auto max-w-6xl space-y-6"><div className="h-16 w-72 animate-pulse rounded-lg bg-paper-white/70" /><div className="h-24 animate-pulse rounded-xl bg-paper-white/70" /><div className="h-96 animate-pulse rounded-xl bg-paper-white/70" /></div>;
}

const ROLE_RESPONSIBILITIES: Array<{ role: keyof typeof TEAM_ROLE_LABELS; task: string }> = [
  { role: "OWNER", task: "Pemilik workspace; keputusan utama, akses penuh, dan pengelolaan Owner/Admin." },
  { role: "ADMIN", task: "Administrator operasional; mengelola event, anggota, dan pengaturan workspace." },
  { role: "ORGANIZER", task: "Pelaksana event; menyiapkan event, peserta, publikasi, dan operasional acara." },
  { role: "STAFF", task: "Tim lapangan; membantu operasional terbatas seperti peserta dan check-in." },
  { role: "FINANCE", task: "Pengelola keuangan; memantau pembayaran, transaksi, dan laporan finansial." },
];

function RoleGuide() {
  return (
    <details className="group rounded-lg border border-line bg-paper-white shadow-paper">
      <summary className="flex cursor-pointer list-none items-center justify-between gap-4 px-5 py-4 text-sm font-medium text-forest-ink [&::-webkit-details-marker]:hidden">
        <span>Panduan tugas setiap role</span>
        <span className="text-xs font-normal text-deep-teal group-open:hidden">Lihat ringkas</span>
        <span className="hidden text-xs font-normal text-deep-teal group-open:inline">Tutup</span>
      </summary>
      <div className="grid gap-x-6 gap-y-3 border-t border-line px-5 py-4 sm:grid-cols-2">
        {ROLE_RESPONSIBILITIES.map(({ role, task }) => (
          <div key={role} className="text-xs leading-relaxed">
            <p className="font-semibold text-forest-ink">{TEAM_ROLE_LABELS[role]}</p>
            <p className="mt-0.5 text-lichen-gray">{task}</p>
          </div>
        ))}
      </div>
    </details>
  );
}

function SummaryCard({ label, value, detail, icon }: { label: string; value: number; detail: string; icon: ReactNode }) {
  return <Card><CardContent className="flex items-start justify-between gap-3 p-5"><div><p className="text-sm text-lichen-gray">{label}</p><p className="mt-2 font-heading text-3xl font-medium text-forest-ink">{value}</p><p className="mt-1 text-xs text-lichen-gray">{detail}</p></div><span className="rounded-lg bg-mint-surface p-2 text-deep-teal">{icon}</span></CardContent></Card>;
}
