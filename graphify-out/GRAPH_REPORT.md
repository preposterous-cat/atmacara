# Graph Report - manage-event  (2026-11-22)

## Corpus Check
- cluster-only mode — file stats not available

## Summary
- 1571 nodes · 4773 edges · 83 communities (67 shown, 16 thin omitted)
- Extraction: 100% EXTRACTED · 0% INFERRED · 0% AMBIGUOUS · INFERRED: 16 edges (avg confidence: 0.85)
- Token cost: 0 input · 0 output

## Graph Freshness
- Built from commit: `557766b0`
- Run `git rev-parse HEAD` and compare to check if the graph is stale.
- Run `graphify update .` after code changes (no API cost).

## Community Hubs (Navigation)
- sidebar-nav.tsx
- runAction
- services/certificate.ts
- AppError
- Card
- services/attendance.ts
- lucide-react
- services/registration.ts
- public-registration-form.tsx
- dashboard/page.tsx
- auth.ts
- 20261115125346_init/migration.sql
- services/survey.ts
- [eventSlug]/page.tsx
- admin/page.tsx
- settings-page.tsx
- actions/team.ts
- errors.ts
- check-in-scanner.tsx
- actions/event.ts
- event-form.tsx
- services/team.ts
- session.ts
- app/page.tsx
- expense-manager.tsx
- UI Component Config
- finance/page.tsx
- CardContent
- assertTenantRole
- services/storage.ts
- my-tickets/page.tsx
- dependencies
- catalog-browser.tsx
- signup-form.tsx
- survey-manager.tsx
- package.json
- compilerOptions
- PetalMark
- services/reports.ts
- uploadEventAsset
- "survey_questions"
- auth-shell.tsx
- "users"
- post-event.ts
- actions/survey.ts
- "events"
- prisma.ts
- attendee.ts
- RouteError
- dashboard/events/page.tsx
- server.ts
- "attendances"
- survey-form.tsx
- "subscriptions"
- post-event-panel.tsx
- Meeting Access Control
- scripts
- "tenants"
- next
- actions/workspace-search.ts
- auth_sync_trigger.sql
- eslint.config.mjs
- dotenv
- "audit_logs"
- "event_expenses"
- "event_staff"
- "tenant_invitations"
- pg@^8.23.1
- @prisma/client@^7.10.1
- qrcode.react
- react-dom@19.3.0
- recharts
- shadcn@^4.23.0
- tw-animate-css@^1.4.0

## God Nodes (most connected - your core abstractions)
1. `next` - 83 edges
2. `AppError` - 75 edges
3. `lucide-react` - 69 edges
4. `react` - 69 edges
5. `Card()` - 58 edges
6. `runAction()` - 58 edges
7. `requireCurrentUser()` - 54 edges
8. `CardContent()` - 53 edges
9. `parseInput()` - 49 edges
10. `CardHeader()` - 48 edges

## Surprising Connections (you probably didn't know these)
- `handleSave()` --calls--> `saveCertificateTemplateAction()`  [EXTRACTED]
  components/certificate/certificate-template-editor.tsx → actions/certificate.ts
- `onSubmit()` --calls--> `registerForEventAction()`  [EXTRACTED]
  components/registration/public-registration-form.tsx → actions/registration.ts
- `handleExport()` --calls--> `exportEventAttendeesAction()`  [EXTRACTED]
  components/events/export-attendees-button.tsx → actions/reports.ts
- `handleSave()` --calls--> `saveSurveyAction()`  [EXTRACTED]
  components/survey/survey-manager.tsx → actions/survey.ts
- `changePasswordAction()` --calls--> `runAction()`  [EXTRACTED]
  actions/account.ts → lib/action-result.ts

## Import Cycles
- None detected.

## Communities (83 total, 16 thin omitted)

### Community 0 - "sidebar-nav.tsx"
Cohesion: 0.06
Nodes (48): signOut(), loadSidebarBadgesAction(), HeaderNotifications(), DashboardLayout(), SidebarNavigation(), ROLE_LABELS, SidebarProfile(), SignOutButton() (+40 more)

### Community 1 - "runAction"
Cohesion: 0.10
Nodes (41): closeSessionAction(), CloseSessionActionInput, closeSessionSchema, eventIdSchema, getCheckInOverviewAction(), getRequestMetadata(), openSessionAction(), OpenSessionActionInput (+33 more)

