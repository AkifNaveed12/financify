# Financeify Web — Frontend System Design

**Document:** `apps/web/FRONTEND_DESIGN.md`
**Owner:** Hamza (frontend, `apps/web/**`)
**Integrator:** Akif (backend, API, database, deployment)
**Status:** Approved working design for implementation, version 1.0
**Branch:** `feature/frontend/hamza`

This document turns the seven project specifications into one buildable frontend plan. It decides the screens, routes, components, data flow, state handling and delivery phases. It does not replace them:

| Question | Authority |
|---|---|
| What the product is and must never claim | `idea.md` |
| Order of work and ownership | `planning.md` |
| Visual language, tokens, page layouts | `design.md` |
| System boundaries | `architecture.md` |
| Endpoints, fields, enums, errors | `api-specification.md`, then the FastAPI OpenAPI output once it exists |
| What findings and scores mean | `AI-ML.md` |
| Entities and relationships | `database-schema.md` |

Where these documents disagree, section 3 records the conflict and the default the frontend uses until Akif confirms. Nothing in this document adds a capability the backend has not specified.

---

## 1. Design brief

This is the output of the Impeccable `shape` step (Operate mode).

**Job and audience.** An accountant in a firm that manages several SME clients. They arrive mid-task: upload a client's invoices, see what was extracted, work through exceptions, and produce a report they can stand behind. Secondary readers are business owners viewing a report. Mode is Operate: the interface should disappear into the task.

**Outcome and proof.** The primary job is to clear the findings queue with evidence in view. Success looks like this: every finding the accountant closes has a recorded review action that the backend stored, and every number on screen can be traced to a source document, rule version or model run.

**Product-specific truth.** Financeify is not a generic dashboard. Four kinds of findings never blur together: data quality/arithmetic, reconciliation, statistical anomaly and verified regulatory. A missing value is never zero. An anomaly score is never a probability. The UI's credibility comes from refusing to overstate.

**Direction.** The visual world is pinned by `design.md`: deep navy and blue on flat white and slate surfaces, a restrained teal, Inter for the interface, IBM Plex Mono for identifiers and dense amounts. The structural thesis is that tables and evidence are the product. Charts are secondary and appear only when the API returns series data. The focal moment of the whole app is the finding detail page, with evidence on the left and the accountant's decision on the right.

**Anti-goals.** No gradients, glass, glow, neon, animated backgrounds, particles, marquees or decorative charts. No KPI hero cards with sparklines. No fabricated metrics, sample findings, fake progress or notification counts. No "AI detected fraud" language.

---

## 2. Tooling status

| Tool | Status | Role in this project |
|---|---|---|
| **Impeccable** (`pbakaus/impeccable`, Apache-2.0) | Installed at `.claude/skills/impeccable` | Design planning (`shape`), then `critique`, `audit` and `polish` at each phase exit. Its engine binary could not be downloaded in the agent sandbox, so the playbooks were followed manually. It runs normally from a developer terminal. |
| **Ponytail** (`dietrichgebert/ponytail`, MIT) | Installed at `.claude/skills/ponytail` | Implementation discipline: smallest complete change, no speculative abstraction, tests for money and parsing logic. It is a coding-behaviour skill, **not a component library**. |
| **Supabase agent skills** (`supabase/agent-skills`) | Installed: `supabase`, `supabase-postgres-best-practices` | Guidance for the Supabase Auth integration (`@supabase/ssr`) in Phase 3. The frontend never touches the database directly. |
| **React Bits** | Registry only (shadcn `@react-bits`) | React Bits is a copy-in registry, not an npm package. After review, **no React Bits component meets `design.md`**: every one is a decorative motion or WebGL effect. The registry stays available, but nothing is pulled into the app. |
| **shadcn/ui** | Installed in `apps/web` | The single primitive layer (Base UI under the hood), restyled with Financeify tokens. |

Skill installs are pinned in the root `skills-lock.json`.

---

## 3. Specification conflicts register

These are real disagreements between the documents. The frontend default is what the code does until Akif confirms the OpenAPI contract. Every default follows `api-specification.md` because it is the declared contract authority.

