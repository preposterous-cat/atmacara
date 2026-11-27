import "server-only";

import { createHash, timingSafeEqual } from "node:crypto";
import { Prisma } from "@/lib/generated/prisma/client";
import type { PaymentStatus } from "@/lib/generated/prisma/enums";
import { prisma } from "@/lib/prisma";
import { decryptPaymentSecret } from "@/lib/payment-secrets";

const MIDTRANS_SANDBOX_URL = "https://app.sandbox.midtrans.com/snap/v1/transactions";
const MIDTRANS_PRODUCTION_URL = "https://app.midtrans.com/snap/v1/transactions";

function orderId(registrationId: string) {
  return `atmacara-${registrationId}`;
}

export async function createMidtransPayment(registrationId: string, qrToken: string) {
  const registration = await prisma.registration.findFirst({
    where: { id: registrationId, qrToken, status: "PENDING_PAYMENT", paymentStatus: "PENDING", event: { paymentMethod: "GATEWAY", paymentConnection: { status: "CONNECTED", provider: "MIDTRANS" } } },
    select: { id: true, tenantId: true, eventId: true, attendeeName: true, attendeeEmail: true, amount: true, currency: true, event: { select: { title: true, paymentConnection: { select: { id: true, encryptedSecret: true, mode: true } } } } },
  });
  if (!registration) throw new Error("Tiket tidak ditemukan atau tidak menunggu pembayaran.");

  const existing = await prisma.payment.findUnique({ where: { orderId: orderId(registration.id) }, select: { redirectUrl: true } });
  if (existing?.redirectUrl) return { redirectUrl: existing.redirectUrl };

  const amount = registration.amount.toString();
  if (registration.currency !== "IDR") throw new Error("Gateway pembayaran saat ini hanya mendukung IDR.");
  const connection = registration.event.paymentConnection;
  if (!connection) throw new Error("Organizer belum menghubungkan akun Midtrans.");
  const serverKey = decryptPaymentSecret(connection.encryptedSecret);
  const url = connection.mode === "PRODUCTION" ? MIDTRANS_PRODUCTION_URL : MIDTRANS_SANDBOX_URL;
  await prisma.payment.upsert({
    where: { orderId: orderId(registration.id) },
    create: { tenantId: registration.tenantId, eventId: registration.eventId, registrationId: registration.id, connectionId: connection.id, provider: "MIDTRANS", status: "PENDING", orderId: orderId(registration.id), amount: registration.amount, currency: registration.currency, expiresAt: new Date(Date.now() + 30 * 60_000) },
    update: { status: "PENDING", failureCode: null, failureMessage: null },
  });

  const response = await fetch(url, {
    method: "POST",
    headers: { Authorization: `Basic ${Buffer.from(`${serverKey}:`).toString("base64")}`, "Content-Type": "application/json", Accept: "application/json" },
    body: JSON.stringify({
      transaction_details: { order_id: orderId(registration.id), gross_amount: Number(amount) },
      item_details: [{ id: registration.eventId, price: Number(amount), quantity: 1, name: registration.event.title.slice(0, 50) }],
      customer_details: { first_name: registration.attendeeName, email: registration.attendeeEmail },
    }),
    cache: "no-store",
  });
  if (!response.ok) throw new Error("Gateway pembayaran tidak dapat membuat transaksi.");
  const data = (await response.json()) as { token?: string; redirect_url?: string };
  if (!data.redirect_url) throw new Error("Gateway tidak mengembalikan halaman pembayaran.");
  if (!data.token) throw new Error("Gateway tidak mengembalikan token transaksi.");
  await prisma.payment.update({ where: { orderId: orderId(registration.id) }, data: { snapToken: data.token ?? null, redirectUrl: data.redirect_url } });
  return { redirectUrl: data.redirect_url };
}

function verifyMidtransSignature(input: { orderId: string; statusCode: string; grossAmount: string; signatureKey: string }, serverKey: string) {
  const expected = createHash("sha512").update(`${input.orderId}${input.statusCode}${input.grossAmount}${serverKey}`).digest();
  const received = Buffer.from(input.signatureKey, "hex");
  return received.length === expected.length && timingSafeEqual(expected, received);
}

function mapMidtransStatus(transactionStatus: string, fraudStatus?: string): PaymentStatus {
  if (transactionStatus === "settlement" || (transactionStatus === "capture" && fraudStatus === "accept")) return "PAID";
  if (["deny", "cancel", "failure"].includes(transactionStatus)) return "FAILED";
  if (transactionStatus === "expire") return "EXPIRED";
  return transactionStatus === "challenge" ? "CHALLENGE" : "PENDING";
}

export async function applyMidtransNotification(input: {
  orderId: string; statusCode: string; grossAmount: string; signatureKey: string;
  transactionStatus: string; fraudStatus?: string; paymentType?: string; transactionId?: string;
  rawPayload: Record<string, unknown>;
}) {
  const payment = await prisma.payment.findFirst({ where: { orderId: input.orderId, provider: "MIDTRANS", connection: { provider: "MIDTRANS", status: "CONNECTED" } }, select: { id: true, registrationId: true, status: true, amount: true, connection: { select: { encryptedSecret: true } } } });
  if (!payment?.connection) throw new Error("Order pembayaran tidak ditemukan.");
  const serverKey = decryptPaymentSecret(payment.connection.encryptedSecret);
  if (!verifyMidtransSignature(input, serverKey)) throw new Error("Signature pembayaran tidak valid.");
  const status = mapMidtransStatus(input.transactionStatus, input.fraudStatus);
  return prisma.$transaction(async (tx) => {
    const current = await tx.payment.findUniqueOrThrow({ where: { id: payment.id }, select: { id: true, registrationId: true, status: true, amount: true } });
    if (new Prisma.Decimal(input.grossAmount).comparedTo(current.amount) !== 0) throw new Error("Nominal pembayaran tidak cocok.");
    if (current.status === "PAID" && status !== "PAID") return { status: current.status };
    const updated = await tx.payment.update({ where: { id: current.id }, data: { status, externalId: input.transactionId ?? null, paymentMethod: input.paymentType ?? null, paidAt: status === "PAID" ? new Date() : null, rawPayload: input.rawPayload as Prisma.InputJsonValue } });
    const registrationData = status === "PAID"
      ? { paymentStatus: status, status: "CONFIRMED" as const, holdExpiresAt: null }
        : { paymentStatus: status };
    await tx.registration.update({ where: { id: current.registrationId }, data: registrationData });
    if (status === "FAILED" || status === "EXPIRED") {
      const released = await tx.registration.updateMany({ where: { id: current.registrationId, status: "PENDING_PAYMENT", quotaReleasedAt: null }, data: { status: "EXPIRED", paymentStatus: status, quotaReleasedAt: new Date() } });
      if (released.count === 1) {
        const registration = await tx.registration.findUniqueOrThrow({ where: { id: current.registrationId }, select: { eventId: true } });
        await tx.event.update({ where: { id: registration.eventId }, data: { registeredCount: { decrement: 1 } } });
      }
    }
    return { status: updated.status };
  });
}
