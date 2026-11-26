"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { assignEventStaffAction, removeEventStaffAction } from "@/actions/event-staff";
import type { EventStaffRole } from "@/lib/generated/prisma/enums";

type Member = { userId: string; name: string; email: string };
type Assignment = Member & { id: string; role: EventStaffRole };

export function AssignStaffForm({ eventId, members, assignments }: { eventId: string; members: Member[]; assignments: Assignment[] }) {
  const router = useRouter();
  const [userId, setUserId] = useState("");
  const [error, setError] = useState<string | null>(null);
  async function save() {
    setError(null);
    const result = await assignEventStaffAction({ eventId, staffUserId: userId, role: "CHECKIN_OPERATOR" });
    if (!result.success) return setError(result.error);
    setUserId("");
    router.refresh();
  }
  async function remove(staffUserId: string) {
    const result = await removeEventStaffAction({ eventId, staffUserId });
    if (!result.success) return setError(result.error);
    router.refresh();
  }
  return <div className="space-y-5 rounded-xl border border-line bg-paper-white p-5"><div><p className="text-sm font-medium text-forest-ink">Role: Operator check-in</p><p className="text-xs text-lichen-gray">Pilih anggota ber-role Staff di workspace ini.</p></div><div className="flex flex-col gap-3 sm:flex-row"><select value={userId} onChange={(e) => setUserId(e.target.value)} className="h-10 flex-1 rounded-lg border border-line px-3 text-sm"><option value="">Pilih anggota Staff</option>{members.filter((m) => !assignments.some((a) => a.userId === m.userId)).map((m) => <option key={m.userId} value={m.userId}>{m.name} · {m.email}</option>)}</select><button type="button" onClick={save} disabled={!userId} className="h-10 rounded-lg bg-forest-ink px-4 text-sm font-medium text-white disabled:opacity-50">Tetapkan</button></div>{error ? <p className="text-sm text-destructive">{error}</p> : null}<div className="divide-y divide-line">{assignments.map((item) => <div key={item.id} className="flex items-center justify-between gap-3 py-3"><div><p className="font-medium text-forest-ink">{item.name}</p><p className="text-xs text-lichen-gray">{item.email} · Operator check-in</p></div><button type="button" onClick={() => remove(item.userId)} className="text-sm text-destructive hover:underline">Hapus</button></div>)}{!assignments.length ? <p className="py-4 text-sm text-lichen-gray">Belum ada staff yang ditetapkan.</p> : null}</div></div>;
}