### Community 2 - "services/certificate.ts"
Cohesion: 0.07
Nodes (50): ALIGN_OPTIONS, CertificateTemplateEditor(), handleSave(), colorInputValue(), NumberField(), sampleDate(), scaleFields(), CERTIFICATE_FIELD_KEYS (+42 more)

### Community 3 - "AppError"
Cohesion: 0.11
Nodes (36): AppError, MARKDOWN_MAX_LENGTH, sanitizeMarkdown(), archiveEvent(), closeRegistration(), compact(), createEvent(), CreateEventInput (+28 more)

### Community 4 - "Card"
Cohesion: 0.17
Nodes (28): StatCard(), BackLink(), CertificatePage(), CertificatePageSection(), CertificatePageSkeleton(), metadata, StatCard(), MetricCard() (+20 more)

### Community 5 - "services/attendance.ts"
Cohesion: 0.08
Nodes (38): isValidQrToken(), isValidTicketCode(), ATTENDANCE_EVENT_STATUSES, AttendanceOverview, AttendanceRow, attendanceSelect, AttendanceSessionSummary, AttendanceTotals (+30 more)

### Community 6 - "lucide-react"
Cohesion: 0.14
Nodes (18): publishEventAction(), FormSkeleton(), metadata, NewEventPage(), NewEventSection(), AREA_META, ViewerArea, CopyButton() (+10 more)

### Community 7 - "services/registration.ts"
Cohesion: 0.09
Nodes (38): getCode(), getPrismaErrorCode(), getUniqueTarget(), isActiveTicketCollision(), isConnectionPoolTimeout(), isRetryableWriteConflict(), isTicketValueCollision(), isUniqueViolation() (+30 more)

### Community 8 - "public-registration-form.tsx"
Cohesion: 0.12
Nodes (30): EditEventPage(), EditEventSection(), FormSkeleton(), metadata, RegistrationPanel(), EventForm(), EventFormDefaults, MeetingNotice() (+22 more)

### Community 9 - "dashboard/page.tsx"
Cohesion: 0.10
Nodes (32): buildTrend(), DashboardMetrics, DashboardPage(), EventsSection(), EventsSkeleton(), formatChartDate(), formatChartLabel(), getActivityItems() (+24 more)

### Community 10 - "auth.ts"
Cohesion: 0.11
Nodes (28): AuthResult, emailSchema, mirrorUser(), passwordSchema, signInSchema, signInWithEmail(), signInWithGoogle(), signUpSchema (+20 more)

### Community 11 - "20261115125346_init/migration.sql"
Cohesion: 0.11
Nodes (33): "background_jobs", background_jobs_idempotencyKey_key, background_jobs_qstashMessageId_key, background_jobs_status_scheduledAt_priority_idx, background_jobs_tenantId_type_status_idx, "payments", payments_eventId_status_paidAt_idx, payments_externalId_idx (+25 more)

### Community 12 - "services/survey.ts"
Cohesion: 0.10
Nodes (28): AnswerRow, getEventForManager(), getSurveyManager(), getSurveyRecap(), isEmptyAnswer(), isRecord(), ManagerEventRow, managerEventSelect (+20 more)

### Community 13 - "[eventSlug]/page.tsx"
Cohesion: 0.12
Nodes (30): BackLink(), DetailItem(), DetailSkeleton(), EventDetailPage(), EventDetailSection(), metadata, PLATFORM_LABELS, TYPE_LABELS (+22 more)

### Community 14 - "admin/page.tsx"
Cohesion: 0.15
Nodes (19): AdminSection(), metadata, PlanBar(), TENANT_STATUS_LABELS, TENANT_STATUS_VARIANTS, TenantRow(), Table(), TableBody() (+11 more)

### Community 15 - "settings-page.tsx"
Cohesion: 0.09
Nodes (33): changePasswordAction(), requestEmailChangeAction(), NotificationPreferencesInput, preferencesSchema, updateNotificationPreferencesAction(), profileSchema, updateProfileAction(), UpdateProfileInput (+25 more)

### Community 16 - "actions/team.ts"
Cohesion: 0.10
Nodes (25): acceptInvitationSchema, AcceptTeamInvitationInput, assignableRoleSchema, inviteSchema, inviteTeamMemberAction(), InviteTeamMemberInput, resendInvitationSchema, resendTeamInvitationAction() (+17 more)

