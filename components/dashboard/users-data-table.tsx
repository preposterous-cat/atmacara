"use client";

import { useMemo, useState, type FormEvent } from "react";
import { MoreHorizontal, Search, UserPlus, X } from "lucide-react";
import { toast } from "sonner";

import {
  inviteTeamMemberAction,
  revokeTeamInvitationAction,
  resendTeamInvitationAction,
  updateTeamMemberRoleAction,
  updateTeamMemberStatusAction,
} from "@/actions/team";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { formatDate } from "@/lib/format";
import Link from "next/link";
import {
  ASSIGNABLE_TEAM_ROLES,
  TEAM_ROLE_LABELS,
  type AssignableTeamRole,
  type TeamOverview,
} from "@/lib/team-types";

type SortKey = "name" | "role" | "status" | "joinedAt";
type Member = TeamOverview["members"][number];

const roleClasses: Record<string, string> = {
  OWNER: "bg-lavender-surface text-iris",
  ADMIN: "bg-blue-50 text-blue-700",
  ORGANIZER: "bg-green-50 text-green-700",
  STAFF: "bg-mint-surface text-deep-teal",
  FINANCE: "bg-buttercream text-saffron",
};

const avatarClasses = [
  "bg-mint-surface text-deep-teal",
  "bg-lavender-surface text-iris",
  "bg-buttercream text-saffron",
  "bg-blush-surface text-plum",
];

