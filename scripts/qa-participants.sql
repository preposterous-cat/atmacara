-- Development-only fixture for Participant workspace walkthroughs.
-- Replace <EVENT_UUID> before running. Run cleanup first if reusing an event.
-- This intentionally creates no Payment, Attendance, or EmailRecipient rows.

BEGIN;

-- Cleanup only rows marked by this fixture. Never run against production.
WITH removed AS (
  DELETE FROM "registrations"
  WHERE "source" = 'qa-participant-workspace'
  RETURNING "eventId", "status"
), released AS (
  SELECT "eventId", count(*) AS amount
  FROM removed
  WHERE "status" IN ('CONFIRMED', 'PENDING_APPROVAL', 'PENDING_PAYMENT')
  GROUP BY "eventId"
)
UPDATE "events" e
SET "registeredCount" = GREATEST(0, e."registeredCount" - released.amount)
FROM released
WHERE e."id" = released."eventId";

INSERT INTO "registrations" (
  "id", "tenantId", "eventId", "attendeeName", "attendeeEmail", "attendeePhone",
  "attendeeOrganization", "attendeeJobTitle", "registrationCode", "qrToken",
  "status", "paymentStatus", "quantity", "amount", "currency", "source", "updatedAt"
)
VALUES
  ('00000000-0000-4000-8000-000000000001', (SELECT "tenantId" FROM "events" WHERE "id" = '<EVENT_UUID>'::uuid), '<EVENT_UUID>', 'QA Peserta Confirmed', 'qa-participant-confirmed@example.test', '081200000001', 'QA Workspace', 'Peserta', 'QA-CONFIRMED-01', 'qa-qr-confirmed-01', 'CONFIRMED', 'NOT_REQUIRED', 1, 0, 'IDR', 'qa-participant-workspace', CURRENT_TIMESTAMP),
  ('00000000-0000-4000-8000-000000000002', (SELECT "tenantId" FROM "events" WHERE "id" = '<EVENT_UUID>'::uuid), '<EVENT_UUID>', 'QA Peserta Waitlist', 'qa-participant-waitlist@example.test', '081200000002', 'QA Workspace', 'Peserta', 'QA-WAITLIST-01', 'qa-qr-waitlist-01', 'WAITLISTED', 'NOT_REQUIRED', 1, 0, 'IDR', 'qa-participant-workspace', CURRENT_TIMESTAMP),
  ('00000000-0000-4000-8000-000000000003', (SELECT "tenantId" FROM "events" WHERE "id" = '<EVENT_UUID>'::uuid), '<EVENT_UUID>', 'QA Peserta Approval', 'qa-participant-approval@example.test', '081200000003', 'QA Workspace', 'Peserta', 'QA-APPROVAL-01', 'qa-qr-approval-01', 'PENDING_APPROVAL', 'NOT_REQUIRED', 1, 0, 'IDR', 'qa-participant-workspace', CURRENT_TIMESTAMP),
  ('00000000-0000-4000-8000-000000000004', (SELECT "tenantId" FROM "events" WHERE "id" = '<EVENT_UUID>'::uuid), '<EVENT_UUID>', 'QA Peserta Cancelled', 'qa-participant-cancelled@example.test', '081200000004', 'QA Workspace', 'Peserta', 'QA-CANCELLED-01', 'qa-qr-cancelled-01', 'CANCELLED', 'NOT_REQUIRED', 1, 0, 'IDR', 'qa-participant-workspace', CURRENT_TIMESTAMP);

UPDATE "events" SET "registeredCount" = "registeredCount" + 2
WHERE "id" = '<EVENT_UUID>'::uuid;

COMMIT;

-- Cleanup after walkthrough:
-- DELETE FROM "registrations" WHERE "source" = 'qa-participant-workspace';