### Community 17 - "errors.ts"
Cohesion: 0.12
Nodes (19): emailSchema, passwordSchema, ExportFinanceReportInput, financeReportSchema, exportEventAttendeesAction(), ExportEventAttendeesActionInput, exportEventAttendeesSchema, uploadEventAssetAction() (+11 more)

### Community 18 - "check-in-scanner.tsx"
Cohesion: 0.12
Nodes (23): BackLink(), CheckInPage(), CheckInSection(), CheckInSkeleton(), EVENT_TYPE_MODES, getEventPhase(), metadata, CameraState (+15 more)

### Community 19 - "actions/event.ts"
Cohesion: 0.09
Nodes (23): CreateEventActionInput, createEventSchema, eventFieldsSchema, eventIdSchema, eventStatusSchema, eventTypeSchema, ListEventsActionInput, listEventsSchema (+15 more)

### Community 20 - "event-form.tsx"
Cohesion: 0.10
Nodes (20): EMPTY_DEFAULTS, onSubmit(), eventFormSchema, EventFormValues, eventTypeOptions, isHttpUrl(), onlinePlatformOptions, OnlinePlatformValue (+12 more)

### Community 21 - "services/team.ts"
Cohesion: 0.10
Nodes (30): auditLabel(), avatarClasses, Head(), Member, roleClasses, SortKey, Status(), buildInvitationHtml() (+22 more)

### Community 22 - "session.ts"
Cohesion: 0.12
Nodes (20): cancelRegistrationAction(), CancelRegistrationActionInput, cancelRegistrationSchema, getRequestMetadata(), registerForEventAction(), RegisterForEventActionInput, registerForEventSchema, uuidSchema (+12 more)

### Community 23 - "app/page.tsx"
Cohesion: 0.11
Nodes (24): CAPABILITIES, CAPABILITY_TINTS, FAQS, FLOW_STEPS, FLOW_TINTS, GUARANTEE_FOOTNOTES, GUARANTEES, HeroGuaranteePanel() (+16 more)

### Community 24 - "expense-manager.tsx"
Cohesion: 0.15
Nodes (20): createExpenseAction(), CreateExpenseInput, reviewExpenseAction(), ReviewExpenseInput, exportFinanceReportAction(), uploadExpenseReceiptAction(), CATEGORY_LABELS, ExpenseManager() (+12 more)

### Community 25 - "UI Component Config"
Cohesion: 0.09
Nodes (21): aliases, components, hooks, lib, ui, utils, iconLibrary, menuAccent (+13 more)

### Community 26 - "finance/page.tsx"
Cohesion: 0.11
Nodes (28): FinancePage(), metadata, Metric(), one(), Pagination(), SearchParams, STATUS_LABELS, STATUS_TONE (+20 more)

### Community 27 - "CardContent"
Cohesion: 0.18
Nodes (19): ExpensesPage(), metadata, Summary(), labels, metadata, ReconciliationPage(), FinanceReportsPage(), metadata (+11 more)

### Community 28 - "assertTenantRole"
Cohesion: 0.19
Nodes (12): assertTenantRole(), CHECK_IN_OPERATOR_ROLES, DbClient, FINANCE_ROLES, INACTIVE_TENANT_STATUSES, TENANT_MEMBER_ROLES, audit(), createExpense() (+4 more)

### Community 29 - "services/storage.ts"
Cohesion: 0.18
Nodes (19): ImageUploadField(), handleFile(), isAllowedMimeType(), CERTIFICATE_BACKGROUND_MAX_BYTES, EVENT_ASSET_ALLOWED_MIME_TYPES, EVENT_ASSET_BUCKET, EVENT_ASSET_MAX_BYTES, EventAssetKind (+11 more)

### Community 30 - "my-tickets/page.tsx"
Cohesion: 0.17
Nodes (18): AdminPage(), AdminSkeleton(), metadata, MyTicketsPage(), MyTicketsSection(), MyTicketsSkeleton(), Stat(), TicketGroup() (+10 more)

### Community 31 - "dependencies"
Cohesion: 0.10
Nodes (21): dependencies, @base-ui/react@^1.9.0, class-variance-authority@^0.7.1, cn@^0.5.2, @hookform/resolvers@^7.0.5, lucide-react@^1.70.0, next@16.4.5, next-themes@^0.4.6 (+13 more)

### Community 32 - "catalog-browser.tsx"
Cohesion: 0.14
Nodes (18): AvailabilityFilter, CatalogBrowser(), CatalogBrowserProps, CatalogCard(), describeLocation(), EmptyState(), LocationIcon(), MONTHS_SHORT (+10 more)

