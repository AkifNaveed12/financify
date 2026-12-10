# Frontend ↔ Backend integration guide

This guide is for wiring the FastAPI backend (`apps/api`) to the Next.js frontend (`apps/web`). The frontend is complete for every screen in `design.md` and holds no fixtures or sample data.

**Status:** the frontend types are generated from `packages/contracts/openapi.json` as it is on `main`, and `npm run typecheck` passes against it. Every field the UI reads exists in your schema. Where the spec and the implementation differed, the UI follows the implementation (§5 lists those differences).

---

## 1. Run the frontend against your API

```bash
cd apps/web
cp .env.example .env.local
npm install
npm run dev          # http://localhost:3000
```

`.env.local`:

| Variable | Required | Value |
|---|---|---|
| `NEXT_PUBLIC_API_BASE_URL` | yes | FastAPI origin with no trailing slash and no `/api/v1`, e.g. `http://localhost:8000` |
| `NEXT_PUBLIC_SUPABASE_URL` | for auth | Supabase project URL |
| `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` | for auth | The **publishable/anon** key only |

- **Never** put the service-role key, Groq/Gemini keys or any other secret in `apps/web`. Anything prefixed `NEXT_PUBLIC_` is shipped to the browser.
- **The API requires a bearer token on every `/api/v1` call** (`core/security.py`), so set the two Supabase variables to the same project the API verifies against. If they are empty, sign-in is disabled, requests go out without a token, and data screens show the API's 401 error.

Check the connection at **Settings** (`/settings`). It calls `/health`, `/ready` and `/api/v1/meta` and shows each result.

---

## 2. What the backend must provide

### 2.1 CORS

The browser calls the API directly. `main.py` already allows `CORS_ORIGINS` (default `http://localhost:3000`) and `*.vercel.app`. Make sure that:

- the deployed frontend origin is in `CORS_ORIGINS` if it isn't on Vercel;
- `allow_headers` covers `Authorization`, `Content-Type`, `Idempotency-Key` and `X-Request-ID`. `"*"` is fine.

### 2.2 Headers the frontend sends

| Header | When |
|---|---|
| `Authorization: Bearer <supabase access token>` | Every request, once auth is configured. Verify it with the Supabase JWT secret or JWKS. |
| `X-Request-ID` | Every request, as a UUID. Echo it back or replace it with your own. |
| `Idempotency-Key` | `POST /api/v1/uploads`. A retry of the same file selection reuses the same key. |

### 2.3 Envelopes (api-specification.md §5)

Single item:
```json
{ "data": { ... }, "meta": { "request_id": "..." } }
```
List (cursor pagination):
```json
{ "data": [ ... ], "pagination": { "limit": 25, "next_cursor": "abc" | null, "has_more": true }, "meta": { "request_id": "..." } }
```
Error. Any non-2xx should use this shape:
```json
{ "error": { "code": "NOT_FOUND", "message": "Safe message", "request_id": "...", "details": [{ "field": "files", "issue": "..." }] } }
```

- The frontend maps stable `code`s to plain-language copy (`apps/web/lib/api/errors.ts`). Codes it knows: `UNAUTHENTICATED`, `FORBIDDEN`, `NOT_FOUND`, `EMPTY_UPLOAD`, `UNSUPPORTED_FILE_TYPE`, `FILE_TOO_LARGE`, `INVALID_ARCHIVE`, `DUPLICATE_UPLOAD`, `RATE_LIMIT_EXCEEDED`, `PROCESSING_CAPACITY_EXCEEDED`, `DATABASE_UNAVAILABLE`, `STORAGE_UNAVAILABLE`, `INTERNAL_ERROR`.
- A **non-envelope 404**, such as FastAPI's default `{"detail":"Not Found"}` for an unknown route, is treated as "endpoint not built yet". Use the envelope with `NOT_FOUND` when a *resource* is missing.
- A **401** from any endpoint sends the user to `/sign-in`.
- The frontend retries a query once only on a network error or 5xx. It never retries a 4xx.
- `pagination.total_count` is optional. If you add it, list footers show "N of total".

### 2.4 Data rules the UI depends on

- **Money is a decimal string** (`"116000.00"`), never a JSON number. The UI formats the string exactly and never does arithmetic on it.
- **Unknown or missing is `null`**, never `0` or `""`. The UI shows `null` as "—".
- **Dates:** `YYYY-MM-DD` for accounting dates, ISO-8601 UTC for timestamps.
- **Enums** must use the exact values in §2.5. An unknown value still renders as its humanized text in a neutral tone, so adding a status never breaks a screen.
- `anomaly_score` is shown as a raw score with the note "not a probability". Never send it as a percentage.

### 2.5 Endpoints consumed

Every call lives in `apps/web/lib/api/endpoints.ts`, plus `lib/api/upload.ts` for the multipart upload. Types are in `apps/web/lib/api/contract.ts`.