| # | Topic | Conflict | Frontend default | Needs |
|---|---|---|---|---|
| C1 | Product name | `design.md` says Financeify; every other doc says Hisaab Guard | UI brand is **Financeify**; no API, env or repo identifiers are renamed | Owner confirmation |
| C2 | Upload endpoint | `planning.md` and `idea.md` use `POST /api/v1/analyze/upload`; API spec uses `POST /api/v1/uploads` | `POST /api/v1/uploads` | Akif |
| C3 | Sync vs async processing | API spec allows either; the UI must not guess | Read `GET /api/v1/meta → capabilities.async_processing`. If true, poll `GET /jobs/{id}`. If false, treat the upload response as final. If `/meta` is missing, treat the upload response as final and never invent a queued state. | Akif |
| C4 | Finding `source_type` | API: `deterministic_rule, unsupervised_model, supervised_model, verified_regulatory_rule, human_review`. AI-ML and DB: `deterministic_rule, statistical_anomaly, regulatory_review` | Use the API enum. Unknown values render as a neutral "Other source" label, never crash. | Akif |
| C5 | Finding status | API: `needs_review, reviewed, accepted, dismissed, resolved`. DB adds `open` | Use the API enum; `open` maps to "Open" if it ever appears | Akif |
| C6 | Review actions | API: `mark_reviewed, accept, dismiss, resolve`. DB: `accept, dismiss, resolve, reopen, comment` | Render only the API actions. Dismiss requires a reason. No reopen or comment buttons. | Akif |
| C7 | Severity | API: `low, medium, high`. DB adds `critical` | API enum; unknown severity renders as text without colour | Akif |
| C8 | Document type | API: `invoice, credit_note, unknown`. DB adds `payment_record, spreadsheet` | API enum, with a safe fallback label | Akif |
| C9 | Document status field | API exposes `extraction_status`; DB has `processing_status` with its own values | Show whichever the API returns; the status-to-label map lives in one file (`lib/status.ts`) | Akif |
| C10 | Business fields | API: `name, sector, currency`. DB: `legal_name, display_name, industry, currency_code` | API names | Akif |
| C11 | Invoice field names | API: `invoice_date, tax_amount, total_amount`. DB: `issue_date, tax_total, total` | API names | Akif |
| C12 | Authentication | Product prompt wants Supabase Auth now; idea, planning and the API spec put auth in P2 with a demo workspace | The API client always attaches a bearer token when a session exists. Auth screens ship in Phase 3. Until then, routes work in demo-workspace mode. | Akif: JWT verification in FastAPI |
| C13 | Overview metrics | `design.md` wants dashboard counts; no aggregate endpoint exists | Overview composes counts from list endpoints only where the API returns a real total. Otherwise it shows recent items and an honest "summary not available" state. | Akif: optional `GET /api/v1/overview` |
| C14 | List totals | Cursor pagination returns `has_more` and no total | Tables show "Showing 25" plus Next and Previous. No "of N" and no page numbers. | Akif: optional `total_count` |
| C15 | Route naming | `design.md` uses `/overview`; planning and the prompt use `/dashboard` | `/dashboard` | — |

---

## 4. Visual system implementation

`design.md` sections 2 to 6 are implemented exactly as written. Tokens live in one file, `app/globals.css`, and are exposed to Tailwind v4 through `@theme`. Components use semantic utilities and never hex values.

### 4.1 Token mapping

| `design.md` token | CSS variable | Tailwind utility examples |
|---|---|---|
| brand-50 … brand-950 | `--color-brand-*` | `bg-brand-600`, `text-brand-700` |
| teal-50 … teal-800 | `--color-teal-*` | `text-teal-700` |
| neutral-50 … neutral-950 | `--color-neutral-*` | `text-neutral-600`, `border-neutral-200` |
| success, warning, danger, info | `--color-{state}-*` | `bg-warning-50 text-warning-800` |
| surface-app, card, subtle, selected | `--color-surface-*` | `bg-surface-app` |
| border-default, strong, focus | `--color-line-*` | `border-line`, `border-line-strong` |
| Type scale (h1 28/36 … table 13/20) | `--text-*` with line-height pairs | `text-h1`, `text-body`, `text-table`, `text-label` |
| Radius control 6, card 8, panel 12 | `--radius-*` | `rounded-control`, `rounded-card`, `rounded-panel` |
| Menu and dialog shadows | `--shadow-menu`, `--shadow-dialog` | `shadow-menu` |

shadcn's own variables (`--primary`, `--border`, `--ring` and so on) are mapped onto these tokens, so every installed primitive inherits the palette without per-component edits.

### 4.2 Typography

- Inter (400, 500, 600) and IBM Plex Mono (400, 500) load through `next/font/google` with `display: swap`, so they are self-hosted at build time.
- `font-variant-numeric: tabular-nums` is set globally.
- `.identifier` applies Plex Mono to invoice numbers, IDs, rule IDs and model versions.
- Amounts in dense tables use Plex Mono. Amounts elsewhere use Inter with tabular figures (design.md 4.5, rule 9).

