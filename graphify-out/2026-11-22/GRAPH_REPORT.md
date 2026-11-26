# Graph Report - manage-event  (2026-11-22)

## Corpus Check
- cluster-only mode — file stats not available

## Summary
- 1423 nodes · 4456 edges · 70 communities (62 shown, 8 thin omitted)
- Extraction: 100% EXTRACTED · 0% INFERRED · 0% AMBIGUOUS · INFERRED: 16 edges (avg confidence: 0.85)
- Token cost: 21,690 input · 4,215 output

## Graph Freshness
- Built from commit: `557766b0`
- Run `git rev-parse HEAD` and compare to check if the graph is stale.
- Run `graphify update .` after code changes (no API cost).

## Community Hubs (Navigation)
- Dashboard Navigation Layout
- Finance Expenses Dashboard
- Certificate Template Editor
- Profile & Asset Config
- Event Action Schemas
- Attendance Session Actions
- New Event & Role Nav
- Prisma Error & Slug Utils
- Team Invitation Actions
- Dashboard Metrics Charts
- Check-In & Certificate Actions
- Auth & Account Actions
- Survey Service Layer
- Finance Notifications Storage Actions
- Admin Tenant Management
- Account Settings Page
- My Tickets Admin
- Marketing Home Page
- Authentication UI
- Event Edit Certificate Pages
- Event Form Component
- Team Invitation Email
- Auth Session & Access
- Event Registration Form
- Event Detail Listing
- UI Component Config
- Finance Report CSV
- Authorization & Role Utils
- Core Event Attendance Services
- Runtime Dependencies
- Expense Management
- Event Catalog Browser
- Public Event Page
- TypeScript Config
- Check-In Session Controls
- QR Check-In Scanner
- Survey Manager UI
- Auth Pages & Shell
- Dev Dependencies
- Attendee Service Layer
- Error Boundary Pages
- Audit Log
- Public Events Legal Pages
- Post-Event Survey Flow
- Package Dependencies
- Check-In Page Formatting
- Public Event Catalog Data
- Event Registration Actions
- Survey Action Schemas
- Survey Form UI
- Tenant Invite Page
- Post-Event Panel Certificate
- NPM Scripts
- Tenant Activity Feed
- Workspace Search
- Meeting Access Control
- Team Invite Acceptance
- Legal Pages & Config
- Root App Layout
- ESLint Config
- Settings Page
- Prisma & Env Config
- Privacy Policy Page
- Prisma Client Dependency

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
10. `CardDescription()` - 48 edges

## Surprising Connections (you probably didn't know these)
- `handleSave()` --calls--> `saveCertificateTemplateAction()`  [EXTRACTED]
  components/certificate/certificate-template-editor.tsx → actions/certificate.ts
- `handleExport()` --calls--> `exportEventAttendeesAction()`  [EXTRACTED]
  components/events/export-attendees-button.tsx → actions/reports.ts
- `handleSubmit()` --calls--> `signUpWithTenantAction()`  [EXTRACTED]
  components/auth/signup-form.tsx → actions/onboarding.ts
- `changePasswordAction()` --calls--> `AppError`  [EXTRACTED]
  actions/account.ts → lib/errors.ts
- `requestEmailChangeAction()` --calls--> `AppError`  [EXTRACTED]
  actions/account.ts → lib/errors.ts

## Import Cycles
- None detected.

## Communities (70 total, 8 thin omitted)

### Community 0 - "Dashboard Navigation Layout"
Cohesion: 0.06
Nodes (47): signOut(), loadSidebarBadgesAction(), HeaderNotifications(), DashboardLayout(), SidebarNavigation(), ROLE_LABELS, SidebarProfile(), handleSignOut() (+39 more)

### Community 1 - "Finance Expenses Dashboard"
Cohesion: 0.11
Nodes (50): StatCard(), StatCard(), MetricCard(), ExpensesPage(), metadata, Summary(), FinancePage(), metadata (+42 more)

### Community 2 - "Certificate Template Editor"
Cohesion: 0.07
Nodes (53): ALIGN_OPTIONS, CertificateTemplateEditor(), handleSave(), colorInputValue(), NumberField(), sampleDate(), scaleFields(), ImageUploadField() (+45 more)

