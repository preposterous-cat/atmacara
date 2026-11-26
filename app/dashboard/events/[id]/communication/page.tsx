import Link from "next/link";
import { connection } from "next/server";
import { listEventCommunicationDraftsAction } from "@/actions/event-communication";
import { EventCommunicationDraftForm } from "@/components/events/event-communication-draft-form";
import { EventCommunicationDrafts } from "@/components/events/event-communication-drafts";

export default async function EventCommunicationPage({ params }: { params: Promise<{ id: string }> }) {
  await connection();
  const { id } = await params;
  const result = await listEventCommunicationDraftsAction({ eventId: id });
  if (!result.success) return <p className="text-sm text-destructive">{result.error}</p>;
  return <div className="mx-auto max-w-4xl space-y-6"><div><Link href={`/dashboard/events/${id}`} className="text-sm text-deep-teal hover:underline">Kembali ke detail event</Link><h1 className="mt-2 font-heading text-3xl font-medium text-forest-ink">Event communication</h1><p className="mt-1 text-sm text-lichen-gray">Draft broadcast untuk {result.data.event.title}. Belum ada email yang dikirim.</p></div><EventCommunicationDraftForm eventId={id} /><EventCommunicationDrafts eventId={id} campaigns={result.data.campaigns} /></div>;
}
