import "server-only";

import { assertTenantRole, EVENT_MANAGER_ROLES } from "@/lib/auth/authorize";
import { encryptPaymentSecret } from "@/lib/payment-secrets";
import { prisma } from "@/lib/prisma";

export async function connectMidtrans(input: { tenantId: string; userId: string; label: string; serverKey: string; clientKey?: string; mode: "SANDBOX" | "PRODUCTION" }) {
  await assertTenantRole(prisma, { tenantId: input.tenantId, userId: input.userId, roles: EVENT_MANAGER_ROLES });
  await prisma.paymentConnection.upsert({
    where: { tenantId_provider: { tenantId: input.tenantId, provider: "MIDTRANS" } },
    create: { tenantId: input.tenantId, provider: "MIDTRANS", label: input.label, encryptedSecret: encryptPaymentSecret(input.serverKey), publicKey: input.clientKey || null, mode: input.mode },
    update: { label: input.label, encryptedSecret: encryptPaymentSecret(input.serverKey), publicKey: input.clientKey || null, mode: input.mode, status: "CONNECTED" },
  });
}