### Community 3 - "Profile & Asset Config"
Cohesion: 0.07
Nodes (45): profileSchema, updateProfileAction(), UpdateProfileInput, CERTIFICATE_BACKGROUND_MAX_BYTES, EVENT_ASSET_ALLOWED_MIME_TYPES, EVENT_ASSET_BUCKET, EVENT_ASSET_MAX_BYTES, EventAssetKind (+37 more)

### Community 4 - "Event Action Schemas"
Cohesion: 0.07
Nodes (48): CreateEventActionInput, createEventSchema, eventFieldsSchema, eventIdSchema, eventStatusSchema, eventTypeSchema, ListEventsActionInput, listEventsSchema (+40 more)

### Community 5 - "Attendance Session Actions"
Cohesion: 0.06
Nodes (43): CloseSessionActionInput, closeSessionSchema, eventIdSchema, OpenSessionActionInput, openSessionSchema, ScanTicketActionInput, scanTicketSchema, SelfCheckInActionInput (+35 more)

### Community 6 - "New Event & Role Nav"
Cohesion: 0.12
Nodes (21): publishEventAction(), FormSkeleton(), metadata, NewEventPage(), NewEventSection(), AREA_META, ViewerArea, CopyButton() (+13 more)

### Community 7 - "Prisma Error & Slug Utils"
Cohesion: 0.09
Nodes (36): getCode(), getPrismaErrorCode(), getUniqueTarget(), isActiveTicketCollision(), isConnectionPoolTimeout(), isRetryableWriteConflict(), isTicketValueCollision(), isUniqueViolation() (+28 more)

### Community 8 - "Team Invitation Actions"
Cohesion: 0.08
Nodes (34): acceptInvitationSchema, AcceptTeamInvitationInput, assignableRoleSchema, inviteSchema, inviteTeamMemberAction(), InviteTeamMemberInput, resendInvitationSchema, resendTeamInvitationAction() (+26 more)

### Community 9 - "Dashboard Metrics Charts"
Cohesion: 0.10
Nodes (31): buildTrend(), DashboardMetrics, DashboardPage(), EventsSection(), EventsSkeleton(), formatChartDate(), formatChartLabel(), getActivityItems() (+23 more)

### Community 10 - "Check-In & Certificate Actions"
Cohesion: 0.14
Nodes (32): getCheckInOverviewAction(), getRequestMetadata(), scanTicketAction(), selfCheckInAction(), certificateTemplateSchema, downloadCertificateAction(), eventIdSchema, getCertificateSetupAction() (+24 more)

### Community 11 - "Auth & Account Actions"
Cohesion: 0.13
Nodes (25): emailSchema, passwordSchema, AuthResult, emailSchema, mirrorUser(), passwordSchema, signInSchema, signUpSchema (+17 more)

### Community 12 - "Survey Service Layer"
Cohesion: 0.10
Nodes (29): AnswerRow, getEventForManager(), getSurveyManager(), getSurveyRecap(), isEmptyAnswer(), isRecord(), ManagerEventRow, managerEventSelect (+21 more)

### Community 13 - "Finance Notifications Storage Actions"
Cohesion: 0.11
Nodes (21): ExportFinanceReportInput, financeReportSchema, NotificationPreferencesInput, preferencesSchema, updateNotificationPreferencesAction(), uploadEventAssetAction(), UploadEventAssetActionInput, uploadEventAssetSchema (+13 more)

### Community 14 - "Admin Tenant Management"
Cohesion: 0.14
Nodes (19): AdminSection(), metadata, PlanBar(), TENANT_STATUS_LABELS, TENANT_STATUS_VARIANTS, TenantRow(), Table(), TableBody() (+11 more)

### Community 15 - "Account Settings Page"
Cohesion: 0.13
Nodes (20): changePasswordAction(), requestEmailChangeAction(), BillingSettings(), Field(), getPasswordStrength(), NotificationSection(), NotificationToggle(), PasswordField() (+12 more)

### Community 16 - "My Tickets Admin"
Cohesion: 0.16
Nodes (22): AdminPage(), AdminSkeleton(), metadata, MyTicketsPage(), MyTicketsSection(), MyTicketsSkeleton(), Stat(), TicketGroup() (+14 more)