### 4.3 Layout constants

- Sidebar 248 px expanded and 72 px collapsed. Below 768 px it becomes a drawer.
- Top bar 64 px, sticky.
- Content padding is 16 px on mobile, 24 px on tablet and 32 px on desktop. The max width of 1440 px applies to dashboard-style pages only; table pages use the full width.
- Table rows are 52 px standard and 44 px compact. Headers are 40 px.

### 4.4 Motion

Only these transitions exist: colour on hover and focus (100 ms), menus and popovers (160 ms), drawers and sidebar collapse (220 ms), and a skeleton pulse. All of them are disabled under `prefers-reduced-motion`.

---

## 5. Information architecture

### 5.1 Sitemap and routes

```text
/                              → redirect to /dashboard
(auth)                         Phase 3
  /sign-in
  /sign-up                     only if self-registration is enabled
  /forgot-password
  /reset-password
  /auth/callback               Supabase code exchange (route handler)
(workspace)                    authenticated shell
  /dashboard                   Overview
  /businesses                  list
  /businesses/[businessId]     business workspace (tabs)
  /upload                      upload documents
  /documents                   list
  /documents/[documentId]      document detail
  /invoices                    list
  /invoices/[invoiceId]        invoice detail
  /findings                    review queue
  /findings/[findingId]        finding detail + review panel
  /reports                     list
  /reports/[reportId]          report detail
  /settings                    profile, session, API connection
system
  not-found.tsx, error.tsx, global-error.tsx, loading.tsx (per segment)
  /access-denied               403 state
  /session-expired             401 state
```

### 5.2 Navigation

```text
FINANCEIFY
[Business context ▾]
WORKSPACE        Overview · Businesses · Documents
FINANCIAL REVIEW Invoices · Findings · Reports
ADMINISTRATION   Settings
─────────────
[Upload documents]  primary action, always visible
User menu
```

"Upload documents" is not a nav item. It is the persistent primary action, because uploading starts every workflow. Team and access, notifications and global search are **not shown**, because no backend capability exists for them (design.md 7.1 and 7.3).

### 5.3 Business context

- The selected business is stored in the URL as `?business=<id>`, so it survives refresh and shared links can carry it. The last choice is remembered in `localStorage` as a convenience only.
- "All businesses" is the default and sends no `business_id` filter.
- Every business-scoped TanStack Query key includes `businessId`. Changing the context therefore refetches all scoped data and never shows stale findings (design.md 7.4).
- The switcher lists `GET /api/v1/businesses`. If that call fails, the switcher shows an error state and pages keep working unscoped.

---

## 6. Screen specifications

Every screen has five states: **loading** (a skeleton shaped like the final layout), **empty** (a first-use or no-results message with the next action), **error** (a plain-language message with retry and the request ID shown small), **partial** (some data loaded with an inline warning for the rest) and **populated**. Section 9 defines each state precisely.

### 6.1 Overview — `/dashboard`

| | |
|---|---|
| Purpose | Show current review workload and the next useful action |
| Endpoints | `GET /findings?status=needs_review&limit=5`, `GET /documents?limit=5`, `GET /reports?limit=5` (all scoped by business) |
| Layout | Page header with business context → workload strip → two columns: "Findings needing review" (wide) and "Recent reports" → "Recent uploads" table |

**Workload strip.** Three compact stat cells (not hero cards): Open findings, Documents, Reports. A value appears only when the list response carries a real total (C13/C14). Otherwise the cell shows "—" with a caption "Count not provided by API" and links to the list. Zero appears only when a list is genuinely empty.

**Charts.** None in Phase 1. "Findings by category" (a horizontal bar chart) is enabled only once an endpoint returns category counts. Counting one page client-side would misrepresent the totals.

**First use.** When there are no documents, the page body becomes one empty state: "No documents yet. Upload invoices, credit notes or financial exports to begin review", with an Upload button and the accepted formats.

### 6.2 Businesses — `/businesses`, `/businesses/[businessId]`

| | |
|---|---|
| Endpoints | `GET /businesses` (search, cursor), `GET /businesses/{id}`, `POST /businesses` (P1), `PATCH /businesses/{id}` (P1) |
| Table | Name · Sector · Currency · Created · Updated · actions |
| Create/Edit | A dialog form (name required, sector, currency, external reference). It is shown only if `/meta` reports business CRUD, or Akif confirms it. |
| Detail | Header (name, sector, currency) with tabs for Overview, Documents, Invoices, Findings and Reports. Each tab reuses the list feature component with `business_id` locked. |