export function UsersDataTable({
  tenantId,
  team,
  compact = false,
}: {
  tenantId: string;
  team: TeamOverview;
  compact?: boolean;
}) {
  const [members, setMembers] = useState(team.members);
  const [invitations, setInvitations] = useState(team.invitations);
  const [query, setQuery] = useState("");
  const [sortKey, setSortKey] = useState<SortKey>("name");
  const [ascending, setAscending] = useState(true);
  const [menu, setMenu] = useState<string | null>(null);
  const [inviteOpen, setInviteOpen] = useState(false);
  const [email, setEmail] = useState("");
  const [role, setRole] = useState<AssignableTeamRole>("ORGANIZER");
  const [saving, setSaving] = useState(false);

  const rows = useMemo(() => {
    const needle = query.trim().toLowerCase();
    return members
      .filter((member) => !needle || `${member.name} ${member.email}`.toLowerCase().includes(needle))
      .toSorted((a, b) => {
        const left = String(a[sortKey] ?? "");
        const right = String(b[sortKey] ?? "");
        return (ascending ? 1 : -1) * left.localeCompare(right);
      });
  }, [members, query, sortKey, ascending]);

  function sortBy(key: SortKey) {
    if (key === sortKey) setAscending((value) => !value);
    else {
      setSortKey(key);
      setAscending(true);
    }
  }

  async function invite(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setSaving(true);
    const result = await inviteTeamMemberAction({ tenantId, email, role });
    setSaving(false);
    if (!result.success) {
      toast.error(result.error);
      return;
    }
    setInvitations((current) => [
      {
        id: result.data.invitationId,
        email: email.trim().toLowerCase(),
        role,
        token: result.data.token,
        expiresAt: new Date(Date.now() + 7 * 86400000).toISOString(),
        createdAt: new Date().toISOString(),
        invitedByName: null,
        isExpired: false,
      },
      ...current,
    ]);
    setEmail("");
    setInviteOpen(false);
    toast.success(result.data.emailSent ? "Undangan dibuat dan email dikirim." : result.data.emailMessage);
  }

  async function changeRole(member: Member, nextRole: AssignableTeamRole) {
    const result = await updateTeamMemberRoleAction({
      tenantId,
      membershipId: member.membershipId,
      role: nextRole,
    });
    setMenu(null);
    if (!result.success) return toast.error(result.error);
    setMembers((current) => current.map((item) => item.membershipId === member.membershipId ? { ...item, role: nextRole } : item));
    toast.success("Role anggota diperbarui.");
  }

  async function toggleStatus(member: Member) {
    const nextStatus = member.status === "ACTIVE" ? "SUSPENDED" : "ACTIVE";
    const result = await updateTeamMemberStatusAction({
      tenantId,
      membershipId: member.membershipId,
      status: nextStatus,
    });
    setMenu(null);
    if (!result.success) return toast.error(result.error);
    setMembers((current) => current.map((item) => item.membershipId === member.membershipId ? { ...item, status: nextStatus } : item));
    toast.success(nextStatus === "ACTIVE" ? "Akses anggota diaktifkan." : "Akses anggota ditangguhkan.");
  }

  async function revokeInvitation(id: string) {
    const result = await revokeTeamInvitationAction({ tenantId, invitationId: id });
    if (!result.success) return toast.error(result.error);
    setInvitations((current) => current.filter((item) => item.id !== id));
    toast.success("Undangan dibatalkan.");
  }

  async function resendInvitation(id: string) {
    const result = await resendTeamInvitationAction({ tenantId, invitationId: id });
    if (!result.success) return toast.error(result.error);
    setInvitations((current) => current.map((item) => item.id === id ? {
      ...item,
      token: result.data.token,
      expiresAt: new Date(Date.now() + 7 * 86400000).toISOString(),
      isExpired: false,
    } : item));
    toast.success(result.data.emailSent ? "Undangan dikirim ulang." : result.data.emailMessage);
  }

  async function copyInvitationLink(token: string | null) {
    if (!token) return;
    const link = `${window.location.origin}/invite/${token}`;
    try {
      await navigator.clipboard.writeText(link);
      toast.success("Tautan undangan disalin.");
    } catch {
      toast.error("Tautan tidak dapat disalin. Coba lagi dari browser Anda.");
    }
  }

  return (
    <Card id="team" className="scroll-mt-24">
      <CardHeader className="gap-4 border-b sm:flex-row sm:items-center sm:justify-between">
        <div>
          <CardTitle>Team & Access</CardTitle>
          <CardDescription>Kelola anggota tim dan akses mereka ke ruang kerja.</CardDescription>
        </div>
        {team.canManage ? <button type="button" onClick={() => setInviteOpen(true)} className="inline-flex h-9 items-center justify-center gap-1.5 rounded-lg bg-forest-ink px-3.5 text-sm font-medium text-white hover:bg-deep-teal"><UserPlus className="size-4" />Undang anggota</button> : null}
      </CardHeader>
      {!compact ? <CardContent className="p-0">
        <div className="flex flex-col gap-3 border-b border-line px-6 py-4 sm:flex-row sm:items-center sm:justify-between">
          <label className="relative block sm:w-72"><Search className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-mist" /><span className="sr-only">Cari anggota tim</span><input type="search" value={query} onChange={(event) => setQuery(event.target.value)} placeholder="Cari nama atau email" className="h-9 w-full rounded-lg border border-line bg-paper-white pr-3 pl-9 text-sm outline-none focus:border-deep-teal focus:ring-3 focus:ring-deep-teal/10" /></label>
          <p className="text-xs text-lichen-gray">{rows.length} anggota</p>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full min-w-[760px] text-sm">
            <thead><tr className="border-b text-left text-xs tracking-[0.06em] text-lichen-gray uppercase"><Head label="Anggota" active={sortKey === "name"} onClick={() => sortBy("name")} /><Head label="Role" active={sortKey === "role"} onClick={() => sortBy("role")} /><Head label="Status" active={sortKey === "status"} onClick={() => sortBy("status")} /><Head label="Bergabung" active={sortKey === "joinedAt"} onClick={() => sortBy("joinedAt")} /><th className="px-6 py-3 text-right">Aksi</th></tr></thead>
            <tbody>{rows.map((member, index) => { const initials = member.name.split(/\s+/).map((part) => part[0]).join("").slice(0, 2).toUpperCase(); return <tr key={member.membershipId} className="border-b border-line/60 last:border-0 hover:bg-parchment/50"><td className="px-6 py-4"><div className="flex items-center gap-3"><span className={`flex size-9 shrink-0 items-center justify-center rounded-full text-xs font-semibold ${avatarClasses[index % avatarClasses.length]}`}>{initials}</span><div className="min-w-0"><p className="truncate font-medium text-forest-ink">{member.name}{member.isCurrentUser ? " (Anda)" : ""}</p><p className="truncate text-xs text-lichen-gray">{member.email}</p></div></div></td><td className="px-4 py-4"><span className={`inline-flex rounded-full px-2.5 py-1 text-xs font-medium ${roleClasses[member.role]}`}>{TEAM_ROLE_LABELS[member.role]}</span></td><td className="px-4 py-4"><Status status={member.status} /></td><td className="px-4 py-4 text-lichen-gray">{member.joinedAt ? formatDate(member.joinedAt) : "-"}</td><td className="relative px-6 py-4 text-right">{team.canManage && !member.isCurrentUser && member.role !== "OWNER" ? <><button type="button" aria-label={`Aksi ${member.name}`} onClick={() => setMenu(menu === member.membershipId ? null : member.membershipId)} className="inline-flex size-8 items-center justify-center rounded-full text-lichen-gray hover:bg-sage-glow"><MoreHorizontal className="size-4" /></button>{menu === member.membershipId ? <div className="absolute top-12 right-5 z-20 w-44 rounded-lg border border-line bg-paper-white p-1 text-left shadow-paper">{ASSIGNABLE_TEAM_ROLES.filter((item) => item !== member.role).map((item) => <button key={item} type="button" onClick={() => changeRole(member, item)} className="w-full rounded-md px-3 py-2 text-xs hover:bg-parchment">Jadikan {TEAM_ROLE_LABELS[item]}</button>)}<button type="button" onClick={() => toggleStatus(member)} className="w-full rounded-md px-3 py-2 text-left text-xs text-plum hover:bg-petal">{member.status === "ACTIVE" ? "Tangguhkan akses" : "Aktifkan akses"}</button></div> : null}</> : <span className="text-xs text-mist">-</span>}</td></tr>; })}</tbody>
          </table>
        </div>
        {team.canManage && invitations.length > 0 ? <div className="border-t border-line px-6 py-5"><div className="flex items-center justify-between"><div><h3 className="font-medium text-forest-ink">Undangan tertunda</h3><p className="mt-1 text-xs text-lichen-gray">Undangan berlaku selama 7 hari.</p></div><span className="text-xs text-lichen-gray">{invitations.length} undangan</span></div><div className="mt-3 divide-y divide-line/60 rounded-lg border border-line">{invitations.map((invitation) => <div key={invitation.id} className="flex flex-wrap items-center gap-3 px-3 py-3 text-sm"><div className="min-w-0 flex-1"><p className="truncate font-medium">{invitation.email}</p><p className="text-xs text-lichen-gray">{TEAM_ROLE_LABELS[invitation.role]} · kedaluwarsa {formatDate(invitation.expiresAt)}</p></div><button type="button" onClick={() => copyInvitationLink(invitation.token)} className="text-xs font-medium text-deep-teal hover:underline">Salin tautan</button><button type="button" onClick={() => resendInvitation(invitation.id)} className="text-xs font-medium text-deep-teal hover:underline">Kirim ulang</button><button type="button" onClick={() => revokeInvitation(invitation.id)} className="text-xs font-medium text-plum hover:underline">Batalkan</button></div>)}</div></div> : null}
        {team.canManage && team.auditLogs.length > 0 ? <div className="border-t border-line px-6 py-5"><div className="flex items-start justify-between gap-3"><div><h3 className="font-medium text-forest-ink">Riwayat akses</h3><p className="mt-1 text-xs text-lichen-gray">Perubahan role, status, dan undangan terbaru.</p></div><Link href="/dashboard/audit-log" className="text-xs font-medium text-deep-teal hover:underline">Lihat semua</Link></div><div className="mt-3 divide-y divide-line/60 rounded-lg border border-line">{team.auditLogs.map((log) => <div key={log.id} className="flex items-start gap-3 px-3 py-3 text-sm"><span className="mt-1 size-2 shrink-0 rounded-full bg-deep-teal" /><div className="min-w-0 flex-1"><p className="text-forest-ink"><span className="font-medium">{log.actorName}</span>{" "}{auditLabel(log.action)}</p><p className="mt-0.5 text-xs text-lichen-gray">{log.metadata.email ?? log.metadata.role ?? log.metadata.status ?? log.entityLabel} · {formatDate(log.createdAt)}</p></div></div>)}</div></div> : null}
      </CardContent> : <CardContent className="border-t border-line py-4"><div className="flex flex-col gap-2 text-sm sm:flex-row sm:items-center sm:justify-between"><span className="text-lichen-gray">{members.length} anggota · {invitations.length} undangan pending</span><Link href="/dashboard/team" className="font-medium text-deep-teal hover:underline">Kelola anggota dan akses →</Link></div></CardContent>}
      {!compact && inviteOpen ? <div className="fixed inset-0 z-50 flex items-center justify-center bg-forest-ink/40 p-4 backdrop-blur-sm" role="presentation" onMouseDown={(event) => { if (event.target === event.currentTarget) setInviteOpen(false); }}><div role="dialog" aria-modal="true" aria-labelledby="invite-title" className="w-full max-w-md rounded-xl bg-paper-white shadow-paper" onMouseDown={(event) => event.stopPropagation()}><div className="flex items-start justify-between border-b border-line px-6 py-5"><div><h2 id="invite-title" className="font-heading text-xl font-medium">Undang anggota tim</h2><p className="mt-1 text-sm text-lichen-gray">Anggota akan menerima tautan untuk bergabung.</p></div><button type="button" onClick={() => setInviteOpen(false)} aria-label="Tutup" className="inline-flex size-8 items-center justify-center rounded-full hover:bg-parchment"><X className="size-4" /></button></div><form onSubmit={invite} className="grid gap-4 px-6 py-5"><label className="grid gap-1.5 text-sm font-medium">Email<input type="email" required value={email} onChange={(event) => setEmail(event.target.value)} placeholder="nama@instansi.com" className="h-10 rounded-lg border border-line px-3 outline-none focus:border-deep-teal" /></label><label className="grid gap-1.5 text-sm font-medium">Role<select value={role} onChange={(event) => setRole(event.target.value as AssignableTeamRole)} className="h-10 rounded-lg border border-line px-3 outline-none focus:border-deep-teal">{ASSIGNABLE_TEAM_ROLES.map((item) => <option key={item} value={item}>{TEAM_ROLE_LABELS[item]}</option>)}</select></label><div className="flex justify-end gap-2 border-t border-line pt-4"><button type="button" onClick={() => setInviteOpen(false)} className="h-9 rounded-lg border border-line px-4 text-sm">Batal</button><button type="submit" disabled={saving} className="h-9 rounded-lg bg-forest-ink px-4 text-sm font-medium text-white disabled:opacity-60">{saving ? "Menyimpan..." : "Buat undangan"}</button></div></form></div></div> : null}
    </Card>
  );
}

function Head({ label, active, onClick }: { label: string; active: boolean; onClick: () => void }) { return <th className="px-4 py-3"><button type="button" onClick={onClick} className={active ? "font-semibold text-deep-teal" : "hover:text-forest-ink"}>{label}</button></th>; }
function Status({ status }: { status: Member["status"] }) { const active = status === "ACTIVE"; return <span className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-xs font-medium ${active ? "bg-green-50 text-green-700" : "bg-slate-100 text-slate-500"}`}><span className={`size-1.5 rounded-full ${active ? "bg-green-600" : "bg-slate-400"}`} />{active ? "Aktif" : "Ditangguhkan"}</span>; }
function auditLabel(action: string) { const labels: Record<string, string> = { TEAM_INVITATION_CREATED: "membuat undangan tim", TEAM_INVITATION_RESENT: "mengirim ulang undangan tim", TEAM_INVITATION_REVOKED: "membatalkan undangan tim", TEAM_INVITATION_ACCEPTED: "menerima undangan tim", TEAM_MEMBER_ROLE_UPDATED: "mengubah role anggota", TEAM_MEMBER_STATUS_UPDATED: "mengubah status akses anggota" }; return labels[action] ?? "memperbarui akses tim"; }