### Community 17 - "Marketing Home Page"
Cohesion: 0.11
Nodes (24): CAPABILITIES, CAPABILITY_TINTS, FAQS, FLOW_STEPS, FLOW_TINTS, GUARANTEE_FOOTNOTES, GUARANTEES, HeroGuaranteePanel() (+16 more)

### Community 18 - "Authentication UI"
Cohesion: 0.25
Nodes (19): signInWithEmail(), signInWithGoogle(), AUTH_FIELD_CLASS, AuthDivider(), AuthError(), AuthLogo(), GoogleGlyph(), SocialButton() (+11 more)

### Community 19 - "Event Edit Certificate Pages"
Cohesion: 0.20
Nodes (19): BackLink(), CertificatePage(), CertificatePageSection(), CertificatePageSkeleton(), metadata, EditEventPage(), EditEventSection(), FormSkeleton() (+11 more)

### Community 20 - "Event Form Component"
Cohesion: 0.11
Nodes (22): EMPTY_DEFAULTS, onSubmit(), EventFormDefaults, eventFormSchema, EventFormValues, eventTypeOptions, isHttpUrl(), onlinePlatformOptions (+14 more)

### Community 21 - "Team Invitation Email"
Cohesion: 0.14
Nodes (21): buildInvitationHtml(), buildInvitationText(), escapeHtml(), sendTeamInvitationEmail(), TeamInvitationEmailInput, TeamInvitationEmailResult, ASSIGNABLE_TEAM_ROLES, AssignableTeamRole (+13 more)

### Community 22 - "Auth Session & Access"
Cohesion: 0.17
Nodes (12): GET(), getLoginHref(), getViewerHome(), requireSuperAdminViewer(), Viewer, CurrentUser, DashboardTenant, AppErrorCode (+4 more)

### Community 23 - "Event Registration Form"
Cohesion: 0.16
Nodes (18): EventForm(), PublicRegistrationForm(), RegistrationFormValues, registrationSchema, TICKET_STATUS_LABELS, TICKET_STATUS_MESSAGES, FormControl(), FormDescription() (+10 more)

### Community 24 - "Event Detail Listing"
Cohesion: 0.16
Nodes (19): BackLink(), DetailItem(), DetailSkeleton(), EventDetailPage(), EventDetailSection(), metadata, PLATFORM_LABELS, TYPE_LABELS (+11 more)

### Community 25 - "UI Component Config"
Cohesion: 0.09
Nodes (21): aliases, components, hooks, lib, ui, utils, iconLibrary, menuAccent (+13 more)

### Community 26 - "Finance Report CSV"
Cohesion: 0.15
Nodes (18): RFC-4180, escapeCsvValue(), toCsv(), buildFinanceReportCsv(), dateFilter(), expenseDateFilter(), FINANCE_PAGE_SIZE, FinanceFilters (+10 more)

### Community 27 - "Authorization & Role Utils"
Cohesion: 0.11
Nodes (15): CHECK_IN_OPERATOR_ROLES, DbClient, EVENT_MANAGER_ROLES, INACTIVE_TENANT_STATUSES, TENANT_MEMBER_ROLES, formatDateCompact(), formatDateTimeCompact(), getCompactParts() (+7 more)

### Community 28 - "Core Event Attendance Services"
Cohesion: 0.20
Nodes (18): assertTenantRole(), FINANCE_ROLES, AppError, closeAttendanceSession(), createAttendanceSession(), getAttendanceOverview(), getEventOrThrow(), toSessionSummary() (+10 more)

### Community 29 - "Runtime Dependencies"
Cohesion: 0.10
Nodes (21): dependencies, class-variance-authority@^0.7.1, cn@^0.5.2, lucide-react@^1.70.0, next@16.4.5, next-themes@^0.4.6, @prisma/adapter-pg@^7.10.1, react@19.3.0 (+13 more)

### Community 30 - "Expense Management"
Cohesion: 0.18
Nodes (17): createExpenseAction(), CreateExpenseInput, reviewExpenseAction(), ReviewExpenseInput, uploadExpenseReceiptAction(), CATEGORY_LABELS, ExpenseManager(), create() (+9 more)

