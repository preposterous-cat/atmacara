import "server-only";

import { assertTenantRole, FINANCE_ROLES } from "@/lib/auth/authorize";
import type { PaymentStatus, PaymentProvider } from "@/lib/generated/prisma/enums";
import { toCsv } from "@/lib/csv";
import { prisma } from "@/lib/prisma";

export const FINANCE_PAGE_SIZE = 20;

export type FinanceFilters = {
  eventId?: string;
  status?: PaymentStatus;
  query?: string;
  from?: string;
  to?: string;
  page: number;
};

export type FinanceSummary = {
  primaryCurrency: string;
  hasMultipleCurrencies: boolean;
  totals: {
    paid: number;
    pending: number;
    refunded: number;
    fees: number;
    expenses: number;
    net: number;
  };
  counts: {
    paid: number;
    pending: number;
    refunded: number;
    failed: number;
  };
  byEvent: Array<{
    eventId: string;
    title: string;
    currency: string;
    paid: number;
    count: number;
  }>;
};

export type FinanceTransaction = {
  id: string;
  orderId: string;
  status: PaymentStatus;
  provider: PaymentProvider;
  paymentMethod: string | null;
  amount: number;
  fee: number;
  netAmount: number;
  currency: string;
  createdAt: string;
  paidAt: string | null;
  event: { id: string; title: string };
  attendee: { name: string; email: string; registrationCode: string };
};

export type FinanceTransactions = {
  items: FinanceTransaction[];
  total: number;
  page: number;
  pageCount: number;
};

function toNumber(value: unknown): number {
  return Number(value ?? 0);
}

function dateFilter(filters: FinanceFilters) {
  const createdAt: { gte?: Date; lt?: Date } = {};
  if (filters.from) {
    const from = new Date(`${filters.from}T00:00:00.000Z`);
    if (!Number.isNaN(from.getTime())) createdAt.gte = from;
  }
  if (filters.to) {
    const to = new Date(`${filters.to}T00:00:00.000Z`);
    if (!Number.isNaN(to.getTime())) {
      to.setUTCDate(to.getUTCDate() + 1);
      createdAt.lt = to;
    }
  }
  return Object.keys(createdAt).length ? { createdAt } : {};
}

function transactionWhere(tenantId: string, filters: FinanceFilters) {
  const query = filters.query?.trim();
  return {
    tenantId,
    ...(filters.eventId ? { eventId: filters.eventId } : {}),
    ...(filters.status ? { status: filters.status } : {}),
    ...dateFilter(filters),
    ...(query
      ? {
          OR: [
            { orderId: { contains: query, mode: "insensitive" as const } },
            { externalId: { contains: query, mode: "insensitive" as const } },
            { registration: { attendeeName: { contains: query, mode: "insensitive" as const } } },
            { registration: { attendeeEmail: { contains: query, mode: "insensitive" as const } } },
            { registration: { registrationCode: { contains: query, mode: "insensitive" as const } } },
          ],
        }
      : {}),
  };
}