Sector and currency show "Not provided" when null and are never inferred.

### 6.3 Upload — `/upload`

This is the critical workflow.

```text
┌ Upload documents ───────────────────────────────────────────┐
│ Business [select ▾] (required unless context set)           │
│ ┌ Drop zone ──────────────────────────────────────────────┐ │
│ │  Drop PDF, Excel, CSV or ZIP files, or [Browse files]   │ │
│ │  Up to {max_files} files · {max_mb} MB each             │ │
│ └─────────────────────────────────────────────────────────┘ │
│ Selected files                                              │
│  invoice-07.pdf   PDF   212 KB   Ready              [Remove]│
│  notes.docx       DOCX   18 KB   Unsupported type   [Remove]│
│ Extracted values may require review before they are used.  │
│                                     [Clear]  [Upload 1 file]│
├ After submit ──────────────────────────────────────────────┤
│ Upload  ████████░░  1.2 MB of 1.6 MB   (real bytes)         │
│ Processing  ● Queued → Extracting documents → …   (stages)  │
│ Accepted 1 · Rejected 0   [View documents] [Open report]    │
└─────────────────────────────────────────────────────────────┘
```

- **Limits and accepted types** come from `GET /meta`. If `/meta` is unavailable, the fallback is the documented initial defaults (25 MB, 50 files, `.pdf .xlsx .csv .zip`), labelled as defaults. Client validation is a hint only; the server is authoritative.
- **Transfer** uses `XMLHttpRequest`, because `fetch` cannot report upload progress. The bar shows `loaded/total` bytes, sends an `Idempotency-Key` header, and offers Cancel through `xhr.abort()`.
- **Processing** has no progress bar unless `progress.completed_units/total_units` is returned; in that case it shows "12 of 30 documents", never a guessed percentage. The stage labels follow the API spec 21.3 mapping. Polling runs every 2 s, backs off to 5 s and then 10 s after unchanged responses, stops on a terminal state, and respects `Retry-After`.
- **Results** come per file from `accepted_files` and `rejected_files`, with each rejection's safe message.
- **Errors** map stable codes to plain language: `EMPTY_UPLOAD`, `FILE_TOO_LARGE`, `UNSUPPORTED_FILE_TYPE`, `INVALID_ARCHIVE`, `DUPLICATE_UPLOAD`, `RATE_LIMIT_EXCEEDED` and `PROCESSING_CAPACITY_EXCEEDED`.
- **Double submission** is prevented: the button disables and shows a spinner while busy.

### 6.4 Documents — `/documents`, `/documents/[documentId]`

| | |
|---|---|
| List endpoint | `GET /documents?business_id&document_type&status&upload_id&cursor&limit` |
| Columns | File name · Type · Business · Uploaded · Extraction status · Warnings (count) · actions |
| Filters | Document type, status (API-supported only); filters live in the URL |
| Detail endpoint | `GET /documents/{id}`, download via `GET /documents/{id}/download` (P1, shown only when available) |

The detail page has these sections:

1. Metadata: file name, type, MIME, size, pages, uploaded time.
2. Classification and reason.
3. Extraction status and warnings, each in a callout.
4. Extracted candidate fields, under the heading "Extracted values (not yet verified)". Each row shows Field, Raw value, Normalized value, Source (page, sheet or row) and Confidence, the last only if supplied and labelled "extraction confidence".
5. Records created: links to the invoice or credit note.
6. Related findings, filtered by `document_id`.
7. Processing versions.

### 6.5 Invoices — `/invoices`, `/invoices/[invoiceId]`

| | |
|---|---|
| List endpoint | `GET /invoices?business_id&date_from&date_to&search&reconciliation_status&cursor&limit` |
| Default columns | Invoice no. · Customer · Invoice date · Total · Outstanding · Reconciliation · Source |
| Optional columns | Supplier · Due date · Subtotal · Tax · Paid · Credit applied · Currency · Extraction |
| Behaviour | Column visibility menu, server pagination, debounced search (300 ms), URL filter state, **no sorting** (not in the contract) |

Amount columns are right-aligned in Plex Mono, with currency shown in the header when a page has a single currency and per cell when currencies are mixed. Null renders as "—" with an accessible "Not available"; zero renders as `0.00`.

The detail page has nine sections, matching design.md 8.5: summary, parties, references and dates, line items (a vertical-line table), tax and totals, payments and allocations, credit notes and adjustments, source and provenance, and related findings. Totals are displayed exactly as the API returns them and are **never summed in the browser**. Raw and normalized values appear side by side only when both are supplied.