### Community 31 - "Event Catalog Browser"
Cohesion: 0.14
Nodes (18): AvailabilityFilter, CatalogBrowser(), CatalogBrowserProps, CatalogCard(), describeLocation(), EmptyState(), LocationIcon(), MONTHS_SHORT (+10 more)

### Community 32 - "Public Event Page"
Cohesion: 0.16
Nodes (17): formatLocation(), InfoChip(), PLATFORM_LABELS, PublicEventPage(), PublicEventSection(), PublicEventSkeleton(), TYPE_LABELS, TYPE_TONES (+9 more)

### Community 33 - "TypeScript Config"
Cohesion: 0.11
Nodes (18): compilerOptions, allowJs, esModuleInterop, incremental, isolatedModules, jsx, lib, module (+10 more)

### Community 34 - "Check-In Session Controls"
Cohesion: 0.20
Nodes (13): closeSessionAction(), openSessionAction(), MODE_LABELS, MODE_OPTIONS, SessionControls(), handleClose(), handleOpen(), SelectContent() (+5 more)

### Community 35 - "QR Check-In Scanner"
Cohesion: 0.18
Nodes (15): CameraState, CheckInScanner(), handleManualSubmit(), recordScan(), startCamera(), formatTime(), initials(), METHOD_LABELS (+7 more)

### Community 36 - "Survey Manager UI"
Cohesion: 0.18
Nodes (10): saveSurveyAction(), newQuestion(), QUESTION_TYPE_LABELS, SurveyManager(), changeQuestionType(), handleSave(), toEditableQuestions(), Switch() (+2 more)

### Community 37 - "Auth Pages & Shell"
Cohesion: 0.21
Nodes (13): LoginPage(), LoginSection(), LoginSkeleton(), metadata, normalizeNextPath(), metadata, SignupPage(), AuthBrandPanel() (+5 more)

### Community 38 - "Dev Dependencies"
Cohesion: 0.13
Nodes (15): devDependencies, tailwindcss@^4, @tailwindcss/turbopack@^4, @types/node@^20, @types/pg@^8.23.1, @types/react@^19, @types/react-dom@^19, typescript@^5 (+7 more)

### Community 39 - "Attendee Service Layer"
Cohesion: 0.19
Nodes (14): ConfirmedAttendeeAccess, getConfirmedAttendeeAccess(), getMyRegistrations(), loadVirtualBackgrounds(), MyRegistrations, MyRegistrationTotals, MyTicket, MyTicketEvent (+6 more)

### Community 40 - "Error Boundary Pages"
Cohesion: 0.27
Nodes (7): AuditLogError(), DashboardError(), CertificateError(), CheckInError(), EventError(), SettingsError(), RouteError()

### Community 41 - "Audit Log"
Cohesion: 0.24
Nodes (10): AuditLogContent(), AuditLogPage(), AuditLogSkeleton(), metadata, stringParam(), AUDIT_ACTION_LABELS, auditActionLabel(), AUDIT_ACTIONS (+2 more)

### Community 42 - "Public Events Legal Pages"
Cohesion: 0.30
Nodes (10): ATTENDEE_FLOW, CatalogSkeleton(), EventsCatalogPage(), Logo(), metadata, TRUST_ITEMS, LegalLayout(), PetalMark() (+2 more)

### Community 43 - "Post-Event Survey Flow"
Cohesion: 0.16
Nodes (12): EventFlags, loadPostEventViews(), PostEventCertificateReason, PostEventRegistrationInput, PostEventSurveyReason, PostEventSurveyState, QuestionRow, questionSelect (+4 more)

### Community 44 - "Package Dependencies"
Cohesion: 0.14
Nodes (13): pdf-lib@^1.17.1, pg@^8.23.1, qrcode.react@^4.2.0, recharts@^3.11.0, shadcn@^4.23.0, name, private, version (+5 more)

### Community 45 - "Check-In Page Formatting"
Cohesion: 0.24
Nodes (11): BackLink(), CheckInPage(), CheckInSection(), CheckInSkeleton(), EVENT_TYPE_MODES, getEventPhase(), metadata, DATE_FORMATTERS (+3 more)