export async function getFinanceOverview(params: {
  tenantId: string;
  userId: string;
}): Promise<FinanceSummary> {
  await assertTenantRole(prisma, { tenantId: params.tenantId, userId: params.userId, roles: FINANCE_ROLES });

  const [statusRows, currencyRows, eventRows, expenseRows] = await Promise.all([
    prisma.payment.groupBy({
      by: ["status", "currency"],
      where: { tenantId: params.tenantId },
      _count: { _all: true },
      _sum: { amount: true, fee: true, netAmount: true },
    }),
    prisma.payment.groupBy({
      by: ["currency"],
      where: { tenantId: params.tenantId, status: "PAID" },
      _sum: { amount: true },
    }),
    prisma.payment.groupBy({
      by: ["eventId", "currency"],
      where: { tenantId: params.tenantId, status: "PAID" },
      _count: { _all: true },
      _sum: { amount: true },
    }),
    prisma.eventExpense.groupBy({ by: ["eventId", "currency"], where: { tenantId: params.tenantId, status: "APPROVED" }, _sum: { amount: true } }),
  ]);

  const primary = currencyRows.toSorted((a, b) => toNumber(b._sum.amount) - toNumber(a._sum.amount))[0];
  const primaryCurrency = primary?.currency ?? "IDR";
  const primaryRows = statusRows.filter((row) => row.currency === primaryCurrency);
  const approvedExpenses = toNumber(expenseRows.filter((row) => row.currency === primaryCurrency).reduce((sum, row) => sum + toNumber(row._sum.amount), 0));
  const sum = (status: PaymentStatus, field: "amount" | "fee" | "netAmount") =>
    primaryRows.filter((row) => row.status === status).reduce((total, row) => total + toNumber(row._sum[field]), 0);
  const count = (statuses: PaymentStatus[]) => statusRows.filter((row) => statuses.includes(row.status)).reduce((total, row) => total + row._count._all, 0);

  const eventIds = eventRows.map((row) => row.eventId);
  const events = eventIds.length
    ? await prisma.event.findMany({ where: { tenantId: params.tenantId, id: { in: eventIds } }, select: { id: true, title: true } })
    : [];
  const eventTitles = new Map(events.map((event) => [event.id, event.title]));

  return {
    primaryCurrency,
    hasMultipleCurrencies: currencyRows.length > 1,
    totals: {
      paid: sum("PAID", "amount"),
      pending: sum("PENDING", "amount") + sum("CHALLENGE", "amount"),
      refunded: sum("REFUNDED", "amount"),
      fees: sum("PAID", "fee"),
      expenses: approvedExpenses,
      net: sum("PAID", "netAmount") - approvedExpenses,
    },
    counts: {
      paid: count(["PAID"]),
      pending: count(["PENDING", "CHALLENGE"]),
      refunded: count(["REFUNDED", "PARTIALLY_REFUNDED"]),
      failed: count(["FAILED", "EXPIRED"]),
    },
    byEvent: eventRows
      .filter((row) => row.currency === primaryCurrency)
      .map((row) => ({ eventId: row.eventId, title: eventTitles.get(row.eventId) ?? "Event tidak ditemukan", currency: row.currency, paid: toNumber(row._sum.amount), count: row._count._all }))
      .toSorted((a, b) => b.paid - a.paid),
  };
}

export async function getFinanceTransactions(params: {
  tenantId: string;
  userId: string;
  filters: FinanceFilters;
}): Promise<FinanceTransactions> {
  await assertTenantRole(prisma, { tenantId: params.tenantId, userId: params.userId, roles: FINANCE_ROLES });
  const where = transactionWhere(params.tenantId, params.filters);
  const total = await prisma.payment.count({ where });
  const pageCount = Math.max(1, Math.ceil(total / FINANCE_PAGE_SIZE));
  const page = Math.min(Math.max(params.filters.page, 1), pageCount);
  const rows = await prisma.payment.findMany({
    where,
    orderBy: { createdAt: "desc" },
    skip: (page - 1) * FINANCE_PAGE_SIZE,
    take: FINANCE_PAGE_SIZE,
    select: {
      id: true, orderId: true, status: true, provider: true, paymentMethod: true,
      amount: true, fee: true, netAmount: true, currency: true, createdAt: true, paidAt: true,
      event: { select: { id: true, title: true } },
      registration: { select: { attendeeName: true, attendeeEmail: true, registrationCode: true } },
    },
  });
  return {
    items: rows.map((row) => ({
      id: row.id, orderId: row.orderId, status: row.status, provider: row.provider, paymentMethod: row.paymentMethod,
      amount: toNumber(row.amount), fee: toNumber(row.fee), netAmount: toNumber(row.netAmount), currency: row.currency,
      createdAt: row.createdAt.toISOString(), paidAt: row.paidAt?.toISOString() ?? null,
      event: row.event, attendee: { name: row.registration.attendeeName, email: row.registration.attendeeEmail, registrationCode: row.registration.registrationCode },
    })),
    total, page, pageCount,
  };
}

export async function getFinanceEvents(params: { tenantId: string; userId: string }) {
  await assertTenantRole(prisma, { tenantId: params.tenantId, userId: params.userId, roles: FINANCE_ROLES });
  return prisma.event.findMany({ where: { tenantId: params.tenantId, deletedAt: null }, orderBy: { startAt: "desc" }, select: { id: true, title: true } });
}

