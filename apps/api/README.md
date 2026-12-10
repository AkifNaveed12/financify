# Hisaab Guard API (`apps/api`)

FastAPI backend. Owner: Akif. The frontend consumes `packages/contracts/openapi.json`.

## Run locally

```bash
cd apps/api
python -m venv .venv && .venv/Scripts/pip install -e ".[dev]"   # Windows; use .venv/bin on Linux/macOS
cp .env.example .env
.venv/Scripts/uvicorn app.main:app --reload                       # http://localhost:8000/docs
.venv/Scripts/pytest -q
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

## Status by endpoint

| Endpoint | Status |
|---|---|
| `GET /health` | live |
| `GET /ready` | live; returns 503 until DB + storage are configured (Phase 2) |
| businesses, uploads, jobs, documents, invoices, findings, reports | contract only → 501 |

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

Items 3–6 need one agreed answer before the Phase 2 migration; the API layer will map DB values to the
API enums until then.

## Environment variables

See `.env.example`. On Render set them in the dashboard (`sync: false` in `render.yaml`).
Never put `SUPABASE_SERVICE_ROLE_KEY` in any `NEXT_PUBLIC_*` variable.