On mobile, each row becomes a card: invoice number and status on the first line, the counterparty on the second, and total and outstanding right-aligned.

### 6.6 Findings — `/findings`, `/findings/[findingId]`

This is the core workspace: an exception-review queue.

| | |
|---|---|
| List endpoint | `GET /findings?business_id&report_id&document_id&category&source_type&severity&status&date_from&date_to&cursor&limit&sort` |
| Category tabs | All · Data quality & arithmetic · Reconciliation · Statistical anomalies · Regulatory |
| Columns | Finding · Category · Record · Severity · Detection source · Detected · Status · Open |
| Filters | Business, category (tabs), status, detection source, date range, severity |

The tabs map onto the API categories:

| Tab | API categories |
|---|---|
| Data quality & arithmetic | `data_quality`, `arithmetic_mismatch`, `date_or_reference_issue`, `duplicate_candidate` |
| Reconciliation | `payment_reconciliation`, `credit_note_reconciliation` |
| Statistical anomalies | `statistical_anomaly` |
| Regulatory | `regulatory_finding` |

Tab counts appear only if the API returns totals. The grouping lives in `lib/findings.ts` so Akif can review it.

**Detail layout.** Two columns on desktop; a single column with evidence first on mobile.

- **Left column (evidence):**
  1. Title, category badge, detection-source badge, status, severity.
  2. Summary, labelled "System explanation".
  3. Expected vs observed vs difference, as a three-cell comparison with currency.
  4. Calculation and rule (rule ID and version in monospace, plus the condition evaluated).
  5. **Statistical anomalies only:** score with its `score_type`, threshold, model name and version, feature evidence, and the fixed copy "This record is unusual compared with the selected reference population. An unusual pattern does not by itself establish an error or violation." A score is never formatted as a percentage.
  6. **Regulatory:** source title, authority, section or page, excerpt, URL and effective dates. If there are none, show "No verified regulatory source was attached. Regulatory applicability has not been established."
  7. Source documents with page, sheet or row links.
  8. Related invoice and business.
- **Right column (review panel, sticky):** the current status; actions Mark reviewed, Accept, Resolve and Dismiss, where Dismiss opens a required reason field; an optional note; and the review history if the API returns it. Every action calls `POST /findings/{id}/review`. The UI waits for the response, then updates from the returned status and invalidates the queries. Nothing is optimistic. If the endpoint is unavailable (404 or 405), the panel reads "Review actions are not available yet" and the buttons are hidden.

### 6.7 Reports — `/reports`, `/reports/[reportId]`

| | |
|---|---|
| List endpoint | `GET /reports?business_id&status&date_from&date_to&cursor&limit` |
| Columns | Report · Business · Period · Generated · Status · Findings (only if returned) · Open |
| Detail endpoint | `GET /reports/{id}`, `GET /findings?report_id=` |
| Export | `GET /reports/{id}/export?format=pdf`, shown only when `/meta` reports `pdf_export` |

The detail page has these sections, in order:

1. Overview: business, period, status and generated time.
2. Scope and coverage: documents processed, invoices, credit notes and documents needing review, all from `summary`.
3. Findings grouped by the four categories.
4. Data-quality warnings.
5. **Limitations, always visible and never collapsed.**
6. Provenance: rule-set version and model run IDs.

If the period is null, it shows "Period not specified". A report with zero findings shows the design.md 14.3 "No findings" copy, which does not imply the data is complete.

### 6.8 Settings — `/settings`

- **Profile and session:** the signed-in email, session expiry and a sign-out button (Phase 3).
- **API connection:** the base URL in use, plus `/health` and `/ready` results. This is useful for integration debugging.
- **Capabilities:** the `/meta` flags, read-only.

There are no billing, team or notification settings.

### 6.9 Authentication (Phase 3)

- Supabase Auth via `@supabase/ssr`, with cookie sessions refreshed in `proxy.ts` (the Next 16 middleware). It uses only the public URL and publishable key.
- The FastAPI client reads the access token from the Supabase session and sends `Authorization: Bearer`.
- The screens are Sign in, Sign up (if enabled), Forgot password, Reset password, Session expired and Access denied. Each is a centred card on `surface-app` with no illustration and with labels always visible.
- Protected routes redirect unauthenticated users to `/sign-in?next=…`. This is a convenience only; the backend remains the security boundary.
- **Backend dependency:** FastAPI must verify the Supabase JWT and resolve firm membership.

---

## 7. Component architecture

### 7.1 Directory layout

