export default function CheckInLoading() {
  return <div className="mx-auto max-w-5xl space-y-6" aria-busy="true" aria-label="Memuat check-in"><div className="h-5 w-40 animate-pulse rounded bg-paper-white/70" /><div className="h-24 animate-pulse rounded-xl bg-paper-white/70" /><div className="grid gap-4 lg:grid-cols-2"><div className="h-72 animate-pulse rounded-xl bg-paper-white/70" /><div className="h-72 animate-pulse rounded-xl bg-paper-white/70" /></div></div>;
}