### Community 33 - "signup-form.tsx"
Cohesion: 0.36
Nodes (13): AUTH_FIELD_CLASS, AuthDivider(), AuthError(), AuthLogo(), GoogleGlyph(), SocialButton(), LoginForm(), PasswordInput() (+5 more)

### Community 34 - "survey-manager.tsx"
Cohesion: 0.14
Nodes (10): newQuestion(), QUESTION_TYPE_LABELS, SurveyManager(), changeQuestionType(), handleSave(), toEditableQuestions(), alertVariants, badgeVariants (+2 more)

### Community 35 - "package.json"
Cohesion: 0.15
Nodes (18): devDependencies, tailwindcss@^4, @tailwindcss/turbopack@^4, @types/node@^20, @types/pg@^8.23.1, @types/react@^19, @types/react-dom@^19, typescript@^5 (+10 more)

### Community 36 - "compilerOptions"
Cohesion: 0.11
Nodes (18): compilerOptions, allowJs, esModuleInterop, incremental, isolatedModules, jsx, lib, module (+10 more)

### Community 37 - "PetalMark"
Cohesion: 0.24
Nodes (13): ATTENDEE_FLOW, CatalogSection(), CatalogSkeleton(), EventsCatalogPage(), Logo(), metadata, TRUST_ITEMS, LegalLayout() (+5 more)

### Community 38 - "services/reports.ts"
Cohesion: 0.16
Nodes (14): RFC-4180, EVENT_MANAGER_ROLES, escapeCsvValue(), toCsv(), formatDateCompact(), formatDateTimeCompact(), getCompactParts(), ATTENDANCE_METHOD_LABELS (+6 more)

### Community 39 - "uploadEventAsset"
Cohesion: 0.17
Nodes (16): ImageDimensions, JPEG_SOF_MARKERS, PNG_SIGNATURE, readImageDimensions(), readJpegSize(), readPngSize(), startsWith(), createStoragePath() (+8 more)

### Community 40 - ""survey_questions""
Cohesion: 0.12
Nodes (17): "survey_answers", survey_answers_questionId_valueNumber_idx, survey_answers_responseId_questionId_key, survey_answers_tenantId_idx, "survey_questions", survey_questions_dependsOnQuestionId_idx, survey_questions_surveyId_key_key, survey_questions_surveyId_order_key (+9 more)

### Community 41 - "auth-shell.tsx"
Cohesion: 0.21
Nodes (13): LoginPage(), LoginSection(), LoginSkeleton(), metadata, normalizeNextPath(), metadata, SignupPage(), AuthBrandPanel() (+5 more)

### Community 42 - ""users""
Cohesion: 0.13
Nodes (16): "email_campaigns", email_campaigns_eventId_type_createdAt_idx, email_campaigns_tenantId_status_scheduledAt_idx, "email_recipients", email_recipients_campaignId_email_key, email_recipients_campaignId_status_idx, email_recipients_email_idx, "file_assets" (+8 more)

### Community 43 - "post-event.ts"
Cohesion: 0.15
Nodes (14): EventFlags, loadPostEventViews(), PostEventCertificateReason, PostEventRegistrationInput, PostEventSurveyReason, PostEventSurveyState, PostEventSurveyView, QuestionRow (+6 more)

### Community 44 - "actions/survey.ts"
Cohesion: 0.15
Nodes (14): eventIdSchema, requestContext(), SaveSurveyActionInput, saveSurveySchema, submitSurveyAction(), SubmitSurveyActionInput, submitSurveySchema, surveyQuestionSchema (+6 more)

### Community 45 - ""events""
Cohesion: 0.14
Nodes (15): "certificate_templates", certificate_templates_eventId_isActive_idx, certificate_templates_tenantId_idx, "certificates", certificates_certificateNumber_key, certificates_eventId_status_idx, certificates_registrationId_key, certificates_tenantId_issuedAt_idx (+7 more)

### Community 46 - "prisma.ts"
Cohesion: 0.14
Nodes (9): globalForPrisma, prisma, CatalogRow, catalogSelect, INACTIVE_TENANT_STATUSES, PUBLIC_CATALOG_LIMIT, PublicEventsCatalog, VISIBLE_EVENT_STATUSES (+1 more)