```text
apps/web/
├── app/
│   ├── (workspace)/layout.tsx        AppShell
│   ├── (workspace)/<route>/page.tsx  thin pages: compose features
│   ├── (auth)/…                      Phase 3
│   ├── globals.css                   tokens
│   ├── layout.tsx                    fonts, providers
│   ├── not-found.tsx · error.tsx · global-error.tsx
├── components/
│   ├── ui/            shadcn primitives restyled (button, input, select, table, dialog, sheet, tabs, badge, …)
│   ├── layout/        app-sidebar, app-topbar, business-switcher, page-header, breadcrumbs
│   ├── data/          data-table, pagination, filter-bar, money, date-display, identifier, stat-cell, definition-list
│   └── feedback/      empty-state, error-state, skeletons, status-badge, inline-alert, not-available
├── features/
│   ├── dashboard/  businesses/  uploads/  documents/  invoices/  findings/  reports/  settings/
│   │   each: api.ts (query hooks) · columns.tsx · components
├── lib/
│   ├── api/           client.ts, errors.ts, contract.ts (types), query-keys.ts, upload.ts
│   ├── format/        money.ts, date.ts, bytes.ts (unit-tested)
│   ├── status.ts      enum → label/tone maps (one place)
│   └── utils.ts
├── tests/
└── FRONTEND_DESIGN.md
```

### 7.2 Layers

| Layer | Components |
|---|---|
| A. Primitives (`components/ui`, shadcn) | Button, Input, Textarea, Label, Select, Checkbox, Badge, Table, Tabs, Dialog, Sheet, DropdownMenu, Popover, Calendar, Tooltip, Separator, Skeleton, ScrollArea, Collapsible, Sonner (toasts) |
| B. Application | AppSidebar, AppTopbar, BusinessSwitcher, PageHeader, DataTable, Pagination, FilterBar, DateRangeFilter, StatCell, Money, DateDisplay, Identifier, StatusBadge, FindingCategoryBadge, SourceTypeBadge, EmptyState, ErrorState, InlineAlert, FileDropzone, UploadQueueRow, ProcessingStages, EvidenceBlock, SourceReference, ComparisonCells, DefinitionList, ConfirmDialog |
| C. Feature | RecentFindings, BusinessTable, BusinessForm, UploadWorkflow, DocumentTable, DocumentDetail, InvoiceTable, InvoiceDetail, LineItemsTable, FindingsQueue, FindingDetail, ReviewPanel, ReportList, ReportDetail |

### 7.3 UI library selection

The `ui-library/` folder was cut from 65 bundles to the 14 that fit `design.md`. A backup of the original was taken before deletion. Each kept bundle is a **reference**: it is adapted into `components/`, never pasted.

| Kept bundle | Becomes | Required adaptation |
|---|---|---|
| `dashboards/data-showcase/data-table-with-search-shadcn-ui` | `DataTable` foundation (density, column visibility) | Server pagination (`manualPagination`); remove client sort and filter; density becomes standard 52 px or compact 44 px; remove `parseFloat` money |
| `dashboards/data-showcase/data-table-shadcn-ui` | Column visibility menu and row-action pattern | Drop the bundled sign-in dialog; no client sorting |
| `dashboards/data-tables/data-table-option-2-shadcn-ui` | `LineItemsTable` and evidence tables (vertical rules) | Tokens; numeric alignment |
| `dashboards/data-tables/simple-data-table-shadcn-ui` | Base `Table` styling reference | **Remove the client-computed footer total** |
| `dashboards/drawers/scrollable-content-drawer-shadcn-ui` | Mobile filter drawer and mobile nav | Use Sheet (side) for navigation |
| `forms/login-card-form-shadcn-ui` | Sign-in card (Phase 3) | Visible labels, zod errors, no social buttons |
| `forms/signup-form-shadcn-ui` | Sign-up card (Phase 3) | Full page, not a dialog |
| `navigation/tabs/simple-tab-shadcn-ui` | Business workspace tabs | Tokens |
| `navigation/tabs/notification-with-tab-shadcn-ui` | Findings category tabs with counts | Counts only from the API |
| `reusable/dialog-boxes-or-menu-shadcn-ui` | Scrollable dialog for regulatory excerpts and the confirm dialog | — |
| `reusable/calender/normal-usage-calender-shadcn-ui` | Calendar inside `DateRangeFilter` | Drop booking slots and week numbers |
| `reusable/buttons/shadcn-ui-buttons` | Button variants | Map to design.md variants and sizes |
| `reusable/buttons/go-to-settings-shadcn-ui` | Icon plus label ghost button | — |
| `landing/faqs/faq-shadcn-ui` | Collapsible "Show calculation details" | — |

