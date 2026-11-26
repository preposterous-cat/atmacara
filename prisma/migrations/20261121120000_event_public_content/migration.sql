ALTER TABLE "events"
  ADD COLUMN "eventPeople" JSONB,
  ADD COLUMN "agenda" JSONB,
  ADD COLUMN "organizerContact" JSONB,
  ADD COLUMN "eventPartners" JSONB;