### Community 47 - "attendee.ts"
Cohesion: 0.19
Nodes (14): ConfirmedAttendeeAccess, getConfirmedAttendeeAccess(), getMyRegistrations(), loadVirtualBackgrounds(), MyRegistrations, MyRegistrationTotals, MyTicket, MyTicketEvent (+6 more)

### Community 48 - "RouteError"
Cohesion: 0.27
Nodes (7): AuditLogError(), DashboardError(), CertificateError(), CheckInError(), EventError(), SettingsError(), RouteError()

### Community 49 - "dashboard/events/page.tsx"
Cohesion: 0.22
Nodes (11): EmptyEvents(), EventsContent(), EventsListSkeleton(), EventsPage(), metadata, Pagination(), SearchParams, EventStatusBadge() (+3 more)

### Community 50 - "server.ts"
Cohesion: 0.25
Nodes (9): createClient(), getSupabaseEnv(), CACHE_HEADERS, updateSession(), withSessionCookies(), @supabase/ssr@^0.12.7, config, proxy() (+1 more)

### Community 51 - ""attendances""
Cohesion: 0.14
Nodes (13): "attendance_sessions", attendance_sessions_eventId_status_idx, attendance_sessions_tenantId_opensAt_idx, "attendances", attendances_ad_hoc_uq, attendances_clientEventId_key, attendances_eventId_checkedInAt_idx, attendances_registrationId_sessionId_key (+5 more)

### Community 52 - "survey-form.tsx"
Cohesion: 0.27
Nodes (8): AnswerValue, initialAnswers(), isBlank(), RatingInput(), SurveyForm(), handleSubmit(), MarkdownEditor(), Textarea()

### Community 53 - ""subscriptions""
Cohesion: 0.17
Nodes (12): "plans", plans_code_key, plans_isActive_sortOrder_idx, "subscriptions", subscriptions_externalId_key, subscriptions_planId_idx, subscriptions_status_currentPeriodEnd_idx, subscriptions_tenantId_status_idx (+4 more)

### Community 54 - "post-event-panel.tsx"
Cohesion: 0.27
Nodes (10): base64ToBytes(), CertificateDownloadButton(), handleDownload(), CERTIFICATE_REASON_TEXT, CertificateBlock(), PostEventPanel(), StatusMessage(), SURVEY_REASON_TEXT (+2 more)

### Community 55 - "Meeting Access Control"
Cohesion: 0.29
Nodes (5): getMeetingAccess(), hidden(), MEETING_UNLOCK_MINUTES, MeetingAccess, MeetingAccessReason

### Community 56 - "scripts"
Cohesion: 0.18
Nodes (11): scripts, build, db:deploy, db:generate, db:migrate, db:push, db:studio, dev (+3 more)

### Community 57 - ""tenants""
Cohesion: 0.18
Nodes (11): "memberships", memberships_tenantId_role_status_idx, memberships_tenantId_userId_key, memberships_userId_status_idx, "tenant_domains", tenant_domains_hostname_key, tenant_domains_tenantId_isPrimary_idx, "tenants" (+3 more)

### Community 58 - "next"
Cohesion: 0.05
Nodes (43): GET(), ActivityContent(), ActivityList(), ActivityPage(), ActivitySkeleton(), getKind(), metadata, AuditLogContent() (+35 more)

### Community 59 - "actions/workspace-search.ts"
Cohesion: 0.42
Nodes (6): searchSchema, searchWorkspaceAction(), STATUS_LABELS, WORKSPACE_PAGES, WorkspaceSearchItem, searchTenantEvents()

### Community 60 - "auth_sync_trigger.sql"
Cohesion: 0.48
Nodes (4): on_auth_user_created, on_auth_user_deleted, public.soft_delete_auth_user(), public.sync_auth_user()

### Community 61 - "eslint.config.mjs"
Cohesion: 0.33
Nodes (5): eslintConfig, eslint@^9, eslint-config-next@16.4.5, eslint, eslint-config-next

### Community 62 - "dotenv"
Cohesion: 0.40
Nodes (4): dotenv@^18.0.10, prisma@^7.10.1, dotenv, prisma

### Community 63 - ""audit_logs""
Cohesion: 0.40
Nodes (5): "audit_logs", audit_logs_action_createdAt_idx, audit_logs_actorId_createdAt_idx, audit_logs_entityType_entityId_idx, audit_logs_tenantId_createdAt_idx

### Community 64 - ""event_expenses""
Cohesion: 0.70
Nodes (4): "event_expenses", event_expenses_createdById_createdAt_idx, event_expenses_tenantId_eventId_status_idx, event_expenses_tenantId_status_incurredAt_idx

