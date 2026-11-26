import Image from "next/image";

type Person = { role?: string; name?: string; position?: string | null; organization?: string | null; photoUrl?: string | null; bio?: string | null };
type Agenda = { mode?: string; imageUrl?: string | null; items?: Array<{ title?: string; startTime?: string; endTime?: string; presenter?: string | null }> };
type Contact = { name?: string; organization?: string | null; email?: string | null; phone?: string | null };
type Partner = { name?: string; logoUrl?: string | null; websiteUrl?: string | null };

const roleLabels: Record<string, string> = { HOST: "Host", MODERATOR: "Moderator", SPEAKER: "Narasumber" };

export function EventPublicSections({ eventPeople, agenda, organizerContact, eventPartners }: { eventPeople: unknown[]; agenda: Record<string, unknown> | null; organizerContact: Record<string, unknown> | null; eventPartners: unknown[] }) {
  const people = eventPeople as Person[];
  const rundown = agenda as Agenda | null;
  const contact = organizerContact as Contact | null;
  const partners = eventPartners as Partner[];
  const hasAgenda = rundown?.mode === "IMAGE" && rundown.imageUrl || rundown?.mode === "MANUAL" && rundown.items?.length;
  if (!people.length && !hasAgenda && !contact?.name && !partners.length) return null;
  return <div className="space-y-6">
    {people.length ? <section className="rounded-xl border border-line bg-paper-white p-5"><h2 className="font-heading text-xl font-medium text-forest-ink">Pengisi event</h2><div className="mt-4 grid gap-4 sm:grid-cols-2">{people.map((person, index) => <div key={`${person.name}-${index}`} className="flex gap-3 rounded-lg border border-line/70 p-3">{person.photoUrl ? <Image src={person.photoUrl} alt={person.name ?? ""} width={56} height={56} unoptimized className="size-14 shrink-0 rounded-full object-cover" /> : <div className="flex size-14 shrink-0 items-center justify-center rounded-full bg-sage-glow text-sm font-semibold text-deep-forest">{person.name?.slice(0, 2).toUpperCase()}</div>}<div><p className="font-medium text-forest-ink">{person.name}</p><p className="text-sm text-deep-teal">{roleLabels[person.role ?? ""]}</p>{person.position || person.organization ? <p className="text-sm text-lichen-gray">{[person.position, person.organization].filter(Boolean).join(" · ")}</p> : null}{person.bio ? <p className="mt-1 text-xs text-lichen-gray">{person.bio}</p> : null}</div></div>)}</div></section> : null}
    {hasAgenda ? <section className="rounded-xl border border-line bg-paper-white p-5"><h2 className="font-heading text-xl font-medium text-forest-ink">Agenda / rundown</h2>{rundown?.mode === "IMAGE" && rundown.imageUrl ? <Image src={rundown.imageUrl} alt="Rundown event" width={1200} height={800} unoptimized className="mt-4 h-auto w-full rounded-lg object-contain" /> : <div className="mt-4 space-y-3 border-l-2 border-deep-teal/30 pl-4">{rundown?.items?.map((item, index) => <div key={`${item.title}-${index}`}><p className="text-xs font-medium text-deep-teal">{item.startTime}–{item.endTime}</p><p className="font-medium text-forest-ink">{item.title}</p>{item.presenter ? <p className="text-sm text-lichen-gray">{item.presenter}</p> : null}</div>)}</div>}</section> : null}
    {contact?.name ? <section className="rounded-xl border border-line bg-paper-white p-5"><h2 className="font-heading text-xl font-medium text-forest-ink">Kontak penyelenggara</h2><p className="mt-3 font-medium text-forest-ink">{contact.name}</p>{contact.organization ? <p className="text-sm text-lichen-gray">{contact.organization}</p> : null}<div className="mt-2 flex flex-wrap gap-3 text-sm text-deep-teal">{contact.email ? <a href={`mailto:${contact.email}`} className="hover:underline">{contact.email}</a> : null}{contact.phone ? <a href={`tel:${contact.phone}`} className="hover:underline">{contact.phone}</a> : null}</div></section> : null}
    {partners.length ? <section className="rounded-xl border border-line bg-paper-white p-5"><h2 className="font-heading text-xl font-medium text-forest-ink">Sponsor & partner</h2><div className="mt-4 flex flex-wrap gap-4">{partners.map((partner, index) => <a key={`${partner.name}-${index}`} href={partner.websiteUrl || undefined} target={partner.websiteUrl ? "_blank" : undefined} rel="noreferrer" className="flex items-center gap-2 rounded-lg border border-line/70 px-3 py-2 text-sm text-forest-ink">{partner.logoUrl ? <Image src={partner.logoUrl} alt="" width={36} height={36} unoptimized className="size-9 object-contain" /> : null}{partner.name}</a>)}</div></section> : null}
  </div>;
}