### Community 46 - "Public Event Catalog Data"
Cohesion: 0.17
Nodes (9): CatalogSection(), CatalogRow, catalogSelect, getPublicEventsCatalog(), INACTIVE_TENANT_STATUSES, PUBLIC_CATALOG_LIMIT, PublicEventsCatalog, toCatalogEvent() (+1 more)

### Community 47 - "Event Registration Actions"
Cohesion: 0.20
Nodes (11): cancelRegistrationAction(), CancelRegistrationActionInput, cancelRegistrationSchema, getRequestMetadata(), registerForEventAction(), RegisterForEventActionInput, registerForEventSchema, uuidSchema (+3 more)

### Community 48 - "Survey Action Schemas"
Cohesion: 0.17
Nodes (11): eventIdSchema, SaveSurveyActionInput, saveSurveySchema, SubmitSurveyActionInput, submitSurveySchema, surveyQuestionSchema, uuidSchema, SaveSurveyInput (+3 more)

### Community 49 - "Survey Form UI"
Cohesion: 0.26
Nodes (10): requestContext(), submitSurveyAction(), AnswerValue, initialAnswers(), isBlank(), RatingInput(), SurveyForm(), handleSubmit() (+2 more)

### Community 50 - "Tenant Invite Page"
Cohesion: 0.27
Nodes (9): ROLE_LABELS, TenantBadge(), InvitePage(), InviteSection(), InviteSkeleton(), metadata, getCurrentUser, getDashboardTenant() (+1 more)

### Community 51 - "Post-Event Panel Certificate"
Cohesion: 0.27
Nodes (10): base64ToBytes(), CertificateDownloadButton(), handleDownload(), CERTIFICATE_REASON_TEXT, CertificateBlock(), PostEventPanel(), StatusMessage(), SURVEY_REASON_TEXT (+2 more)

### Community 52 - "NPM Scripts"
Cohesion: 0.18
Nodes (11): scripts, build, db:deploy, db:generate, db:migrate, db:push, db:studio, dev (+3 more)

### Community 53 - "Tenant Activity Feed"
Cohesion: 0.36
Nodes (8): ActivityContent(), ActivityList(), ActivityPage(), ActivitySkeleton(), getKind(), metadata, ActivityKind, getTenantActivity()

### Community 54 - "Workspace Search"
Cohesion: 0.42
Nodes (6): searchSchema, searchWorkspaceAction(), STATUS_LABELS, WORKSPACE_PAGES, WorkspaceSearchItem, searchTenantEvents()

### Community 55 - "Meeting Access Control"
Cohesion: 0.29
Nodes (5): getMeetingAccess(), hidden(), MEETING_UNLOCK_MINUTES, MeetingAccess, MeetingAccessReason

### Community 56 - "Team Invite Acceptance"
Cohesion: 0.43
Nodes (6): acceptTeamInvitationAction(), Invitation, InviteAcceptance(), accept(), formatDate(), getDateFormatter()

### Community 57 - "Legal Pages & Config"
Cohesion: 0.24
Nodes (3): metadata, SECTIONS, nextConfig

### Community 58 - "Root App Layout"
Cohesion: 0.40
Nodes (4): dmSans, metadata, RootLayout(), Toaster()

### Community 59 - "ESLint Config"
Cohesion: 0.33
Nodes (5): eslintConfig, eslint@^9, eslint-config-next@16.4.5, eslint, eslint-config-next

### Community 60 - "Settings Page"
Cohesion: 0.60
Nodes (4): metadata, SettingsRoute(), SettingsSection(), SettingsSkeleton()

### Community 61 - "Prisma & Env Config"
Cohesion: 0.40
Nodes (4): dotenv@^18.0.10, prisma@^7.10.1, dotenv, prisma

## Knowledge Gaps
- **1 isolated node(s):** `RFC-4180`
  These have ≤1 connection - possible missing edges. (Counts symbols only; 457 node(s) total have ≤1 connection when file, concept and rationale nodes are included.)
- **8 thin communities (<3 nodes) omitted from report** — run `graphify query` to explore isolated nodes.

