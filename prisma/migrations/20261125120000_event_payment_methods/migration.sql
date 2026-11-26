CREATE TYPE "event_payment_method" AS ENUM ('GATEWAY', 'BANK_TRANSFER', 'QRIS', 'BANK_AND_QRIS');
CREATE TYPE "payment_proof_status" AS ENUM ('PENDING', 'APPROVED', 'REJECTED');

ALTER TABLE "events"
  ADD COLUMN "paymentMethod" "event_payment_method" NOT NULL DEFAULT 'GATEWAY',
  ADD COLUMN "bankName" VARCHAR(100),
  ADD COLUMN "bankAccountNumber" VARCHAR(40),
  ADD COLUMN "bankAccountName" VARCHAR(160),
  ADD COLUMN "paymentInstructions" TEXT,
  ADD COLUMN "qrisImageUrl" TEXT,
  ADD COLUMN "paymentConnectionId" UUID;

CREATE TABLE "payment_connections" (
  "id" UUID NOT NULL DEFAULT gen_random_uuid(),
  "tenantId" UUID NOT NULL,
  "provider" "payment_provider" NOT NULL,
  "label" VARCHAR(120) NOT NULL,
  "encryptedSecret" TEXT NOT NULL,
  "publicKey" VARCHAR(255),
  "mode" VARCHAR(20) NOT NULL DEFAULT 'SANDBOX',
  "status" VARCHAR(30) NOT NULL DEFAULT 'CONNECTED',
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" TIMESTAMP(3) NOT NULL,
  CONSTRAINT "payment_connections_pkey" PRIMARY KEY ("id")
);
CREATE UNIQUE INDEX "payment_connections_tenantId_provider_key" ON "payment_connections"("tenantId", "provider");
CREATE INDEX "payment_connections_tenantId_status_idx" ON "payment_connections"("tenantId", "status");
ALTER TABLE "payment_connections" ADD CONSTRAINT "payment_connections_tenantId_fkey" FOREIGN KEY ("tenantId") REFERENCES "tenants"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "events" ADD CONSTRAINT "events_paymentConnectionId_fkey" FOREIGN KEY ("paymentConnectionId") REFERENCES "payment_connections"("id") ON DELETE SET NULL ON UPDATE CASCADE;

CREATE TABLE "payment_proofs" (
  "id" UUID NOT NULL DEFAULT gen_random_uuid(),
  "tenantId" UUID NOT NULL,
  "eventId" UUID NOT NULL,
  "registrationId" UUID NOT NULL,
  "url" TEXT NOT NULL,
  "path" VARCHAR(512) NOT NULL,
  "status" "payment_proof_status" NOT NULL DEFAULT 'PENDING',
  "rejectionReason" TEXT,
  "reviewedAt" TIMESTAMP(3),
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" TIMESTAMP(3) NOT NULL,
  CONSTRAINT "payment_proofs_pkey" PRIMARY KEY ("id")
);
CREATE INDEX "payment_proofs_eventId_status_createdAt_idx" ON "payment_proofs"("eventId", "status", "createdAt");
CREATE INDEX "payment_proofs_registrationId_createdAt_idx" ON "payment_proofs"("registrationId", "createdAt");
ALTER TABLE "payment_proofs" ADD CONSTRAINT "payment_proofs_tenantId_fkey" FOREIGN KEY ("tenantId") REFERENCES "tenants"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "payment_proofs" ADD CONSTRAINT "payment_proofs_eventId_fkey" FOREIGN KEY ("eventId") REFERENCES "events"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "payment_proofs" ADD CONSTRAINT "payment_proofs_registrationId_fkey" FOREIGN KEY ("registrationId") REFERENCES "registrations"("id") ON DELETE CASCADE ON UPDATE CASCADE;

ALTER TABLE "payments" ADD COLUMN "connectionId" UUID;
CREATE INDEX "payments_connectionId_idx" ON "payments"("connectionId");
ALTER TABLE "payments" ADD CONSTRAINT "payments_connectionId_fkey" FOREIGN KEY ("connectionId") REFERENCES "payment_connections"("id") ON DELETE SET NULL ON UPDATE CASCADE;
