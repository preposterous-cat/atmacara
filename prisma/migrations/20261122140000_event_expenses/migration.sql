CREATE TYPE "expense_status" AS ENUM ('PENDING', 'APPROVED', 'REJECTED');
CREATE TYPE "expense_category" AS ENUM ('VENUE', 'CATERING', 'PRODUCTION', 'MARKETING', 'TRANSPORT', 'ACCOMMODATION', 'EQUIPMENT', 'SPEAKER', 'ADMINISTRATION', 'OTHER');

CREATE TABLE "event_expenses" (
  "id" UUID NOT NULL,
  "tenantId" UUID NOT NULL,
  "eventId" UUID NOT NULL,
  "createdById" UUID NOT NULL,
  "reviewedById" UUID,
  "category" "expense_category" NOT NULL,
  "description" VARCHAR(500) NOT NULL,
  "amount" DECIMAL(12,2) NOT NULL,
  "currency" VARCHAR(3) NOT NULL DEFAULT 'IDR',
  "receiptUrl" TEXT,
  "receiptPath" VARCHAR(512),
  "status" "expense_status" NOT NULL DEFAULT 'PENDING',
  "reviewNote" VARCHAR(500),
  "incurredAt" TIMESTAMP(3) NOT NULL,
  "reviewedAt" TIMESTAMP(3),
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" TIMESTAMP(3) NOT NULL,
  CONSTRAINT "event_expenses_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "event_expenses_tenantId_fkey" FOREIGN KEY ("tenantId") REFERENCES "tenants"("id") ON DELETE CASCADE ON UPDATE CASCADE,
  CONSTRAINT "event_expenses_eventId_fkey" FOREIGN KEY ("eventId") REFERENCES "events"("id") ON DELETE CASCADE ON UPDATE CASCADE,
  CONSTRAINT "event_expenses_createdById_fkey" FOREIGN KEY ("createdById") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE CASCADE,
  CONSTRAINT "event_expenses_reviewedById_fkey" FOREIGN KEY ("reviewedById") REFERENCES "users"("id") ON DELETE SET NULL ON UPDATE CASCADE
);

CREATE INDEX "event_expenses_tenantId_status_incurredAt_idx" ON "event_expenses"("tenantId", "status", "incurredAt");
CREATE INDEX "event_expenses_tenantId_eventId_status_idx" ON "event_expenses"("tenantId", "eventId", "status");
CREATE INDEX "event_expenses_createdById_createdAt_idx" ON "event_expenses"("createdById", "createdAt");