Everything else was removed. That covers React Bits and Aceternity effects (Hyperspeed, SplashCursor, Threads, wavy and cloud backgrounds, MagicBento, ChromaGrid, galleries, pixel, tilt and wobble cards, animated lists, pill and flowing menus, the line sidebar, and the Aceternity sidebar with its second icon set and motion dependency). It also covers kanbans (findings are a queue, not a board), cart, profile and side-form drawers, the booking calendar, image cards, typography demos (superseded by the design.md type scale), the menubar, the notifications button (no notification capability exists) and the Assistant UI chart (a chat runtime; Recharts is the chart library).

---

## 8. Data layer

### 8.1 Contract types

- **Target:** `packages/contracts/openapi.json`, exported by Akif, generates `lib/api/generated/schema.d.ts` with `openapi-typescript` through `npm run api:types`. CI checks the output is current with `npm run api:check`.
- **Until it exists:** `lib/api/contract.ts` holds types transcribed field-for-field from `api-specification.md` sections 4 and 9–18. The file is marked provisional. When the OpenAPI file lands, every type in it is re-exported from the generated schema and the hand-written copy is deleted. Features import only from `lib/api/contract.ts`, so that swap touches one file.

### 8.2 Client

- `NEXT_PUBLIC_API_BASE_URL` is the only public variable. No keys are ever exposed.
- `apiFetch<T>(path, { query, signal })` adds `Accept`, `X-Request-ID` and an optional bearer token, and uses a 20 s timeout through `AbortSignal.any`.
- Every response is unwrapped from `{ data, pagination?, meta }`. Errors are parsed from `{ error: { code, message, request_id, details } }` into an `ApiError` class.
- Network, CORS and timeout failures become `ApiError` with codes `NETWORK_ERROR` and `TIMEOUT`.
- The client never retries non-idempotent requests. Queries retry once, and only on network errors or 5xx.

### 8.3 Server state

- TanStack Query v5 handles server state. Keys follow the pattern `[resource, 'list', params]` and `[resource, 'detail', id]`.
- Cursor pagination keeps a stack of cursors in component state and shows Previous and Next.
- The finding review mutation invalidates `findings` detail and list plus `reports` detail.
- Filter changes cancel in-flight requests through the query `signal`.

### 8.4 Formatting (unit-tested)

- `formatMoney("125450.00", "PKR")` returns `PKR 125,450.00`. It uses `Intl.NumberFormat.format(string)`, which keeps the decimal exactly with no float conversion. The digits follow the source precision with a minimum of 2. Negatives display with a leading minus (`PKR -8,200.00`). `null` renders "—" with screen-reader text "Not available".
- Dates: date-only fields render as `10 Dec 2026` and are **not** shifted through UTC. Timestamps render as `10 Dec 2026, 15:30` in local time, with the full ISO value in a `title` tooltip.
- Bytes: `formatBytes` uses decimal kB and MB.

---

## 9. State matrix

| State | Trigger | Rendering |
|---|---|---|
| Loading | Query pending with no data | Skeleton with the same shape as the content; the page header stays visible |
| Empty (first use) | List is empty with no filters | EmptyState with an icon, title, explanation and next action |
| Empty (filtered) | List is empty with filters | "No {items} match these filters" plus Clear filters |
| Error | `ApiError` | ErrorState with a mapped plain message, Retry and "Reference: {request_id}" |
| Backend unreachable | `NETWORK_ERROR` | "Can't reach the Financeify API" plus the base URL in use and Retry |
| Unauthorized | 401 | Redirect to `/session-expired` (Phase 3); before auth, an inline message |
| Forbidden | 403 | AccessDenied state |
| Not found | 404 on a detail page | "This {item} doesn't exist or isn't available to you" |
| Not ready | Endpoint returns 404 or 405 for a P1 capability | NotAvailable: "This capability isn't available from the API yet" |
| Partial | Report or document with warnings | Content plus a warning InlineAlert listing them |
| Processing failed | Job or document status `failed` | Danger alert with the safe error message |

---

## 10. Accessibility and responsiveness

- **Target:** WCAG 2.2 AA.
- Every status badge carries text, and an icon where meaningful.
- Focus rings use a 2 px `brand-600` outline with an offset. Never remove them.
- There is a skip link to the main content, and landmarks for `nav`, `header` and `main`.
- Tables use semantic markup with `scope="col"` and a caption, visually hidden where needed.
- Icon-only buttons have an `aria-label` and a tooltip.
- Dialogs and sheets trap focus and return it on close (Base UI handles this).
- Form errors use `aria-describedby` and `aria-invalid`.
- Live regions announce upload status, processing stage changes and review results (`role="status"`).
- **Breakpoints:** under 768 px, the sidebar becomes a drawer, tables become card lists, and filters move into a sheet. From 768 to 1279 px, the sidebar collapses to icons. At 1280 px and above, the full layout shows.

