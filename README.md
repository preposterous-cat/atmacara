# Atmacara

Event management platform for institutions, campuses, and companies. Atmacara handles the whole lifecycle of an event — publishing, registration, payments, check-in, certificates, surveys, communication, and reporting — inside one multi-tenant workspace.

Built for organizers who need quotas that never oversell, ticket verification that works on event day, and records that survive an audit.

## Why it exists

Running an event usually means stitching together a form, a spreadsheet, a payment screenshot folder, a QR scanner app, and a certificate generator. Each step is a source of duplicate entries, oversold seats, and lost payment records.

Atmacara treats registration, payment, attendance, and reporting as one record from start to finish, so every number in a report traces back to the person and the transaction behind it.

## Features

**Event management**
- Draft, publish, close registration, complete, cancel, or archive an event.
- Online, offline, and hybrid formats with meeting links, venue details, and capacity limits.
- Optional organizer approval before a registration is confirmed.
- Public event page per event (`/[tenantSlug]/[eventSlug]`) with cover image, theme color, SEO fields, and a public event catalog.

**Registration and ticketing**
- Guest checkout without an account; signed-in attendees get tickets under "Tiket Saya".
- Quota enforcement through a single conditional update, so concurrent registrations cannot oversell.
- Cancelled or expired registrations release quota exactly once.
- Duplicate prevention per event and attendee email, backed by a partial unique index.
- Guest ticket recovery by email and phone, plus ticket delivery by email with a QR code.
- Custom registration fields stored per registration.

**Payments (bring your own gateway)**
- Per-event payment method: gateway, manual bank transfer, manual QRIS, or bank transfer + QRIS.
- Organizer-owned Midtrans credentials, stored encrypted with AES-256-GCM and never sent to the browser.
- Midtrans webhook with SHA-512 signature verification and idempotent status transitions.
- Manual payment proof upload to a **private** Supabase Storage bucket (PNG/JPEG, 5 MB limit), read through short-lived signed URLs.
- Proofs require organizer approval before the ticket is considered paid — an uploaded file is not treated as a valid payment.

**Check-in**
- QR scanning with the device camera, manual code entry, and multi-session attendance.
- Online self check-in and offline QR sessions with a live attendance feed across multiple sessions.
- Immutable attendance rows kept separate from the denormalized "checked in" flag.

**Certificates, surveys, and communication**
- PDF certificates generated from a template with recipient fields, unique certificate numbers, and verification codes.
- Surveys for pre-event, post-event, and feedback stages; a survey can gate certificate download.
- Email campaigns to selected registration statuses, with retry handling, provider status classification, and idempotency keys.

**Finance and reporting**
- Event expenses with an approval workflow.
- Payment reconciliation view that surfaces pending, failed, and expired transactions.
- Attendee report (status, payment, check-in) and finance report exported as CSV.

**Workspace and administration**
- Multi-tenant workspaces with roles: owner, admin, organizer, staff, finance.
- Email/password and Google sign-in with Supabase Auth, including email confirmation.
- Team invitations with single-use expiring tokens and transactional email delivery.
- Global search, activity feed, notification badges, and an audit log.
- Super-admin panel for tenant and platform oversight.

## Tech stack

| Layer | Choice |
| --- | --- |
| Framework | Next.js 16 (App Router, Server Actions, Proxy, Turbopack) |
| Language | TypeScript, React 19 |
| Database | PostgreSQL via Prisma 7 with the `pg` driver adapter |
| Auth and storage | Supabase Auth and Supabase Storage |
| Styling | Tailwind CSS 4, shadcn/ui, Base UI |
| Validation | Zod 4 |
| Documents | `pdf-lib` for certificates, `qrcode` for tickets |
| Charts | Recharts |
| Email | Resend |

## Architecture notes

**Multi-tenancy.** Every tenant-owned row carries `tenantId`, and operational queries filter on it. `tenantId` is always derived from the authenticated session, never from user input or the URL alone. `User` is a global identity; roles live on `Membership`, so one person can be an organizer in one workspace and an attendee in another.

**Quota integrity.** `Event.registeredCount` is the single source of truth. Registration runs inside a transaction with a conditional update guarded by the quota, and rolls back when the update affects zero rows. Quota is released once, guarded by `quotaReleasedAt`.

**QR check-in.** `Registration.qrToken` is a unique, high-entropy opaque token; the QR payload contains no sequential IDs and no personal data. Verification happens server-side together with the tenant and event.

**Asynchronous work.** Email campaigns are represented by `BackgroundJob` and campaign recipient rows instead of running inside a request. A protected worker endpoint processes them and can be called by any scheduler. The worker runs in dry-run mode unless `EVENT_COMMUNICATION_WORKER_MODE` is set to `live`.

**Money.** All monetary values use `Decimal(12,2)` with an explicit ISO-4217 currency. Floating point is never used for money.

**Database access.** Prisma bypasses Supabase row-level security, so tenant scoping is enforced in the data-access layer, and the SQL hardening scripts additionally deny direct `anon`/`authenticated` access to public tables.

## Getting started

### Requirements

- Node.js 20.9 or newer
- A Supabase project (PostgreSQL, Auth, Storage)
- Optional: a Midtrans account and a Resend account for payment and email features

### 1. Install dependencies

```bash
npm install
```

`postinstall` runs `prisma generate`. The generated client lives in `lib/generated/prisma` and is not committed.

### 2. Configure environment

```bash
cp .env.example .env.local
```

Fill in the database connection strings, Supabase keys, and site URL. Runtime queries use the Supavisor transaction pooler; migrations use the direct connection. See the comments in `.env.example`.

### 3. Prepare Supabase

Run these scripts once in the Supabase SQL editor, in this order:

1. `prisma/sql/auth_sync_trigger.sql` — mirrors `auth.users` into `public.users`.
2. `prisma/sql/enable_rls.sql` — denies direct client access to application tables.
3. `prisma/sql/storage_event_assets.sql` — public event asset bucket and policies.
4. `prisma/sql/storage_payment_proofs.sql` — private payment proof bucket.

`prisma/sql/post_migrate_constraints.sql` holds partial unique indexes and check constraints that Prisma cannot express. They are already appended to the initial migration, so a fresh `migrate deploy` includes them. Only apply the file by hand when hotfixing an environment that was migrated before the constraints existed; running it outside migration history can make Prisma report schema drift.

### 4. Apply migrations

```bash
npx prisma migrate deploy
```

### 5. Run the app

```bash
npm run dev
```

Open <http://localhost:3000>.

## Scripts

```bash
npm run dev          # development server
npm run build        # production build
npm run start        # serve the production build
npm run lint         # ESLint

npm run db:generate  # regenerate Prisma Client
npm run db:migrate   # create and apply a migration in development
npm run db:deploy    # apply existing migrations
npm run db:push      # push schema without a migration
npm run db:studio    # Prisma Studio
```

## Environment variables

| Variable | Purpose |
| --- | --- |
| `DATABASE_URL` | Runtime connection through the Supavisor transaction pooler |
| `DIRECT_URL` | Direct connection for migrations and introspection |
| `DATABASE_POOL_MAX` | Maximum pooled connections per instance |
| `NEXT_PUBLIC_SUPABASE_URL` | Supabase project URL |
| `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` | Supabase publishable key |
| `NEXT_PUBLIC_SUPABASE_ANON_KEY` | Legacy anon key fallback |
| `SUPABASE_SERVICE_ROLE_KEY` | Server-only key for storage administration; never expose to the browser |
| `NEXT_PUBLIC_SITE_URL` | Canonical origin used in auth callbacks and links |
| `RESEND_API_KEY` | Email delivery |
| `EMAIL_FROM` | Sender address for ticket email and guest ticket recovery when a campaign has no sender |
| `TEAM_INVITATION_FROM` | Sender identity for team invitation email |
| `EVENT_COMMUNICATION_WORKER_MODE` | Set to `live` to actually send campaign email; anything else keeps the worker in dry-run |
| `WORKER_SECRET` | Bearer secret expected by the background worker endpoint |
| `PAYMENT_CREDENTIALS_ENCRYPTION_KEY` | Base64 32-byte key for organizer gateway credentials |
| `MIDTRANS_SERVER_KEY` | Unused legacy key; organizer connections store their own encrypted key |
| `MIDTRANS_CLIENT_KEY` | Unused legacy key |
| `MIDTRANS_IS_PRODUCTION` | Unused legacy switch |

Generate the encryption key with:

```bash
node -e "console.log(require('crypto').randomBytes(32).toString('base64'))"
```

To receive payment notifications, point the Midtrans notification URL at:

```
https://<your-domain>/api/payments/midtrans/notification
```

## Background worker

Email campaigns are processed by a protected endpoint:

```
POST /api/internal/workers/email-campaign
Authorization: Bearer <WORKER_SECRET>
```

The endpoint is safe to retry: campaign recipients carry idempotency keys, and provider responses are classified as sent, retryable, or permanent. Without `EVENT_COMMUNICATION_WORKER_MODE=live`, a run reports the recipient count and sends nothing.

## Project structure

```text
app/            routes: public site, auth, attendee tickets, dashboard, admin, legal, API handlers
actions/        Server Actions grouped by domain (registration, payment, attendance, team, ...)
services/       data-access and business logic (events, payments, certificates, reports, ...)
components/     UI by feature area (dashboard, events, attendance, registration, site, ui)
lib/            auth guards, Prisma client, encryption, validation, formatting, storage helpers
prisma/         schema, migrations, and Supabase SQL setup scripts
proxy.ts        session refresh and optimistic auth check
```

## Security model

- Gateway credentials are encrypted at rest and decrypted only server-side.
- Payment proofs are stored in a private bucket and read through short-lived signed URLs.
- Webhook signatures are verified with a constant-time comparison.
- Authorization is enforced in Server Actions and services, not only in the proxy.
- The proxy never imports Prisma; session checks rely on Supabase JWT claims.

Treat tenant isolation, payment verification, and quota enforcement as trust boundaries: any change touching them needs review and a manual end-to-end check.

## Quality checks

Automated tests are not written yet. Before opening a pull request, run:

```bash
npx tsc --noEmit
npm run lint
npm run build
```

For changes that touch registration, payments, or check-in, also verify the flows manually against a real Supabase project and the Midtrans sandbox.

## Status and roadmap

Implemented end to end: event lifecycle, guest registration, quota safety, multi-method payments with organizer-owned gateways, manual proof review, QR check-in, certificates, surveys, email campaigns, expenses, reconciliation, and CSV reports.

Known gaps:

- Tenant custom domains: the schema supports them; routing and verification are not implemented.
- Waitlist: the event flag and `WAITLISTED` status exist, but a full event rejects registration with `QUOTA_FULL` instead of enrolling the attendee automatically.
- Promo codes: schema and usage counters exist; the redemption flow is not wired up.
- Reminders: `REMINDER_SCHEDULER` exists as a job type; nothing schedules it yet.
- Reconciliation: provider statements are not imported, so matching stays manual.

## Contributing

Issues and pull requests are welcome. Keep changes scoped, follow the existing layering (routes → actions → services), and describe any migration or environment change in the pull request.

Do not commit `.env.local`, credentials, or exported attendee data.

## License

No license has been chosen for this repository yet. Do not assume permission to reuse or redistribute the code until one is added.