| Screen | Method & path | Query params sent | Fields read |
|---|---|---|---|
| Settings, top bar | `GET /health` | – | `status, service, version` |
| Settings | `GET /ready` | – | `status, checks{name: value}` |
| Settings, Upload | `GET /api/v1/meta` | – | `api_version, service_version, supported_extensions[], max_file_size_bytes, max_files_per_upload, supported_currencies[], processing, mode, capabilities{async_processing, rag, pdf_export, urdu_explanations, llm_explanations, statistical_anomalies}` |
| Businesses, switcher | `GET /api/v1/businesses` | `limit, cursor, search` | `business_id, name, sector, currency, created_at` |
| Business detail | `GET /api/v1/businesses/{id}` | – | above plus `updated_at` |
| Add business | `POST /api/v1/businesses` | body `{name, sector?, currency?}` | returns `{data: Business}` |
| Upload | `POST /api/v1/uploads` | multipart: `files` (repeated), `business_id` | `upload_id, job_id?, status, accepted_files[{file_id, filename, size_bytes, sha256}], rejected_files[{filename, code?, message?}], report_id?` |
| Upload (async only, not built in backend yet) | `GET /api/v1/jobs/{id}` | – | `status, stage, progress{completed_units,total_units}?, message, report_id, error{code,message}` |
| Overview, Documents | `GET /api/v1/documents` | `business_id, limit, cursor, document_type` | `document_id, original_filename, document_type, extraction_status, extraction_warnings[], size_bytes, created_at` |
| Document detail | `GET /api/v1/documents/{id}` + `GET /api/v1/documents/{id}/download` | – | above plus `classification_reason, mime_type, page_count, upload_id, invoice_id, credit_note_ids[], source_available`; download returns `{url, expires_in}` |
| Invoices | `GET /api/v1/invoices` | `business_id, limit, cursor, search, reconciliation_status, date_from, date_to` | `invoice_id, invoice_number, invoice_date, customer_name, supplier_name, currency, total_amount, outstanding_amount, reconciliation_status` |
| Invoice detail | `GET /api/v1/invoices/{id}` | – | above plus `document_id, subtotal, tax_amount, amount_paid, credit_applied, credit_reference_status, extraction_warnings[], line_items[], payment_references[], credit_notes[{credit_note_id, credit_note_number, document_id, issue_date, linkage_status, currency, total_amount}]` |
| Overview, Findings | `GET /api/v1/findings` | `business_id, report_id, document_id, status, category, severity, source_type, limit, cursor` | `finding_id, title, category, source_type, severity, status, difference, currency, created_at` |
| Finding detail | `GET /api/v1/findings/{id}` | – | `expected_value, observed_value, difference, calculation, inputs, rule_description, evidence[], anomaly_score, score_type, model_details, regulatory_support_status, explanation_status, explanation{…, regulatory_sources[]}, review_history[{action, prior_status, new_status, reason, note, created_at}]` |
| Finding review | `POST /api/v1/findings/{id}/review` | body `{action, reason?, note?}` | returns `{data: {finding_id, status, review_event_id}}` |
| Overview, Reports | `GET /api/v1/reports` | `business_id, status, limit, cursor` | `report_id, business{business_id,name}, status, created_at` |
| Report detail | `GET /api/v1/reports/{id}` | – | above plus `period{start_date,end_date}, summary{…counts}, data_quality_warnings[], limitations[], rule_set_version, model_run_ids[]` |

Enum values the UI expects:

- `status` (job): `queued, validating, extracting, normalizing, reconciling, scoring, retrieving_evidence, generating_explanations, persisting, completed, completed_with_warnings, failed, cancelled, needs_review`
- `category`: `data_quality, arithmetic_mismatch, payment_reconciliation, credit_note_reconciliation, duplicate_candidate, date_or_reference_issue, statistical_anomaly, regulatory_finding`
- `source_type`: `deterministic_rule, unsupervised_model, supervised_model, verified_regulatory_rule, human_review`
- `severity`: `low, medium, high`
- finding `status`: `needs_review, reviewed, accepted, dismissed, resolved`
- review `action`: `mark_reviewed, accept, dismiss, resolve`. The UI requires a `reason` for `dismiss`, and the backend should enforce that too.
- `document_type`: `invoice, credit_note, spreadsheet, unknown`
- `reconciliation_status` filter options: `reconciled, mismatch, not_evaluated`

### 2.6 Upload: synchronous vs asynchronous

**Current backend:** synchronous. `/meta` reports `processing: "synchronous"`, there is no `/jobs` route, and `POST /uploads` returns `job_id: null` with the final `status` and `report_id`. The UI handles this path today. The async path below starts working automatically when a worker ships.


