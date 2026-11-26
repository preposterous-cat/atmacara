import { z } from "zod";

export const EXPENSE_CATEGORIES = [
  "VENUE", "CATERING", "PRODUCTION", "MARKETING", "TRANSPORT",
  "ACCOMMODATION", "EQUIPMENT", "SPEAKER", "ADMINISTRATION", "OTHER",
] as const;

export const expenseInputSchema = z.object({
  eventId: z.string().uuid("Event tidak valid."),
  category: z.enum(EXPENSE_CATEGORIES),
  description: z.string().trim().min(3, "Deskripsi minimal 3 karakter.").max(500),
  amount: z.coerce.number().positive("Nominal harus lebih dari nol.").max(999999999999.99),
  currency: z.string().trim().regex(/^[A-Z]{3}$/, "Mata uang harus berupa kode ISO 3 huruf."),
  incurredAt: z.string().date("Tanggal pengeluaran tidak valid."),
  receiptUrl: z.string().url("URL bukti tidak valid.").max(2048).optional().or(z.literal("")),
  receiptPath: z.string().trim().min(1).max(512).optional().or(z.literal("")),
});

export type ExpenseInput = z.infer<typeof expenseInputSchema>;

export const expenseReviewSchema = z.object({
  expenseId: z.string().uuid("Pengeluaran tidak valid."),
  decision: z.enum(["APPROVED", "REJECTED"]),
  reviewNote: z.string().trim().max(500).optional().or(z.literal("")),
}).refine((value) => value.decision !== "REJECTED" || Boolean(value.reviewNote?.trim()), {
  message: "Catatan wajib diisi saat menolak pengeluaran.",
  path: ["reviewNote"],
});

export const expenseReceiptSchema = z.object({
  expenseId: z.string().uuid("Pengeluaran tidak valid."),
  file: z.custom<File>((value) => typeof File !== "undefined" && value instanceof File, "Berkas tidak valid."),
});