export type FinanceReport = {
  currency: string;
  from: string | null;
  to: string | null;
  rows: Array<{
    eventId: string;
    eventTitle: string;
    currency: string;
    paidCount: number;
    gross: number;
    fees: number;
    expenses: number;
    net: number;
    refunded: number;
    pending: number;
  }>;
  totals: { paidCount: number; gross: number; fees: number; expenses: number; net: number; refunded: number; pending: number };
};

function reportWhere(tenantId: string, filters: Pick<FinanceFilters, "eventId" | "from" | "to">) {
  return { tenantId, ...(filters.eventId ? { eventId: filters.eventId } : {}), ...dateFilter({ ...filters, page: 1 }) };
}

function expenseDateFilter(filters: Pick<FinanceFilters, "from" | "to">) {
  const incurredAt: { gte?: Date; lt?: Date } = {};
  if (filters.from) {
    const date = new Date(`${filters.from}T00:00:00.000Z`);
    if (!Number.isNaN(date.getTime())) incurredAt.gte = date;
  }
  if (filters.to) {
    const date = new Date(`${filters.to}T00:00:00.000Z`);
    if (!Number.isNaN(date.getTime())) { date.setUTCDate(date.getUTCDate() + 1); incurredAt.lt = date; }
  }
  return Object.keys(incurredAt).length ? { incurredAt } : {};
}

export async function getFinanceReport(params: {
  tenantId: string;
  userId: string;
  filters: Pick<FinanceFilters, "eventId" | "from" | "to">;
}): Promise<FinanceReport> {
  await assertTenantRole(prisma, { tenantId: params.tenantId, userId: params.userId, roles: FINANCE_ROLES });
  const [rows, expenseRows] = await Promise.all([prisma.payment.groupBy({
    by: ["eventId", "currency", "status"],
    where: reportWhere(params.tenantId, params.filters),
    _count: { _all: true },
    _sum: { amount: true, fee: true, netAmount: true },
  }), prisma.eventExpense.groupBy({ by: ["eventId", "currency"], where: { tenantId: params.tenantId, status: "APPROVED", ...(params.filters.eventId ? { eventId: params.filters.eventId } : {}), ...expenseDateFilter(params.filters) }, _sum: { amount: true } })]);
  const eventIds = [...new Set([...rows.map((row) => row.eventId), ...expenseRows.map((row) => row.eventId)])];
  const events = eventIds.length ? await prisma.event.findMany({ where: { tenantId: params.tenantId, id: { in: eventIds } }, select: { id: true, title: true } }) : [];
  const titles = new Map(events.map((event) => [event.id, event.title]));
  const currencyTotals = rows.filter((row) => row.status === "PAID").reduce<Record<string, number>>((result, row) => { result[row.currency] = (result[row.currency] ?? 0) + toNumber(row._sum.amount); return result; }, {});
  const currency = Object.entries(currencyTotals).toSorted((a, b) => b[1] - a[1])[0]?.[0] ?? "IDR";
  const relevant = rows.filter((row) => row.currency === currency);
  const byEvent = new Map<string, FinanceReport["rows"][number]>();
  for (const row of relevant) {
    const current = byEvent.get(row.eventId) ?? { eventId: row.eventId, eventTitle: titles.get(row.eventId) ?? "Event tidak ditemukan", currency, paidCount: 0, gross: 0, fees: 0, expenses: 0, net: 0, refunded: 0, pending: 0 };
    if (row.status === "PAID") { current.paidCount += row._count._all; current.gross += toNumber(row._sum.amount); current.fees += toNumber(row._sum.fee); current.net += toNumber(row._sum.netAmount); }
    if (row.status === "REFUNDED" || row.status === "PARTIALLY_REFUNDED") current.refunded += toNumber(row._sum.amount);
    if (row.status === "PENDING" || row.status === "CHALLENGE") current.pending += toNumber(row._sum.amount);
    byEvent.set(row.eventId, current);
  }
  for (const row of expenseRows.filter((row) => row.currency === currency)) {
    const current = byEvent.get(row.eventId) ?? { eventId: row.eventId, eventTitle: titles.get(row.eventId) ?? "Event tidak ditemukan", currency, paidCount: 0, gross: 0, fees: 0, expenses: 0, net: 0, refunded: 0, pending: 0 };
    current.expenses += toNumber(row._sum.amount);
    current.net -= toNumber(row._sum.amount);
    byEvent.set(row.eventId, current);
  }
  const reportRows = [...byEvent.values()].toSorted((a, b) => b.gross - a.gross);
  return {
    currency, from: params.filters.from ?? null, to: params.filters.to ?? null, rows: reportRows,
    totals: reportRows.reduce((total, row) => ({ paidCount: total.paidCount + row.paidCount, gross: total.gross + row.gross, fees: total.fees + row.fees, expenses: total.expenses + row.expenses, net: total.net + row.net, refunded: total.refunded + row.refunded, pending: total.pending + row.pending }), { paidCount: 0, gross: 0, fees: 0, expenses: 0, net: 0, refunded: 0, pending: 0 }),
  };
}

