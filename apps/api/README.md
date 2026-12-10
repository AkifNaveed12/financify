# Hisaab Guard API (`apps/api`)

FastAPI backend. Owner: Akif. The frontend consumes `packages/contracts/openapi.json`.

## Run locally

```bash
cd apps/api
python -m venv .venv && .venv/Scripts/pip install -e ".[dev]"   # Windows; use .venv/bin on Linux/macOS
cp .env.example .env    # or rely on the repo-root .env
.venv/Scripts/uvicorn app.main:app --reload                       # http://localhost:8000/docs
.venv/Scripts/alembic upgrade head                            # apply migrations
.venv/Scripts/python scripts/train_anomaly_model.py               # build the ML artifact locally
.venv/Scripts/pytest -q                                           # DB tests run when DATABASE_URL is set
.venv/Scripts/python scripts/export_openapi.py                    # refresh the contract snapshot
```

## Frontend integration

- Base URL env var (frontend): `NEXT_PUBLIC_API_BASE_URL` = API origin, no trailing slash.
- Types: `npx openapi-typescript packages/contracts/openapi.json -o apps/web/types/api.ts`
  (or point it at `<API>/openapi.json` on the deployed service).
- Success: `{ data, meta: { request_id } }`; lists add `pagination: { limit, next_cursor, has_more }`.
- Errors: `{ error: { code, message, request_id, details[] } }`. Money = decimal **string** or `null`.
  Timestamps = ISO 8601 UTC with `Z`.
- Endpoints not built yet return **501 `NOT_IMPLEMENTED`** — render an "unavailable" state, never mock data.

## Authentication

Every `/api/v1/*` call needs `Authorization: Bearer <token>`:

- **Supabase Auth (recommended)**: sign in with `@supabase/supabase-js` in the browser and send
  `session.access_token`. The API verifies it with Supabase. On first sign-in it creates the user
  plus a personal workspace firm (owner role).
- **Demo token**: the `DEMO_API_TOKEN` server secret maps to one shared "Demo Workspace". Only for
  demos with synthetic data. Keep it out of `NEXT_PUBLIC_*` and out of committed code; for the
  browser, use Supabase Auth or proxy through a Next.js server route.

The frontend only needs `NEXT_PUBLIC_SUPABASE_URL` and the **anon/publishable** key for login. It
never needs the service-role key.

## Status by endpoint (all live)

| Endpoint | Notes |
|---|---|
| `GET /health`, `GET /ready` | ready = DB + storage reachable |
| `GET /api/v1/meta` | limits, supported types, capabilities |
| `GET/POST /businesses`, `GET/PATCH /businesses/{id}` | firm-scoped |
| `POST /uploads` | **202**: files are validated and stored, analysis is queued; returns `job_id` (= `upload_id`). Duplicates still answer 409 immediately |
| `GET /jobs/{id}` | status, current stage, files read so far, `report_id` when done, error when failed. Poll it (the frontend's JobTracker does) |
| `GET /uploads/{id}` | upload = analysis run |
| `GET /documents`, `/documents/{id}`, `/documents/{id}/download` | download = 120 s signed URL |
| `GET /invoices`, `/invoices/{id}`, `GET /credit-notes` | money as decimal strings |
| `GET /findings`, `/findings/{id}`, `POST /findings/{id}/review` | review history is append-only |
| `GET /reports`, `/reports/{id}` | persisted run results, limitations, per-rule evaluation counts |
| `POST /analysis/{report_id}/explanations` | inline LLM explanation (Gemini → Groq), validated; `unavailable` when it fails |
| `GET /reports/{id}/export` | **501**, not built (P1) |
| job cancel, regulatory sources | not built yet |

## Background processing

Uploads run on an in-process worker over a Postgres-backed queue (`app/services/worker.py`):
`analysis_runs` rows are the jobs, claimed with `FOR UPDATE SKIP LOCKED`, and files are re-read
from private storage, so a restart loses nothing. A run whose heartbeat is older than 5 minutes is
claimed again, up to 3 attempts, then marked failed with a report saying so. Analysis rows are
written in one transaction, so a crash never leaves a half-saved run. No Redis/Valkey is needed;
move the loop to a separate Render worker service when one instance is not enough.

## What the pipeline does

1. Validate: real file-type sniffing, size limits, ZIP traversal/nesting/bomb checks, SHA-256,
   duplicate rejection within the business.
2. Store: private bucket `documents`, opaque keys `firms/{firm}/businesses/{biz}/documents/{id}/...`.
3. Extract: pdfplumber adapter for the supplied invoice/credit-note layout; pandas/openpyxl for
   workbooks and CSV with header detection and the alias map in `extract_tabular.py`. Unknown
   layouts and scanned PDFs are marked `needs_review`, never guessed.
4. Normalize to canonical records with provenance (raw values, sheet/row/page, mapping decisions).
   Credit notes are stored as positive magnitudes; the source sign is kept in provenance.
5. Rules `ruleset-1.0.0` (`app/services/rules.py`): Decimal, ROUND_HALF_UP to 0.01, exact match.
   Missing inputs give `not_evaluated`. Credit notes are linked only by explicit reference.
6. ML: Isolation Forest over business-month features, for months with at least 5 invoices only.
   Trained on synthetic data at image build. Findings are `statistical_anomaly` /
   `unsupervised_model`, severity `low`. Metrics in `model_runs.metrics` are synthetic-only.
7. Report: counts, warnings, rejected files, rule evaluation stats, limitations, model run IDs.

## Spec conflicts found (not silently resolved)

1. **Upload route** — `planning.md` B1.4 says `POST /api/v1/analyze/upload`; `api-specification.md` §7/§10
   says `POST /api/v1/uploads`. Implemented the API spec route.
2. **Report findings** — `planning.md` B1.4 lists `GET /reports/{id}/findings`; API spec uses
   `GET /findings?report_id=`. Implemented the API spec form.
3. **`findings.source_type`** — DB DDL: `deterministic_rule|statistical_anomaly|regulatory_review`;
   API: `deterministic_rule|unsupervised_model|supervised_model|verified_regulatory_rule|human_review`.
4. **`findings.severity`** — DB allows `critical`; API enum is `low|medium|high`.
5. **`findings.status`** — DB has `open`, API has `reviewed`; review actions differ
   (DB `accept|dismiss|resolve|reopen|comment` vs API `mark_reviewed|accept|dismiss|resolve`).
6. **`documents.document_type`** — DB adds `payment_record|spreadsheet|archive`; API exposes only
   `invoice|credit_note|unknown`.
7. **Business fields** — DB `legal_name/industry/currency_code`; API `name/sector/currency`
   (mapping planned in the API layer, not a conflict in meaning).

**Resolution applied in migration 0001:** the DB uses the **API** enums for findings
(source_type, severity without `critical`, status with `reviewed`) and review actions, and typed
FKs (`document_id`, `invoice_id`, `credit_note_id`) instead of the polymorphic `subject_id`. The
API `document_type` enum gained `spreadsheet` (additive) for workbook/CSV documents.
`documents.analysis_run_id` is the public `upload_id`. Not built: `extraction_runs` and
`extracted_fields` tables. Field-level provenance lives in `invoices.raw_extraction` and
`documents.metadata`. LangChain/LangGraph are not used: the pipeline is linear and the two
providers are called through a small adapter in `app/services/explain.py`.

## Environment variables

See `.env.example`. On Render set them in the dashboard (`sync: false` in `render.yaml`).
Never put `SUPABASE_SERVICE_ROLE_KEY` in any `NEXT_PUBLIC_*` variable.
