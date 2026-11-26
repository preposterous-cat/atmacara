import "server-only";

import { randomBytes } from "node:crypto";
import { assertTenantRole, EVENT_MANAGER_ROLES } from "@/lib/auth/authorize";
import { AppError } from "@/lib/errors";
import { prisma } from "@/lib/prisma";
import { getSupabaseEnv } from "@/lib/supabase/env";
import { createClient as createRequestSupabaseClient } from "@/lib/supabase/server";
import { createClient } from "@supabase/supabase-js";

const BUCKET = "payment-proofs";
const MAX_BYTES = 5 * 1024 * 1024;

async function storageClient() {
  const { url } = getSupabaseEnv();
  const key = process.env.SUPABASE_SERVICE_ROLE_KEY?.trim();
  return key ? createClient(url, key, { auth: { autoRefreshToken: false, persistSession: false } }) : createRequestSupabaseClient();
}

async function guestStorageClient() {
  const { url } = getSupabaseEnv();
  const key = process.env.SUPABASE_SERVICE_ROLE_KEY?.trim();
  if (!key) throw new AppError("STORAGE_UPLOAD_FAILED", "Upload bukti pembayaran belum dikonfigurasi.");
  return createClient(url, key, { auth: { autoRefreshToken: false, persistSession: false } });
}

export async function uploadPaymentProof(input: { registrationId: string; qrToken: string; file: File }) {
  if (!input.file.size || input.file.size > MAX_BYTES) throw new AppError("VALIDATION", "Bukti pembayaran harus berupa gambar maksimal 5 MB.");
  const header = new Uint8Array(await input.file.slice(0, 8).arrayBuffer());
  const png = [137, 80, 78, 71, 13, 10, 26, 10].every((byte, index) => header[index] === byte);
  const jpg = header[0] === 255 && header[1] === 216 && header[2] === 255;
  if (!png && !jpg) throw new AppError("VALIDATION", "Bukti harus berformat PNG atau JPG.");
  const mimeType = png ? "image/png" : "image/jpeg";
  if (input.file.type && input.file.type !== mimeType) throw new AppError("VALIDATION", "Tipe file tidak sesuai isi gambar.");
  const registration = await prisma.registration.findFirst({ where: { id: input.registrationId, qrToken: input.qrToken, status: "PENDING_PAYMENT", paymentStatus: "PENDING", event: { paymentMethod: { not: "GATEWAY" } } }, select: { id: true, tenantId: true, eventId: true } });
  if (!registration) throw new AppError("NOT_FOUND", "Pendaftaran menunggu pembayaran manual tidak ditemukan.");
  const path = `${registration.tenantId}/${registration.eventId}/payment-proofs/${registration.id}/${Date.now()}-${randomBytes(8).toString("hex")}.${png ? "png" : "jpg"}`;
  const bytes = new Uint8Array(await input.file.arrayBuffer());
  const storage = await guestStorageClient();
  const { error } = await storage.storage.from(BUCKET).upload(path, bytes, { contentType: mimeType, cacheControl: "3600", upsert: false });
  if (error) throw new AppError("STORAGE_UPLOAD_FAILED", "Bukti pembayaran gagal diunggah.");
  await prisma.paymentProof.create({ data: { tenantId: registration.tenantId, eventId: registration.eventId, registrationId: registration.id, url: path, path } });
}

export async function getPaymentProofUrl(path: string) {
  const storage = await storageClient();
  const { data, error } = await storage.storage.from(BUCKET).createSignedUrl(path, 10 * 60);
  if (error || !data) throw new AppError("STORAGE_UPLOAD_FAILED", "Bukti pembayaran tidak dapat dibuka.");
  return data.signedUrl;
}

export async function reviewPaymentProof(input: { proofId: string; approved: boolean; rejectionReason?: string; userId: string }) {
  const proof = await prisma.paymentProof.findUnique({ where: { id: input.proofId }, select: { id: true, tenantId: true, registrationId: true, status: true } });
  if (!proof || proof.status !== "PENDING") throw new AppError("NOT_FOUND", "Bukti pembayaran yang menunggu verifikasi tidak ditemukan.");
  await assertTenantRole(prisma, { tenantId: proof.tenantId, userId: input.userId, roles: EVENT_MANAGER_ROLES });
  if (!input.approved && !input.rejectionReason?.trim()) throw new AppError("VALIDATION", "Alasan penolakan wajib diisi.");
  await prisma.$transaction(async (tx) => {
    const updated = await tx.paymentProof.updateMany({ where: { id: proof.id, status: "PENDING" }, data: { status: input.approved ? "APPROVED" : "REJECTED", rejectionReason: input.approved ? null : input.rejectionReason!.trim(), reviewedAt: new Date() } });
    if (!updated.count) throw new AppError("CONFLICT", "Bukti sudah ditinjau oleh panitia lain.");
    if (input.approved) {
      const registration = await tx.registration.updateMany({ where: { id: proof.registrationId, status: "PENDING_PAYMENT", paymentStatus: "PENDING" }, data: { status: "CONFIRMED", paymentStatus: "PAID", holdExpiresAt: null } });
      if (!registration.count) throw new AppError("CONFLICT", "Pendaftaran sudah berubah status dan tidak dapat dikonfirmasi.");
    }
  });
  if (input.approved) {
    const registration = await prisma.registration.findUnique({ where: { id: proof.registrationId }, select: { attendeeEmail: true, attendeeName: true, registrationCode: true, qrToken: true, event: { select: { title: true } } } });
    const apiKey = process.env.RESEND_API_KEY?.trim();
    const from = process.env.EMAIL_FROM?.trim();
    if (registration && apiKey && from) {
      try {
        const { sendGuestTicketEmail } = await import("@/services/guest-ticket-mail");
        await sendGuestTicketEmail({ apiKey, from, email: registration.attendeeEmail, attendeeName: registration.attendeeName, registrationCode: registration.registrationCode, qrToken: registration.qrToken, eventTitle: registration.event.title });
      } catch (error) { console.error("[payment-proof] Confirmation email failed:", error); }
    }
  }
}
