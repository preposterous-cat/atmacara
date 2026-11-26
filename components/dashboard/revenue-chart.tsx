"use client";

import { useMemo, useState } from "react";
import {
  CartesianGrid,
  Line,
  LineChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";

import { Switch } from "@/components/ui/switch";
import { formatCurrency } from "@/lib/format";

export type RevenuePoint = {
  date: string;
  label: string;
  revenue: number;
  previousRevenue: number;
  previousDate: string;
};

function RevenueTooltip({
  active,
  payload,
  currency,
}: {
  active?: boolean;
  payload?: Array<{ payload: RevenuePoint; dataKey: string; value: number }>;
  currency: string;
}) {
  if (!active || !payload?.length) return null;

  const point = payload[0].payload;
  return (
    <div className="rounded-lg border border-line bg-paper-white px-3 py-2.5 shadow-paper">
      <p className="text-xs font-medium text-lichen-gray">{point.date}</p>
      {payload.map((entry) => (
        <p key={entry.dataKey} className="mt-1 text-sm font-semibold text-forest-ink">
          {entry.dataKey === "previousRevenue" ? "Periode sebelumnya" : "Periode ini"}: {formatCurrency(String(entry.value), currency)}
        </p>
      ))}
    </div>
  );
}

export function RevenueChart({
  data,
  currency,
}: {
  data: RevenuePoint[];
  currency: string;
}) {
  const [showPrevious, setShowPrevious] = useState(false);
  const chartData = useMemo(() => data, [data]);
  const hasRevenue = useMemo(
    () =>
      data.some(
        (point) => point.revenue > 0 || point.previousRevenue > 0,
      ),
    [data],
  );
  const compactCurrency = useMemo(
    () =>
      new Intl.NumberFormat("id-ID", {
        style: "currency",
        currency,
        notation: "compact",
        maximumFractionDigits: 1,
      }),
    [currency],
  );

  return (
    <section className="rounded-lg bg-paper-white p-5 shadow-paper sm:p-6 lg:col-span-2">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
        <div>
          <h2 className="font-heading text-lg font-medium text-forest-ink">
            Pendapatan dari waktu ke waktu
          </h2>
          <p className="mt-1 text-sm text-lichen-gray">
            Pendapatan harian selama 30 hari terakhir.
          </p>
        </div>
        {hasRevenue ? (
          <label className="flex shrink-0 items-center gap-2 text-sm text-lichen-gray">
            <Switch
              checked={showPrevious}
              onCheckedChange={setShowPrevious}
              aria-label="Tampilkan periode sebelumnya"
            />
            Bandingkan periode sebelumnya
          </label>
        ) : null}
      </div>

      {hasRevenue ? (
        <>
          <div className="mt-6 h-[280px] w-full min-w-0">
            <ResponsiveContainer width="100%" height="100%">
              <LineChart data={chartData} margin={{ top: 8, right: 8, left: 4, bottom: 4 }}>
                <CartesianGrid stroke="rgb(92 112 112 / 0.14)" vertical={false} />
                <XAxis
                  dataKey="label"
                  axisLine={false}
                  tickLine={false}
                  tick={{ fill: "#6a7878", fontSize: 11 }}
                  tickMargin={10}
                  interval="preserveStartEnd"
                />
                <YAxis
                  axisLine={false}
                  tickLine={false}
                  tick={{ fill: "#6a7878", fontSize: 11 }}
                  tickFormatter={(value: number) => compactCurrency.format(value)}
                  width={70}
                />
                <Tooltip
                  content={<RevenueTooltip currency={currency} />}
                  cursor={{ stroke: "#889494", strokeDasharray: "4 4" }}
                />
                <Line
                  type="monotone"
                  dataKey="revenue"
                  stroke="#003d3d"
                  strokeWidth={2.5}
                  dot={false}
                  activeDot={{ r: 4, fill: "#003d3d", stroke: "#ffffff", strokeWidth: 2 }}
                />
                {showPrevious ? (
                  <Line
                    type="monotone"
                    dataKey="previousRevenue"
                    stroke="#a36a14"
                    strokeWidth={2}
                    strokeDasharray="6 5"
                    dot={false}
                    activeDot={{ r: 4, fill: "#a36a14", stroke: "#ffffff", strokeWidth: 2 }}
                  />
                ) : null}
              </LineChart>
            </ResponsiveContainer>
          </div>
          <div className="mt-3 flex flex-wrap items-center gap-x-5 gap-y-2 text-xs text-lichen-gray">
            <span className="inline-flex items-center gap-2">
              <span className="h-0.5 w-5 bg-deep-teal" />
              Periode ini
            </span>
            {showPrevious ? (
              <span className="inline-flex items-center gap-2">
                <span className="w-5 border-t-2 border-dashed border-saffron" />
                Periode sebelumnya
              </span>
            ) : null}
          </div>
        </>
      ) : (
        <div className="mt-6 flex h-[280px] flex-col items-center justify-center gap-1 rounded-lg border border-dashed border-line bg-mist/20 px-6 text-center">
          <p className="text-sm font-medium text-forest-ink">
            Belum ada pendapatan
          </p>
          <p className="max-w-sm text-sm text-lichen-gray">
            Pembayaran lunas akan muncul di sini setelah peserta menyelesaikan
            pembayaran.
          </p>
        </div>
      )}
    </section>
  );
}