- **Async (worker enabled):** return `202` with `job_id`. The UI polls `GET /jobs/{job_id}` every 2s, then every 5s after 30s, then every 10s after 2 minutes. It stops at `completed`, `completed_with_warnings`, `failed`, `cancelled` or `needs_review`, and shows **Open report** once `report_id` is set.
- **Sync (no worker yet):** return `200` with `job_id: null`, the final `status` and `report_id`. The UI links straight to the report.
- Send `progress` only when work units are really counted. Without it the UI shows the stage label, not a percentage.
- Client-side checks use `/meta` (`supported_extensions`, `max_file_size_bytes`, `max_files_per_upload`). They fall back to `.pdf .xlsx .csv .zip`, 25 MB and 50 files. The server stays the authority on what it accepts.

---

## 3. Keeping types in sync with the backend

`lib/api/contract.ts` re-exports the generated schema types. Whenever you change a response model:

1. Re-export the schema to `packages/contracts/openapi.json`.
2. Run `cd apps/web && npm run api:types && npm run typecheck`.
3. Any renamed or removed field fails the typecheck at the exact screen that reads it.

A few types are still written by hand because the schema leaves them untyped: `MetaResponse` (`/meta` has no response model), `ReviewEvent` (`review_history: list[dict]`) and `RegulatorySource` (`explanation.regulatory_sources: list[dict]`). Adding Pydantic models for these would let them be generated too.

---

## 4. Auth flow (Supabase)

- Sign-in, sign-up, forgot-password and reset-password pages use `@supabase/ssr` with the publishable key.
- `apps/web/proxy.ts` refreshes the session cookie and redirects signed-out users to `/sign-in?next=…`. This is UX only: **the API must verify the bearer token on every request** and scope data to the user's tenant.
- `/auth/callback` exchanges email-link codes. In the Supabase dashboard, add `http://localhost:3000/auth/callback` and the deployed equivalent to **Auth → URL configuration → Redirect URLs**.

---

## 5. Spec vs implementation: what the UI does, and optional backend asks

| Area | Backend today | What the UI does | Optional backend improvement |
|---|---|---|---|
| Reports list | `ReportSummary` has no `period` or `summary` | Lists show business, created date and status. Counts and period appear on report detail. | Add `period` and `summary` to `ReportSummary` |
| Document detail | `GET /api/v1/documents/{id}` + `GET /api/v1/documents/{id}/download` | – | above plus `classification_reason, mime_type, page_count, upload_id, invoice_id, credit_note_ids[], source_available`; download returns `{url, expires_in}` |
| Invoice detail | `GET /api/v1/invoices/{id}` | – | above plus `document_id, subtotal, tax_amount, amount_paid, credit_applied, credit_reference_status, extraction_warnings[], line_items[], payment_references[], credit_notes[{credit_note_id, credit_note_number, document_id, issue_date, linkage_status, currency, total_amount}]` |
| Finding detail | `GET /api/v1/findings/{id}` | – | `expected_value, observed_value, difference, calculation, inputs, rule_description, evidence[], anomaly_score, score_type, model_details, regulatory_support_status, explanation_status, explanation{…, regulatory_sources[]}, review_history[{action, prior_status, new_status, reason, note, created_at}]` |
| Regulatory sources | Nested in `explanation.regulatory_sources` | Read from there | – |
| `/meta` | No response model | Hand-typed from `endpoints/meta.py` | Add a `MetaOut` model |
| Overview | No aggregate endpoint | Shows recent lists, never invented totals | `GET /businesses/{id}/summary` |
| Pagination | No `total_count` | Prev/Next only | Add `total_count` |
| Errors | – | Expects the `{error:{code,message,request_id,details}}` envelope everywhere | Make sure `RequestValidationError` returns `VALIDATION_ERROR` in that envelope |

Not yet in the UI, though endpoints exist: `GET /credit-notes` as a list page, `POST /analysis/{report_id}/explanations` (request AI explanations) and `GET /reports/{id}/export`. The UI already shows an explanation when one exists.

---

## 6. Integration checklist

- [ ] `npm run dev` in `apps/web` and the API both running; `/settings` shows **API connected** and lists the readiness checks.
- [ ] Add a business on `/businesses`, then select it in the top-bar switcher.
- [ ] Upload a file from `invoice-pdfs/` on `/upload`. Progress bar, then the result (accepted/rejected files), then **Open report**.
- [ ] `/documents` → open a document → extracted fields show their source page, sheet or row.
- [ ] `/invoices` → amounts display exactly as the API sent them, and nulls show as "—".
- [ ] `/findings` → open one → **Dismiss** with no reason is blocked; with a reason it saves and appears in Review history.
- [ ] `/reports/{id}` → counts, warnings and limitations match the database.
- [ ] Set the Supabase variables → signed-out users are redirected to `/sign-in`, API calls carry `Authorization`, and an expired token returns the user to sign-in.

## 7. Frontend commands

```bash
npm run typecheck   # TypeScript
npm run lint        # ESLint
npm test            # Vitest unit tests (formatters, API client, status maps, upload rules, redirects)
npm run build       # production build
```

Structure and design decisions are documented in `apps/web/FRONTEND_DESIGN.md`. Phase status: **Phases 1–3 complete.** Playwright end-to-end tests are not written yet; add them once the API runs in CI.
