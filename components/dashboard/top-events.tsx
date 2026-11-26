"use client";

import Link from "next/link";
import { CalendarRange } from "lucide-react";
import {
  Line,
  LineChart,
  ResponsiveContainer,
  Tooltip,
} from "recharts";

import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { buttonVariants } from "@/components/ui/button";
import { formatCurrency, formatNumber } from "@/lib/format";

export type TopEventRow = {
  id: string;
  title: string;
  slug: string;
  registrations: number;
  quota: number | null;
  revenue: number;
  currency: string;
  /** Daily registrations for the last seven days. */
  trend: number[];
};

function Sparkline({ values, label }: { values: number[]; label: string }) {
  const data = values.map((value, index) => ({ index, value }));

  return (
    <div className="h-8 w-20" aria-label={label}>
      <ResponsiveContainer width="100%" height="100%">
        <LineChart data={data} margin={{ top: 3, right: 1, bottom: 3, left: 1 }}>
          <Tooltip cursor={false} content={() => null} />
          <Line
            type="monotone"
            dataKey="value"
            stroke="#003d3d"
            strokeWidth={2}
            dot={false}
            isAnimationActive={false}
          />
        </LineChart>
      </ResponsiveContainer>
    </div>
  );
}

function quotaProgress(registrations: number, quota: number | null) {
  if (quota === null || quota <= 0) return null;
  return Math.min(100, Math.round((registrations / quota) * 100));
}

export function TopEvents({ events }: { events: TopEventRow[] }) {
  return (
    <Card>
      <CardHeader className="border-b">
        <CardTitle>Top Events</CardTitle>
        <CardDescription>
          Event dengan pendaftaran terbanyak dan pendapatan yang sudah masuk.
        </CardDescription>
      </CardHeader>
      <CardContent className="p-0">
        {events.length === 0 ? (
          <div className="flex flex-col items-center justify-center gap-3 px-6 py-16 text-center">
            <div className="flex size-12 items-center justify-center rounded-full bg-sage-glow">
              <CalendarRange className="size-6 text-deep-forest" />
            </div>
            <div>
              <p className="font-medium text-forest-ink">Belum ada event</p>
              <p className="text-sm text-lichen-gray">
                Buat event pertama Anda untuk melihat performanya di sini.
              </p>
            </div>
            <Link
              href="/dashboard/events/new"
              className={buttonVariants({ variant: "outline" })}
            >
              Buat Event
            </Link>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[680px] text-sm">
              <thead>
                <tr className="border-b text-left text-xs tracking-[0.06em] text-lichen-gray uppercase">
                  <th className="px-6 py-3 font-medium">Event</th>
                  <th className="px-4 py-3 font-medium">Pendaftar</th>
                  <th className="px-4 py-3 font-medium">Pendapatan</th>
                  <th className="px-4 py-3 font-medium">Kuota</th>
                  <th className="px-6 py-3 text-right font-medium">Tren 7 hari</th>
                </tr>
              </thead>
              <tbody>
                {events.map((event) => {
                  const progress = quotaProgress(
                    event.registrations,
                    event.quota,
                  );

                  return (
                    <tr
                      key={event.id}
                      className="border-b border-line/60 transition-colors hover:bg-parchment/50 last:border-0"
                    >
                      <td className="max-w-[20rem] px-6 py-4">
                        <Link
                          href={`/dashboard/events/${event.id}`}
                          className="font-medium text-forest-ink hover:underline"
                        >
                          {event.title}
                        </Link>
                        <p className="truncate text-xs text-lichen-gray">
                          /{event.slug}
                        </p>
                      </td>
                      <td className="px-4 py-4 text-lichen-gray">
                        {formatNumber(event.registrations)}
                      </td>
                      <td className="px-4 py-4 font-medium whitespace-nowrap text-forest-ink">
                        {formatCurrency(
                          event.revenue.toString(),
                          event.currency,
                        )}
                      </td>
                      <td className="min-w-44 px-4 py-4">
                        <div className="flex items-center justify-between gap-4">
                          <span className="text-lichen-gray">
                            {event.quota === null
                              ? formatNumber(event.registrations)
                              : `${formatNumber(event.registrations)}/${formatNumber(event.quota)}`}
                          </span>
                          <span className="text-xs text-stone">
                            {progress === null ? "Tak terbatas" : `${progress}%`}
                          </span>
                        </div>
                        {progress !== null ? (
                          <div
                            className="mt-2 h-1.5 overflow-hidden rounded-full bg-slate-100"
                            role="progressbar"
                            aria-label={`Kuota ${event.title}`}
                            aria-valuemin={0}
                            aria-valuemax={100}
                            aria-valuenow={progress}
                          >
                            <div
                              className="h-full rounded-full bg-deep-teal transition-[width]"
                              style={{ width: `${progress}%` }}
                            />
                          </div>
                        ) : null}
                      </td>
                      <td className="px-6 py-4">
                        <div className="flex justify-end">
                          <Sparkline
                            values={event.trend}
                            label={`Pendaftaran ${event.title} tujuh hari terakhir`}
                          />
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </CardContent>
    </Card>
  );
}
