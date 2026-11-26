import Link from "next/link";
import {
  CalendarPlus,
  Settings,
  Ticket,
  Users,
  type LucideIcon,
} from "lucide-react";

type QuickAction = {
  label: string;
  href: string;
  icon: LucideIcon;
  className: string;
};

const quickActions: QuickAction[] = [
  {
    label: "Buat Event",
    href: "/dashboard/events/new",
    icon: CalendarPlus,
    className: "bg-green-50 text-green-700 hover:bg-green-100",
  },
  {
    label: "Kelola Tim",
    href: "/dashboard/team",
    icon: Users,
    className: "bg-blue-50 text-blue-700 hover:bg-blue-100",
  },
  {
    label: "Tiket Saya",
    href: "/my-tickets",
    icon: Ticket,
    className: "bg-purple-50 text-purple-700 hover:bg-purple-100",
  },
  {
    label: "Pengaturan",
    href: "/dashboard/settings",
    icon: Settings,
    className: "bg-slate-100 text-slate-700 hover:bg-slate-200",
  },
];

export function QuickActions({ canManageEvents, canManageTeam }: { canManageEvents: boolean; canManageTeam: boolean }) {
  return (
    <section className="rounded-lg bg-paper-white p-5 shadow-paper sm:p-6">
      <h2 className="font-heading text-lg font-medium text-forest-ink">
        Quick Actions
      </h2>
      <p className="mt-1 text-sm text-lichen-gray">Akses cepat untuk pekerjaan Anda.</p>

      <div className="mt-4 grid grid-cols-2 gap-3">
        {quickActions.filter((action) => action.label !== "Buat Event" || canManageEvents).filter((action) => action.label !== "Kelola Tim" || canManageTeam).map(({ label, href, icon: Icon, className }) => (
          <Link
            key={label}
            href={href}
            className={`flex min-h-24 flex-col items-center justify-center gap-2 rounded-lg p-3 text-center text-xs font-medium transition-transform duration-200 hover:scale-[1.03] focus-visible:ring-3 focus-visible:ring-ring/40 focus-visible:outline-none ${className}`}
          >
            <Icon className="size-5" aria-hidden="true" />
            <span>{label}</span>
          </Link>
        ))}
      </div>
    </section>
  );
}