## Suggested Questions
_Questions this graph is uniquely positioned to answer:_

- **Why does `next` connect `Auth & Account Actions` to `Dashboard Navigation Layout`, `Finance Expenses Dashboard`, `Certificate Template Editor`, `Profile & Asset Config`, `Attendance Session Actions`, `New Event & Role Nav`, `Team Invitation Actions`, `Dashboard Metrics Charts`, `Finance Notifications Storage Actions`, `Admin Tenant Management`, `My Tickets Admin`, `Marketing Home Page`, `Authentication UI`, `Event Edit Certificate Pages`, `Event Form Component`, `Auth Session & Access`, `Event Registration Form`, `Event Detail Listing`, `Runtime Dependencies`, `Expense Management`, `Event Catalog Browser`, `Public Event Page`, `Check-In Session Controls`, `Survey Manager UI`, `Auth Pages & Shell`, `Audit Log`, `Public Events Legal Pages`, `Package Dependencies`, `Check-In Page Formatting`, `Event Registration Actions`, `Survey Action Schemas`, `Survey Form UI`, `Tenant Invite Page`, `Tenant Activity Feed`, `Workspace Search`, `Team Invite Acceptance`, `Legal Pages & Config`, `Root App Layout`, `Settings Page`, `Privacy Policy Page`?**
  _High betweenness centrality (0.142) - this node is a cross-community bridge._
- **What connects `RFC-4180` to the rest of the system?**
  _1 weakly-connected nodes found - possible missing edges._
- **Should `Dashboard Navigation Layout` be split into smaller, more focused modules?**
  _Cohesion score 0.06060606060606061 - nodes in this community are weakly interconnected._
- **Why does `lucide-react` connect `New Event & Role Nav` to `Dashboard Navigation Layout`, `Finance Expenses Dashboard`, `Certificate Template Editor`, `Team Invitation Actions`, `Dashboard Metrics Charts`, `Admin Tenant Management`, `Account Settings Page`, `My Tickets Admin`, `Marketing Home Page`, `Authentication UI`, `Event Edit Certificate Pages`, `Event Form Component`, `Event Registration Form`, `Event Detail Listing`, `Runtime Dependencies`, `Expense Management`, `Event Catalog Browser`, `Public Event Page`, `Check-In Session Controls`, `QR Check-In Scanner`, `Survey Manager UI`, `Auth Pages & Shell`, `Error Boundary Pages`, `Audit Log`, `Public Events Legal Pages`, `Package Dependencies`, `Check-In Page Formatting`, `Survey Form UI`, `Post-Event Panel Certificate`, `Tenant Activity Feed`, `Workspace Search`, `Team Invite Acceptance`?**
  _High betweenness centrality (0.094) - this node is a cross-community bridge._
- **Should `Finance Expenses Dashboard` be split into smaller, more focused modules?**
  _Cohesion score 0.11299435028248588 - nodes in this community are weakly interconnected._
- **Why does `react` connect `New Event & Role Nav` to `Dashboard Navigation Layout`, `Finance Expenses Dashboard`, `Certificate Template Editor`, `Team Invitation Actions`, `Dashboard Metrics Charts`, `Admin Tenant Management`, `Account Settings Page`, `My Tickets Admin`, `Marketing Home Page`, `Authentication UI`, `Event Edit Certificate Pages`, `Event Form Component`, `Auth Session & Access`, `Event Registration Form`, `Event Detail Listing`, `Runtime Dependencies`, `Expense Management`, `Event Catalog Browser`, `Public Event Page`, `Check-In Session Controls`, `QR Check-In Scanner`, `Survey Manager UI`, `Auth Pages & Shell`, `Audit Log`, `Public Events Legal Pages`, `Package Dependencies`, `Check-In Page Formatting`, `Survey Form UI`, `Tenant Invite Page`, `Tenant Activity Feed`, `Workspace Search`, `Team Invite Acceptance`, `Settings Page`?**
  _High betweenness centrality (0.073) - this node is a cross-community bridge._
- **Should `Certificate Template Editor` be split into smaller, more focused modules?**
  _Cohesion score 0.06836055656382335 - nodes in this community are weakly interconnected._