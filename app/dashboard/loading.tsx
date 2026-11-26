export default function DashboardLoading() {
  return (
    <div className="mx-auto max-w-6xl space-y-6" aria-busy="true" aria-label="Memuat dashboard">
      <div className="h-16 w-64 animate-pulse rounded-lg bg-paper-white/70" />
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        {Array.from({ length: 4 }).map((_, index) => <div key={index} className="h-28 animate-pulse rounded-xl bg-paper-white/70" />)}
      </div>
      <div className="grid gap-4 xl:grid-cols-3"><div className="h-80 animate-pulse rounded-xl bg-paper-white/70 xl:col-span-2" /><div className="h-80 animate-pulse rounded-xl bg-paper-white/70" /></div>
      <div className="h-64 animate-pulse rounded-xl bg-paper-white/70" />
    </div>
  );
}