export async function buildFinanceReportCsv(params: {
  tenantId: string;
  userId: string;
  filters: Pick<FinanceFilters, "eventId" | "from" | "to">;
}) {
  const report = await getFinanceReport(params);
  const headers = ["Event", "Mata Uang", "Pembayaran Lunas", "Pendapatan Kotor", "Biaya Provider", "Pengeluaran Disetujui", "Pendapatan Bersih", "Refund", "Pending"];
  const rows = report.rows.map((row) => [row.eventTitle, row.currency, row.paidCount, row.gross, row.fees, row.expenses, row.net, row.refunded, row.pending]);
  rows.push(["TOTAL", report.currency, report.totals.paidCount, report.totals.gross, report.totals.fees, report.totals.expenses, report.totals.net, report.totals.refunded, report.totals.pending]);
  return { content: toCsv(headers, rows), filename: `laporan-keuangan-${new Date().toISOString().slice(0, 10)}.csv`, mimeType: "text/csv;charset=utf-8" as const, currency: report.currency, rowCount: report.rows.length };
}

export type ReconciliationItem = FinanceTransaction & { reason: string };

export async function getReconciliationOverview(params: { tenantId: string; userId: string }) {
  await assertTenantRole(prisma, { tenantId: params.tenantId, userId: params.userId, roles: FINANCE_ROLES });
  const statuses: PaymentStatus[] = ["PENDING", "CHALLENGE", "FAILED", "EXPIRED"];
  const [counts, rows] = await Promise.all([
    prisma.payment.groupBy({ by: ["status", "provider"], where: { tenantId: params.tenantId, status: { in: statuses } }, _count: { _all: true }, _sum: { amount: true } }),
    prisma.payment.findMany({ where: { tenantId: params.tenantId, status: { in: statuses } }, orderBy: { updatedAt: "desc" }, take: 50, select: { id: true, orderId: true, status: true, provider: true, paymentMethod: true, amount: true, fee: true, netAmount: true, currency: true, createdAt: true, paidAt: true, event: { select: { id: true, title: true } }, registration: { select: { attendeeName: true, attendeeEmail: true, registrationCode: true } } } }),
  ]);
  return {
    total: counts.reduce((sum, row) => sum + row._count._all, 0),
    byStatus: statuses.map((status) => ({ status, count: counts.filter((row) => row.status === status).reduce((sum, row) => sum + row._count._all, 0), amount: counts.filter((row) => row.status === status).reduce((sum, row) => sum + toNumber(row._sum.amount), 0) })),
    items: rows.map((row): ReconciliationItem => ({ id: row.id, orderId: row.orderId, status: row.status, provider: row.provider, paymentMethod: row.paymentMethod, amount: toNumber(row.amount), fee: toNumber(row.fee), netAmount: toNumber(row.netAmount), currency: row.currency, createdAt: row.createdAt.toISOString(), paidAt: row.paidAt?.toISOString() ?? null, event: row.event, attendee: { name: row.registration.attendeeName, email: row.registration.attendeeEmail, registrationCode: row.registration.registrationCode }, reason: row.status === "CHALLENGE" ? "Ditandai provider untuk ditinjau" : row.status === "PENDING" ? "Belum mendapat konfirmasi lunas" : "Tidak berhasil atau kedaluwarsa" })),
    providerSyncAvailable: false,
  };
}
