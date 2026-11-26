import Link from "next/link";
import { connection } from "next/server";
import { AssignStaffForm } from "@/components/events/assign-staff-form";
import { getEventStaffAction } from "@/actions/event-staff";

export default async function EventStaffPage({ params }: { params: Promise<{ id: string }> }) {
  await connection();
  const { id } = await params;
  const result = await getEventStaffAction({ eventId: id });
  if (!result.success) return <p className="text-sm text-destructive">{result.error}</p>;
  return (
    <div className="mx-auto max-w-4xl space-y-6">
      <div><Link href={`/dashboard/events/${id}`} className="text-sm text-deep-teal hover:underline">Kembali ke detail event</Link><h1 className="mt-2 font-heading text-3xl font-medium text-forest-ink">Event staff</h1><p className="mt-1 text-sm text-lichen-gray">{result.data.event.title}</p></div>
      <AssignStaffForm eventId={id} members={result.data.members} assignments={result.data.assignments} />
    </div>
  );
}