---

## 11. Testing

| Level | Tool | Covers |
|---|---|---|
| Static | `tsc --noEmit` (strict), ESLint | Every phase |
| Unit | Vitest | Formatters (money precision, negatives, null vs zero), status maps, API error parsing, cursor pagination helper |
| Component | Vitest with Testing Library and jsdom | DataTable states, StatusBadge text, Upload validation, ReviewPanel (dismiss requires a reason; no local state change before the server responds), EmptyState and ErrorState |
| API client | Vitest with a mocked `fetch` | Envelope unwrap, error envelope, network error, timeout |
| E2E | Playwright (Phase 3) | Upload to report against the real backend, and the review flow |
| Responsive | Playwright screenshots at 375, 768, 1280 and 1536 px | Critical screens |

---

## 12. Delivery phases

Each phase ends with type check, lint, tests and build passing, an Impeccable audit pass on the new screens, a commit, and a push to `feature/frontend/hamza`.

### Phase 1 — Foundation, shell and read-only workspace

- **Scope:** Next.js 16 app, design tokens, fonts, shadcn primitives restyled, app shell (sidebar, topbar, mobile drawer, business switcher, page header), API client with error envelope and provisional contract types, formatters, state components, and every route reachable with an honest state. Screens: **Overview**, **Businesses list and detail** and **Settings (API connection)**.
- **Endpoints:** `/health`, `/ready`, `/api/v1/meta`, `/api/v1/businesses`, `/businesses/{id}`, plus `findings`, `documents` and `reports` lists for the Overview.
- **Exit criteria:** design.md Phase 1 holds (a coherent shell with no page-level hardcoded tokens); every route renders loading, empty and error states; no fabricated values; formatter and client tests pass; build passes.

### Phase 2 — Upload, documents and invoices

- **Scope:** Upload workflow (validation, real byte progress, cancel, idempotency key, sync or async handling, job polling, per-file results). Documents list and detail with extracted candidates. Invoices list (column visibility, search, filters, mobile cards) and detail (all nine sections).
- **Endpoints:** `POST /uploads`, `GET /jobs/{id}`, `GET /uploads/{id}`, `GET /documents`, `GET /documents/{id}`, `GET /documents/{id}/download`, `GET /invoices`, `GET /invoices/{id}`.
- **Exit criteria:** an upload shows real progress and real backend results; no percentage appears without measured units; money is exact; tests cover upload validation and polling stop.

### Phase 3 — Findings review, reports, auth and hardening

- **Scope:** Findings queue (category tabs, filters) and detail (evidence, anomaly and regulatory sections, review panel). Reports list and detail with export gating. Supabase Auth (sign in, sign up if enabled, forgot and reset, protected routes, session expiry, sign out). Settings profile. Playwright E2E and responsive checks. Impeccable `audit` and `polish` across the app.
- **Endpoints:** `GET /findings`, `GET /findings/{id}`, `POST /findings/{id}/review`, `GET /reports`, `GET /reports/{id}`, `GET /reports/{id}/export`, and Supabase Auth.
- **Exit criteria:** review actions persist only through the backend; anomaly copy never implies fraud; reports always show limitations; auth redirects work; E2E passes against a running API.

---

## 13. Backend requests for Akif

1. Confirm the C1–C15 defaults, or send the corrected contract.
2. Commit `packages/contracts/openapi.json` so the frontend can switch to generated types.
3. Implement `GET /api/v1/meta` (limits, extensions and capability flags). The upload page and feature gating depend on it.
4. Choose sync or async upload and say which (C3).
5. CORS: allow `http://localhost:3000` and the Vercel preview and production origins.
6. Optional but valuable: `total_count` on list responses, and a `GET /api/v1/overview` aggregate (category counts, open findings). Without them the Overview cannot show totals honestly.
7. Phase 3: Supabase JWT verification in FastAPI.

---

## 14. Local development

```bash
cd apps/web
cp .env.example .env.local        # set NEXT_PUBLIC_API_BASE_URL
npm install
npm run dev                       # http://localhost:3000
npm run typecheck && npm run lint && npm test && npm run build
npm run api:types                 # once packages/contracts/openapi.json exists
```

The frontend never reads the repository-root `.env`. That file holds server secrets and stays out of version control.