### Community 65 - ""event_staff""
Cohesion: 0.50
Nodes (4): "event_staff", event_staff_eventId_userId_key, event_staff_tenantId_idx, event_staff_userId_role_idx

### Community 66 - ""tenant_invitations""
Cohesion: 0.50
Nodes (4): "tenant_invitations", tenant_invitations_status_expiresAt_idx, tenant_invitations_tenantId_email_status_idx, tenant_invitations_token_key

## Knowledge Gaps
- **1 isolated node(s):** `RFC-4180`
  These have ≤1 connection - possible missing edges. (Counts symbols only; 461 node(s) total have ≤1 connection when file, concept and rationale nodes are included.)
- **16 thin communities (<3 nodes) omitted from report** — run `graphify query` to explore isolated nodes.

## Suggested Questions
_Questions this graph is uniquely positioned to answer:_

- **Why does `next` connect `next` to `sidebar-nav.tsx`, `runAction`, `services/certificate.ts`, `Card`, `lucide-react`, `public-registration-form.tsx`, `dashboard/page.tsx`, `auth.ts`, `[eventSlug]/page.tsx`, `admin/page.tsx`, `settings-page.tsx`, `actions/team.ts`, `errors.ts`, `check-in-scanner.tsx`, `event-form.tsx`, `services/team.ts`, `session.ts`, `app/page.tsx`, `expense-manager.tsx`, `finance/page.tsx`, `CardContent`, `services/storage.ts`, `my-tickets/page.tsx`, `dependencies`, `catalog-browser.tsx`, `signup-form.tsx`, `survey-manager.tsx`, `package.json`, `PetalMark`, `auth-shell.tsx`, `actions/survey.ts`, `dashboard/events/page.tsx`, `server.ts`, `survey-form.tsx`, `actions/workspace-search.ts`?**
  _High betweenness centrality (0.122) - this node is a cross-community bridge._
- **What connects `RFC-4180` to the rest of the system?**
  _1 weakly-connected nodes found - possible missing edges._
- **Should `sidebar-nav.tsx` be split into smaller, more focused modules?**
  _Cohesion score 0.060528559249786874 - nodes in this community are weakly interconnected._
- **Why does `lucide-react` connect `lucide-react` to `sidebar-nav.tsx`, `services/certificate.ts`, `Card`, `public-registration-form.tsx`, `dashboard/page.tsx`, `[eventSlug]/page.tsx`, `admin/page.tsx`, `settings-page.tsx`, `check-in-scanner.tsx`, `event-form.tsx`, `services/team.ts`, `session.ts`, `app/page.tsx`, `expense-manager.tsx`, `finance/page.tsx`, `CardContent`, `services/storage.ts`, `my-tickets/page.tsx`, `dependencies`, `catalog-browser.tsx`, `signup-form.tsx`, `survey-manager.tsx`, `package.json`, `PetalMark`, `auth-shell.tsx`, `RouteError`, `dashboard/events/page.tsx`, `survey-form.tsx`, `post-event-panel.tsx`, `next`, `actions/workspace-search.ts`?**
  _High betweenness centrality (0.080) - this node is a cross-community bridge._
- **Should `runAction` be split into smaller, more focused modules?**
  _Cohesion score 0.10077519379844961 - nodes in this community are weakly interconnected._
- **Why does `react` connect `lucide-react` to `sidebar-nav.tsx`, `services/certificate.ts`, `Card`, `public-registration-form.tsx`, `dashboard/page.tsx`, `[eventSlug]/page.tsx`, `admin/page.tsx`, `settings-page.tsx`, `check-in-scanner.tsx`, `event-form.tsx`, `services/team.ts`, `session.ts`, `app/page.tsx`, `expense-manager.tsx`, `finance/page.tsx`, `CardContent`, `services/storage.ts`, `my-tickets/page.tsx`, `dependencies`, `catalog-browser.tsx`, `signup-form.tsx`, `survey-manager.tsx`, `package.json`, `PetalMark`, `auth-shell.tsx`, `dashboard/events/page.tsx`, `survey-form.tsx`, `next`, `actions/workspace-search.ts`?**
  _High betweenness centrality (0.052) - this node is a cross-community bridge._
- **Should `services/certificate.ts` be split into smaller, more focused modules?**
  _Cohesion score 0.0734006734006734 - nodes in this community are weakly interconnected._