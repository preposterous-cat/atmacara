import "server-only";

import { assertTenantRole, FINANCE_ROLES } from "@/lib/auth/authorize";
import { AppError } from "@/lib/errors";
import type { ExpenseCategory, TenantRole } from "@/lib/generated/prisma/enums";
import { prisma } from "@/lib/prisma";
import type { ExpenseInput } from "@/lib/expense-schema";

const EXPENSE_WRITE_ROLES = ["OWNER", "ADMIN", "ORGANIZER", "FINANCE"] as const satisfies readonly TenantRole[];
const REVIEW_ROLES = FINANCE_ROLES;

function money(value: unknown) { return Number(value ?? 0); }

async function audit(tenantId: string, actorId: string, action: string, expenseId: string, metadata: Record<string, string>) {
  await prisma.auditLog.create({ data: { tenantId, actorId, action, entityType: "EventExpense", entityId: expenseId, metadata } });
}

export async function createExpense(params: { tenantId: string; userId: string; input: ExpenseInput }) {
  await assertTenantRole(prisma, { tenantId: params.tenantId, userId: params.userId, roles: EXPENSE_WRITE_ROLES });
  const event = await prisma.event.findFirst({ where: { id: params.input.eventId, tenantId: params.tenantId, deletedAt: null }, select: { id: true } });
  if (!event) throw new AppError("EVENT_NOT_FOUND", "Event tidak ditemukan di workspace ini.");
  const expense = await prisma.eventExpense.create({ data: { tenantId: params.tenantId, eventId: event.id, createdById: params.userId, category: params.input.category as ExpenseCategory, description: params.input.description, amount: params.input.amount, currency: params.input.currency, incurredAt: new Date(`${params.input.incurredAt}T00:00:00.000Z`), receiptUrl: params.input.receiptUrl || null, receiptPath: params.input.receiptPath || null }, select: { id: true } });
  await audit(params.tenantId, params.userId, "FINANCE_EXPENSE_CREATED", expense.id, { category: params.input.category, amount: String(params.input.amount), currency: params.input.currency });
  return expense;
}

export async function reviewExpense(params: { tenantId: string; userId: string; expenseId: string; decision: "APPROVED" | "REJECTED"; reviewNote?: string }) {
  await assertTenantRole(prisma, { tenantId: params.tenantId, userId: params.userId, roles: REVIEW_ROLES });
  const existing = await prisma.eventExpense.findFirst({ where: { id: params.expenseId, tenantId: params.tenantId }, select: { id: true, createdById: true, status: true } });
  if (!existing) throw new AppError("NOT_FOUND", "Pengeluaran tidak ditemukan.");
  if (existing.createdById === params.userId) throw new AppError("FORBIDDEN", "Pembuat pengeluaran tidak dapat menyetujui atau menolaknya sendiri.");
  if (existing.status !== "PENDING") throw new AppError("CONFLICT", "Pengeluaran ini sudah ditinjau.");
  await prisma.eventExpense.update({ where: { id: existing.id }, data: { status: params.decision, reviewNote: params.reviewNote?.trim() || null, reviewedById: params.userId, reviewedAt: new Date() } });
  await audit(params.tenantId, params.userId, `FINANCE_EXPENSE_${params.decision}`, existing.id, { status: params.decision });
}

export async function getExpenseOverview(params: { tenantId: string; userId: string; eventId?: string }) {
  await assertTenantRole(prisma, { tenantId: params.tenantId, userId: params.userId, roles: FINANCE_ROLES });
  const where = { tenantId: params.tenantId, ...(params.eventId ? { eventId: params.eventId } : {}) };
  const [rows, events, currencyGroups, pendingGroups, currentUser] = await Promise.all([
    prisma.eventExpense.findMany({ where, orderBy: [{ status: "asc" }, { incurredAt: "desc" }], take: 100, select: { id: true, eventId: true, category: true, description: true, amount: true, currency: true, receiptUrl: true, status: true, reviewNote: true, incurredAt: true, createdAt: true, createdById: true, createdBy: { select: { name: true } }, reviewedBy: { select: { name: true } }, event: { select: { title: true } } } }),
    prisma.event.findMany({ where: { tenantId: params.tenantId, deletedAt: null }, orderBy: { startAt: "desc" }, select: { id: true, title: true } }),
    prisma.eventExpense.groupBy({ by: ["currency"], where: { tenantId: params.tenantId, status: "APPROVED", ...(params.eventId ? { eventId: params.eventId } : {}) }, _sum: { amount: true } }),
    prisma.eventExpense.groupBy({ by: ["currency"], where: { ...where, status: "PENDING" }, _sum: { amount: true } }),
    prisma.user.findUnique({ where: { id: params.userId }, select: { name: true } }),
  ]);
  const primaryCurrency = currencyGroups.toSorted((a, b) => money(b._sum.amount) - money(a._sum.amount))[0]?.currency ?? "IDR";
  const approved = money(currencyGroups.find((row) => row.currency === primaryCurrency)?._sum.amount);
  const pending = money(pendingGroups.find((row) => row.currency === primaryCurrency)?._sum.amount);
  return { primaryCurrency, approved, pending, rejected: rows.filter((row) => row.status === "REJECTED").length, currentUserName: currentUser?.name ?? "", items: rows.map((row) => ({ ...row, amount: money(row.amount), incurredAt: row.incurredAt.toISOString(), createdAt: row.createdAt.toISOString() })), events };
}
