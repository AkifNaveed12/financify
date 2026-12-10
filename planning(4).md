# Hisaab Guard --- `planning.md`

## Engineering Execution Roadmap, Task Breakdown, Ownership, Architecture and Delivery Plan

**Source of truth:** `idea.md`\
**Project:** Hisaab Guard\
**Document type:** Implementation plan for Claude Code and the
two-person development team\
**Frontend owner:** Teammate A\
**Backend, AI/ML, database and deployment owner:** Teammate B (Akif)\
**Delivery approach:** Contract-first, modular monorepo, continuous
integration and continuous deployment\
**Primary deployment targets:** Vercel (frontend), Render (API and
optional worker), Supabase (PostgreSQL and object storage)

------------------------------------------------------------------------

# 0. How to Use This Document

This file is the implementation roadmap derived from `idea.md`. It
converts the product idea into ordered engineering phases, concrete
tasks, acceptance criteria, ownership boundaries, API contracts,
repository conventions, deployment steps and quality gates.

Claude Code must treat:

1.  `idea.md` as the source of product intent, scope, limitations and
    technical direction.
2.  `planning.md` as the execution order and engineering contract.
3.  The API schemas and OpenAPI specification as the integration
    contract between frontend and backend.
4.  Tests and measured evaluation reports as the source of truth for
    correctness and model performance.

Do not silently expand scope. Do not invent product capabilities,
regulatory rules, model performance or data fields. If a requirement is
ambiguous, record the ambiguity and choose the safest minimal
implementation that preserves the principles in `idea.md`.

## 0.1 Non-negotiable product principles

-   Hisaab Guard is a financial review and early-warning assistant, not
    an FBR product or a predictor of whether FBR will audit a business.
-   An anomaly is not proof of fraud or a statutory violation.
-   Deterministic checks, statistical anomalies and verified regulatory
    findings must remain distinct.
-   All financial calculations must be deterministic, testable and
    traceable.
-   Use decimal arithmetic for money.
-   Missing data must remain missing; never silently fill it with
    invented values.
-   The LLM explains evidence; it does not decide legal compliance or
    calculate authoritative financial values.
-   A regulatory statement requires a retrieved, verified source and
    applicability context.
-   No accuracy, precision, recall or F1 claim may be displayed unless
    it was measured on a documented held-out test set.
-   Synthetic labels must be identified as synthetic and cannot be
    described as confirmed FBR audit outcomes.
-   Every result should be traceable to source documents, rule/model
    versions and processing metadata.
-   Frontend and backend ownership boundaries must be respected.

## 0.2 Delivery definition

The project is not complete merely because a page renders or an API
returns HTTP 200. A feature is complete only when: - It has a defined
contract. - It has validation and error handling. - It has tests
appropriate to its risk. - It is integrated with the other side. - It
has loading, empty and failure states where relevant. - It has logging
that does not leak sensitive data. - It is deployed or has a documented
reason why deployment is blocked. - It does not display fake or
fabricated operational data.

------------------------------------------------------------------------

# 1. Team Structure and Ownership

## 1.1 Two-person ownership model

  -----------------------------------------------------------------------
  Workstream              Owner                   Exclusive
                                                  responsibility
  ----------------------- ----------------------- -----------------------
  Frontend application    Teammate A              Next.js, TypeScript,
                                                  UI, screens,
                                                  components, charts,
                                                  client-side state and
                                                  Vercel frontend
                                                  configuration

  Backend API             Akif                    FastAPI, Pydantic
                                                  contracts, endpoints,
                                                  business logic and
                                                  backend tests

  Ingestion and           Akif                    PDF, Excel, CSV and ZIP
  extraction                                      processing

  Normalization and rules Akif                    Canonical schemas,
                                                  financial calculations,
                                                  reconciliation and rule
                                                  versioning

  AI/ML                   Akif                    Feature engineering,
                                                  synthetic data,
                                                  Isolation Forest,
                                                  supervised experiments
                                                  and evaluation

  LLM/RAG/workflow        Akif                    LangChain, LangGraph,
                                                  Gemini/Groq
                                                  integration, retrieval
                                                  and output validation

  Database and storage    Akif                    Supabase schema,
                                                  migrations, RLS design,
                                                  storage access and
                                                  persistence

  Deployment/DevOps       Akif                    Render, Vercel project
                                                  setup coordination,
                                                  Docker, CI/CD,
                                                  environment variables,
                                                  health checks and
                                                  release management

  Product integration     Both                    API contract review,
                                                  integration testing,
                                                  demo flow and
                                                  acceptance review
  -----------------------------------------------------------------------

## 1.2 Strict ownership boundaries

### Teammate A must not

-   Modify Python backend implementation.
-   Change database schema or migrations.
-   Change ML features, model code or model thresholds.
-   Change backend API semantics without an agreed contract update.
-   Commit secrets or backend environment files.
-   Add fake API response data to make the UI look populated.

### Akif must not

-   Implement or redesign the teammate's frontend screens.
-   Modify frontend components, styling or frontend application logic.
-   Directly edit frontend-owned files to fix an integration problem.
-   Change frontend routing or UI state without coordinating with
    Teammate A.

### Shared files

The following files are shared-contract or repository-governance files.
Changes must be communicated and reviewed by both developers:

-   `README.md`
-   `planning.md`
-   `.gitignore`
-   root `docker-compose.yml`
-   GitHub Actions workflows
-   OpenAPI contract snapshots
-   deployment configuration that affects both services

Backend API definitions are owned by Akif. The frontend consumes the
generated OpenAPI contract and must not independently redefine backend
behaviour.

## 1.3 Integration rule

If a frontend requirement needs a backend change: 1. Teammate A
describes the required UI behaviour and data. 2. Akif updates the API
contract and backend implementation. 3. The updated OpenAPI
specification is committed. 4. Teammate A updates the frontend against
that contract. 5. Both run the integration checklist.

Do not solve contract mismatches by hardcoding mock values in production
UI.

------------------------------------------------------------------------

# 2. Product Scope and Build Order

The implementation follows the five modules in `idea.md`.

  -----------------------------------------------------------------------
  Module                  Name                    Main output
  ----------------------- ----------------------- -----------------------
  1                       Document Ingestion and  Extracted candidate
                          Extraction              records and document
                                                  metadata

  2                       Normalization,          Canonical records and
                          Validation and          deterministic findings
                          Reconciliation          

  3                       Risk and Anomaly        Rule findings,
                          Intelligence            statistical anomalies
                                                  and later supervised
                                                  predictions

  4                       Regulatory Knowledge    Retrieved, versioned
                          Retrieval               source passages

  5                       Explanation, Reporting  Evidence-grounded
                          and Review              explanations and report
                                                  views
  -----------------------------------------------------------------------

The modules must be built in this order because downstream components
depend on upstream data quality.

## 2.1 MVP priority

**P0 --- required for a credible working product** - Repository and
deployment foundation. - Health endpoint. - File upload. - PDF/Excel/CSV
ingestion for supported examples. - Canonical schema. - Financial
reconciliation rules. - Synthetic data generator. - Isolation Forest
demonstration with clear limitations. - Structured findings API. -
Explanation generation with schema validation. - Dashboard, upload
screen, invoice list, findings and report screen. - End-to-end
deployment.

**P1 --- implement if P0 is stable** - Small verified RAG corpus. -
pgvector. - Gemini/Groq provider fallback. - Urdu explanation. - PDF
report export. - Background worker.

**P2 --- post-hackathon/FYP** - Full authentication and multi-tenancy. -
Full RBAC and audit log. - Multiple integrator-specific import
adapters. - OCR for scanned PDFs. - Supervised model comparisons. -
Calibration and drift monitoring. - Expert review workflow. - Expanded
regulatory corpus and rule governance.

Do not start P1/P2 work while P0 is broken.

------------------------------------------------------------------------

# 3. Repository and Monorepo Structure

Use a monorepo so both developers share one repository, one issue
tracker and one release history while keeping their code ownership
physically separated.

``` text
hisaab-guard/
│
├── apps/
│   ├── web/                          # Teammate A owns this entire directory
│   │   ├── app/
│   │   │   ├── (auth)/
│   │   │   ├── dashboard/
│   │   │   ├── upload/
│   │   │   ├── businesses/
│   │   │   ├── invoices/
│   │   │   ├── findings/
│   │   │   ├── reports/
│   │   │   ├── layout.tsx
│   │   │   └── page.tsx
│   │   ├── components/
│   │   │   ├── layout/
│   │   │   ├── dashboard/
│   │   │   ├── upload/
│   │   │   ├── invoices/
│   │   │   ├── findings/
│   │   │   ├── reports/
│   │   │   └── ui/
│   │   ├── features/
│   │   │   ├── upload/
│   │   │   ├── invoices/
│   │   │   ├── findings/
│   │   │   └── reports/
│   │   ├── lib/
│   │   │   ├── api/
│   │   │   ├── formatters/
│   │   │   └── validation/
│   │   ├── hooks/
│   │   ├── types/                     # Generated API types; do not hand-diverge
│   │   ├── public/
│   │   ├── tests/
│   │   ├── .env.example
│   │   ├── package.json
│   │   └── next.config.ts
│   │
│   └── api/                           # Akif owns this entire directory
│       ├── app/
│       │   ├── main.py
│       │   ├── api/
│       │   │   ├── deps.py
│       │   │   └── v1/
│       │   │       ├── router.py
│       │   │       └── endpoints/
│       │   │           ├── health.py
│       │   │           ├── uploads.py
│       │   │           ├── reports.py
│       │   │           ├── findings.py
│       │   │           ├── businesses.py
│       │   │           └── documents.py
│       │   ├── core/
│       │   │   ├── config.py
│       │   │   ├── logging.py
│       │   │   ├── security.py
│       │   │   └── exceptions.py
│       │   ├── schemas/
│       │   │   ├── common.py
│       │   │   ├── upload.py
│       │   │   ├── document.py
│       │   │   ├── invoice.py
│       │   │   ├── finding.py
│       │   │   └── report.py
│       │   ├── services/
│       │   │   ├── ingestion/
│       │   │   ├── normalization/
│       │   │   ├── reconciliation/
│       │   │   ├── risk/
│       │   │   ├── retrieval/
│       │   │   ├── explanation/
│       │   │   └── reporting/
│       │   ├── workflows/
│       │   │   ├── state.py
│       │   │   ├── graph.py
│       │   │   └── nodes/
│       │   ├── providers/
│       │   │   ├── llm/
│       │   │   └── embeddings/
│       │   ├── repositories/
│       │   ├── db/
│       │   │   ├── session.py
│       │   │   ├── models/
│       │   │   └── migrations/
│       │   └── workers/
│       ├── tests/
│       │   ├── unit/
│       │   ├── integration/
│       │   └── fixtures/
│       ├── scripts/
│       │   ├── inspect_dataset.py
│       │   ├── generate_synthetic_data.py
│       │   └── train_anomaly_model.py
│       ├── pyproject.toml
│       └── Dockerfile
│
├── packages/
│   └── contracts/
│       ├── openapi.json               # Exported from FastAPI
│       └── README.md
│
├── infra/
│   ├── docker/
│   ├── render/
│   └── scripts/
│
├── docs/
│   ├── architecture.md
│   ├── api-contract.md
│   ├── data-dictionary.md
│   ├── model-card.md
│   ├── evaluation-protocol.md
│   ├── deployment.md
│   └── decisions/
│
├── .github/
│   └── workflows/
│       ├── backend-ci.yml
│       ├── frontend-ci.yml
│       └── contract-check.yml
│
├── .gitignore
├── .dockerignore
├── .env.example
├── docker-compose.yml
├── idea.md
├── planning.md
└── README.md
```

## 3.1 Folder ownership

  Path                      Owner
  ------------------------- -----------------------------
  `apps/web/**`             Teammate A
  `apps/api/**`             Akif
  `packages/contracts/**`   Akif publishes; both review
  `infra/**`                Akif
  `.github/workflows/**`    Akif maintains; both review
  Root docs                 Both; changes coordinated

Do not create a second frontend or backend folder elsewhere. Keep one
authoritative implementation per service.

------------------------------------------------------------------------

# 4. Architecture and Runtime Design

## 4.1 Logical architecture

``` text
                 ACCOUNTANT / SME USER
                          |
                          v
                NEXT.JS FRONTEND (Vercel)
                          |
                  HTTPS REST API
                          |
                          v
                 FASTAPI APPLICATION
                          |
        +-----------------+-------------------+
        |                 |                   |
        v                 v                   v
  INGESTION SERVICE  ANALYSIS SERVICES   REPORT SERVICES
        |                 |
        v                 +---------------------------+
 PDF / Excel / CSV        |             |             |
        |                 v             v             v
        v              RULE ENGINE   ML ENGINE    RAG SERVICE
 NORMALIZATION             |             |             |
        |                 +-------------+-------------+
        |                               |
        +-------------------------------+
                                        |
                                        v
                              LANGGRAPH ORCHESTRATOR
                                        |
                                        v
                              LLM EXPLANATION PROVIDER
                               Gemini / Groq adapter
                                        |
                                        v
                                  VALIDATION
                                        |
                     +------------------+----------------+
                     |                                   |
                     v                                   v
              SUPABASE POSTGRES                    SUPABASE STORAGE
              metadata / findings                  original documents
              reports / model runs                 report artifacts
```

## 4.2 Key architecture decisions

-   Frontend is a presentation client; backend owns business logic.
-   FastAPI owns the authoritative OpenAPI schema.
-   Python owns all financial arithmetic and ML inference.
-   LangGraph coordinates workflow nodes; it does not replace ordinary
    Python services.
-   Gemini and Groq are accessed through provider adapters.
-   Supabase PostgreSQL stores structured data.
-   Supabase Storage stores uploaded files and generated artifacts.
-   pgvector is optional and should be added only when the RAG module is
    ready.
-   A worker is optional for the initial small demo and becomes useful
    for longer file-processing jobs.

## 4.3 Synchronous versus asynchronous processing

Start with a synchronous request only if the sample upload can reliably
finish within hosting/request time limits. Prefer an asynchronous job
pattern once processing duration becomes variable.

Recommended API lifecycle:

``` text
POST /api/v1/analyze/upload
        |
        v
Validate + store files
        |
        v
Create analysis job
        |
        v
Return 202 Accepted + job_id
        |
        v
Worker processes pipeline
        |
        v
Frontend polls GET /api/v1/jobs/{job_id}
        |
        v
completed / failed / needs_review
        |
        v
Frontend loads report
```

For the first integration, a synchronous endpoint may be used to reduce
implementation risk. Do not pretend that a job is asynchronous if the
server is still processing the entire request inline.

------------------------------------------------------------------------

# 5. Technology Stack and Exact Responsibilities

## 5.1 Frontend --- Teammate A

  Technology                          Use
  ----------------------------------- -------------------------------------------
  Next.js App Router                  Web application
  TypeScript                          Typed UI and API integration
  Tailwind CSS                        Responsive styling
  Recharts                            Charts only where real data supports them
  React Hook Form / Zod               Form validation if needed
  Fetch or a small typed API client   Backend communication
  Vercel                              Deployment

Frontend must use backend data. During development, a clearly labelled
local fixture can be used for isolated UI work, but it must not be
mistaken for production data and must be removed or explicitly retained
only as a design fixture.

## 5.2 Backend --- Akif

  -----------------------------------------------------------------------
  Technology                          Use
  ----------------------------------- -----------------------------------
  Python                              Main backend language

  FastAPI                             REST API

  Pydantic                            Input/output schemas

  Uvicorn                             ASGI server

  Pandas                              Tabular parsing and transformations

  NumPy                               Numerical operations

  pdfplumber                          Text-based PDF extraction

  openpyxl                            Excel parsing

  Decimal                             Financial arithmetic

  scikit-learn                        Isolation Forest and supervised
                                      baselines

  SQLAlchemy / Supabase client        Database access; choose one clear
                                      persistence approach

  Alembic                             Versioned SQLAlchemy migrations if
                                      SQLAlchemy is selected

  pytest                              Testing

  Ruff                                Linting and formatting

  mypy or pyright                     Optional static typing
  -----------------------------------------------------------------------

Avoid mixing several database access patterns without a reason. Decide
early whether the backend will use SQLAlchemy for relational persistence
or the Supabase Python client for the initial MVP. Supabase Auth/Storage
can still be used independently.

## 5.3 AI and orchestration

  -----------------------------------------------------------------------
  Component                           Responsibility
  ----------------------------------- -----------------------------------
  LangChain                           Model adapters, prompt templates,
                                      structured output and retrieval
                                      primitives

  LangGraph                           Stateful pipeline orchestration

  Gemini API                          Primary LLM candidate

  Groq API                            Secondary provider / fallback
                                      candidate

  Pydantic                            Validate model-generated structures

  scikit-learn                        Numeric/tabular ML; not the LLM
                                      layer
  -----------------------------------------------------------------------

Do not use an LLM for deterministic tax arithmetic. Do not ask the LLM
to invent missing financial context.

### Provider adapter

Create one provider-neutral interface:

``` python
class ExplanationProvider:
    def generate_explanation(self, payload: dict) -> dict:
        raise NotImplementedError
```

Implement: - `GeminiExplanationProvider` - `GroqExplanationProvider`

A provider is selected through configuration. The rest of the
application must not depend on provider-specific message formats.

### Provider selection procedure

1.  Create a small evaluation set of representative findings.
2.  Test both available providers with identical prompts and schemas.
3.  Measure schema-valid output rate, citation correctness, factual
    consistency, latency and quota reliability.
4.  Select the primary provider from observed results.
5.  Keep the other as a controlled fallback.
6.  Revalidate after model ID changes.

Do not claim that Gemini or Groq is universally more accurate. Selection
is empirical and model availability can change.

## 5.4 ML stack

  -----------------------------------------------------------------------
  Model                   Stage                   Purpose
  ----------------------- ----------------------- -----------------------
  Isolation Forest        Hackathon               Unsupervised
                                                  statistical anomaly
                                                  demonstration

  Logistic Regression     FYP baseline            Interpretable
                                                  supervised baseline

  Random Forest           FYP comparison          Non-linear tabular
                                                  classification

  XGBoost /               FYP comparison          Boosted-tree candidate
  HistGradientBoosting                            

  Autoencoder             Optional research       Reconstruction-based
                          extension               anomaly detection

  CatBoost                Optional comparison     Categorical tabular
                                                  candidate
  -----------------------------------------------------------------------

No model is pre-approved as the most accurate. Use an experiment report
to select the final candidate.

## 5.5 Database and storage

Use Supabase PostgreSQL for structured records and Supabase Storage for
original documents. Use pgvector only when the regulatory retrieval
collection is ready.

## 5.6 Deployment and operations

  -----------------------------------------------------------------------
  Technology                          Responsibility
  ----------------------------------- -----------------------------------
  Docker                              Reproducible backend/runtime
                                      environment

  Docker Compose                      Local multi-service development

  Render                              API service and optional worker

  Vercel                              Frontend hosting

  Supabase                            Database and storage

  GitHub Actions                      CI checks

  Render CLI                          Link/manage Render resources and
                                      deployments where supported

  Vercel CLI                          Link and deploy frontend

  Valkey                              Optional Redis-compatible
                                      queue/cache broker

  Celery or RQ                        Optional background job execution
  -----------------------------------------------------------------------

**Valkey decision:** Do not introduce Valkey, Celery or a separate
worker just because they are available. For a short MVP, a single API
service is simpler. Add a worker and Valkey only when uploads,
extraction or model processing need to run asynchronously or exceed
request time limits. Do not put uploaded files or job state only in
worker memory.

------------------------------------------------------------------------

# 6. Phase 0 --- Repository, Contracts and Deployment Foundation

**Goal:** Establish the monorepo, clear ownership, local development,
first commit and continuous deployment foundation before feature work.

**Exit condition:** Both developers can run their own service locally; a
minimal frontend and backend are deployed; the API health endpoint is
reachable; secrets are not committed.

## 6.1 Backend / DevOps tasks --- Akif

### Task B0.1 --- Create repository and branch protections

-   Create the GitHub repository.
-   Initialize the monorepo structure.
-   Add `idea.md` and `planning.md`.
-   Add `.gitignore`, `.dockerignore` and root README.
-   Create `main`, `develop`, and feature branch conventions.
-   Protect `main` from direct pushes.
-   Require CI to pass before merge where repository settings permit.

### Task B0.2 --- Create FastAPI skeleton

-   Create `apps/api`.
-   Create `pyproject.toml`.
-   Add FastAPI, Uvicorn, Pydantic and test dependencies.
-   Add `/health`.
-   Add `/api/v1` router.
-   Add centralized configuration using environment variables.
-   Add structured logging and exception handling.
-   Add a basic pytest smoke test.

### Task B0.3 --- Create backend Dockerfile

-   Use a supported Python slim base image.
-   Install dependencies in a cache-friendly layer.
-   Copy application source.
-   Run as a non-root user where practical.
-   Expose the configured API port.
-   Start Uvicorn using the platform-provided port.
-   Add a health check where appropriate.
-   Do not bake secrets into the image.

### Task B0.4 --- Create Render service

-   Link the repository to Render.
-   Configure the API service's root directory as `apps/api` or use the
    root Docker context consistently.
-   Configure the build and start commands or Docker deployment.
-   Set environment variables in Render.
-   Configure health check path `/health`.
-   Verify deployment from the first minimal commit.
-   Record the Render service URL in private team configuration, not in
    secrets committed to Git.

### Task B0.5 --- Create Vercel project

-   Coordinate with Teammate A to create/link the Vercel project.
-   Set the frontend root directory to `apps/web`.
-   Configure the production branch as `main` or the agreed release
    branch.
-   Set `NEXT_PUBLIC_API_BASE_URL` to the deployed API URL.
-   Deploy a minimal frontend shell from the first commit.
-   Verify the frontend can call `/health`.

### Task B0.6 --- CI foundation

-   Backend CI: install dependencies, Ruff, pytest.
-   Frontend CI: install dependencies, lint, typecheck and build.
-   Contract CI: validate OpenAPI JSON generation and schema changes.
-   Fail the workflow if secrets or `.env` files are accidentally
    committed where detection is available.

## 6.2 Frontend tasks --- Teammate A

### Task F0.1 --- Initialize Next.js

-   Create the application under `apps/web`.
-   Enable TypeScript and App Router.
-   Add Tailwind CSS.
-   Add lint and build scripts.
-   Add a minimal responsive application shell.

### Task F0.2 --- Create design foundation

-   Define typography, spacing, colors and layout tokens.
-   Build sidebar/header shell.
-   Add loading, error and empty-state primitives.
-   Keep the design professional and restrained.
-   Avoid gradients, decorative fake charts and invented KPI values.

### Task F0.3 --- API connectivity

-   Create a typed API client.
-   Read the backend URL from environment configuration.
-   Add a health-check display for development.
-   Handle backend unavailable, timeout and CORS errors.
-   Do not put private backend keys in `NEXT_PUBLIC_*` variables.

### Task F0.4 --- Vercel deployment

-   Link the Vercel project.
-   Configure the root directory.
-   Configure environment variables.
-   Deploy the minimal shell.
-   Verify the production build and health request.

## 6.3 Phase 0 acceptance checklist

-   [ ] GitHub repository exists.
-   [ ] `main` is protected.
-   [ ] Frontend and backend have separate ownership directories.
-   [ ] Backend starts locally.
-   [ ] Frontend starts locally.
-   [ ] Docker image builds.
-   [ ] Render API deployment is healthy.
-   [ ] Vercel frontend deployment is healthy.
-   [ ] Frontend can call backend health endpoint.
-   [ ] CI workflows run.
-   [ ] No secret is committed.
-   [ ] First commit and first deployment are complete.

------------------------------------------------------------------------

# 7. Phase 1 --- API Contract and Product Shell

**Goal:** Agree on the data contract before the frontend and backend
build independently.

**Exit condition:** Frontend can render a complete application shell
using real API contract types and real empty/loading/error states.

## 7.1 Backend tasks --- Akif

### Task B1.1 --- Define API response conventions

-   Use a consistent error response.
-   Define request IDs and report IDs.
-   Define timestamps in ISO 8601 UTC.
-   Define monetary values and currency representation.
-   Define pagination conventions if lists can grow.
-   Define stable enum values.

### Task B1.2 --- Create Pydantic schemas

Create schemas for: - Upload response. - Job status. - Document
metadata. - Invoice. - Invoice line item. - Credit note. - Finding. -
Report summary. - Report detail. - API error.

### Task B1.3 --- Publish OpenAPI contract

-   Generate OpenAPI from FastAPI.
-   Export a committed contract snapshot.
-   Add a script to regenerate it.
-   Document how frontend types are generated.
-   Avoid manually maintaining two conflicting definitions.

### Task B1.4 --- Add initial endpoint stubs

-   `GET /health`
-   `GET /api/v1/businesses`
-   `POST /api/v1/analyze/upload`
-   `GET /api/v1/jobs/{job_id}` or a synchronous report endpoint for the
    initial integration
-   `GET /api/v1/reports/{report_id}`
-   `GET /api/v1/reports/{report_id}/findings`

Stubs must return explicit empty/not-ready states, not fabricated
successful analysis results.

## 7.2 Frontend tasks --- Teammate A

### Task F1.1 --- Define navigation

Create navigation for: - Overview. - Businesses. - Upload documents. -
Invoices. - Findings. - Reports.

### Task F1.2 --- Create page skeletons

-   Dashboard.
-   Upload.
-   Business listing.
-   Invoice listing.
-   Findings.
-   Report detail.

### Task F1.3 --- Create shared UI components

-   Data table.
-   Status badge.
-   Severity label.
-   Empty state.
-   Error state.
-   Loading skeleton.
-   File dropzone.
-   Metric card.
-   Filter/search controls.

### Task F1.4 --- Connect API types

-   Generate TypeScript types from OpenAPI.
-   Add typed request functions.
-   Add API error handling.
-   Ensure every visible data element has a defined source.
-   Do not add fabricated values to make the dashboard look complete.

## 7.3 Phase 1 acceptance checklist

-   [ ] API contract is documented.
-   [ ] Frontend types match OpenAPI.
-   [ ] All pages render.
-   [ ] Empty and error states are implemented.
-   [ ] No fake production metrics are shown.
-   [ ] Both developers can work without editing each other's
    directories.

------------------------------------------------------------------------

# 8. Phase 2 --- Module 1: Document Ingestion and Extraction

**Goal:** Reliably accept the available synthetic PDF, ZIP and Excel
inputs and produce extracted document records.

## 8.1 Backend tasks --- Akif

### Task B2.1 --- File validation

-   Accept only supported extensions and MIME types.
-   Enforce maximum request and per-file sizes.
-   Validate ZIP contents before extraction.
-   Reject path traversal entries and suspicious archive paths.
-   Reject unsupported or encrypted files with clear error codes.
-   Use generated storage keys rather than trusting user filenames.
-   Calculate a cryptographic file hash for deduplication/integrity
    tracking.
-   Do not log raw invoice text or identifiers.

### Task B2.2 --- PDF extraction

-   Implement a `PdfExtractor` service using pdfplumber.
-   Extract page text.
-   Preserve page number and source document ID.
-   Detect empty/unreadable pages.
-   Record extraction warnings.
-   Do not silently treat a scanned image PDF as an empty valid invoice.
-   Mark OCR as unsupported or requiring review in the MVP.

### Task B2.3 --- Excel and CSV extraction

-   Read workbook sheets using pandas/openpyxl.
-   List sheet names and dimensions.
-   Detect likely header rows.
-   Preserve original column names.
-   Support configurable column mappings.
-   Handle empty rows and mixed cell types.
-   Record unsupported or malformed sheets.

### Task B2.4 --- Document classification

-   Detect invoice versus credit note using explicit fields and text
    patterns.
-   Preserve classification confidence and reason.
-   If ambiguous, classify as `unknown` or `needs_review`.
-   Do not force every PDF to be an invoice.

### Task B2.5 --- Field extraction

-   Start with deterministic parsing and regex/layout patterns.
-   Extract candidate invoice number, dates, parties, amounts and line
    items.
-   Keep original raw candidate and normalized candidate separately.
-   Use an LLM fallback only for ambiguous layouts and only with
    structured output.
-   Validate extracted amounts independently.
-   Record field-level extraction status.

### Task B2.6 --- Ingestion tests

-   Add fixtures from the synthetic archive.
-   Test text-readable PDFs.
-   Test credit-note classification.
-   Test malformed PDF.
-   Test empty PDF.
-   Test Excel workbook with multiple sheets.
-   Test ZIP with unsupported files.
-   Test ZIP path traversal rejection.
-   Test duplicate upload hash.

## 8.2 Frontend tasks --- Teammate A

### Task F2.1 --- Upload experience

-   Build drag-and-drop and file-picker upload.
-   Support multiple files and ZIP.
-   Show accepted formats and size limits from backend contract.
-   Show upload progress.
-   Prevent duplicate clicks during upload.
-   Allow cancellation where the transport supports it.

### Task F2.2 --- Processing state

Display distinct states: - Uploading. - Validating. - Extracting. -
Processing. - Completed. - Completed with warnings. - Failed.

Do not show "AI analyzing" if the backend is still only extracting
files.

### Task F2.3 --- Document results

-   Show processed document count.
-   Show invoice/credit-note/unknown counts returned by backend.
-   Show failed documents and error reasons.
-   Provide document detail access.
-   Display extraction warnings.

## 8.3 Phase 2 acceptance checklist

-   [ ] Supplied ZIP can be uploaded.
-   [ ] Supported PDFs are extracted.
-   [ ] Credit notes are distinguished from invoices.
-   [ ] Excel parsing works on the actual workbook once available.
-   [ ] Unsupported files are reported.
-   [ ] No document is silently dropped.
-   [ ] Source document IDs are retained.
-   [ ] Frontend reflects real processing results.

------------------------------------------------------------------------

# 9. Phase 3 --- Module 2: Normalization, Validation and Reconciliation

**Goal:** Convert extracted candidate fields into a canonical schema and
produce deterministic, explainable financial findings.

## 9.1 Backend tasks --- Akif

### Task B3.1 --- Canonical schema

Implement models for: - Business. - Counterparty. - Document. -
Invoice. - Invoice line item. - Credit note. - Payment. - Finding.

Use Decimal for all currency values. Keep original extracted values and
normalized values where needed.

### Task B3.2 --- Source adapters

-   Build a parser adapter for the supplied PDF layout.
-   Build a parser adapter for the supplied Excel layout after
    inspecting its real headers.
-   Map source-specific fields into the canonical schema.
-   Keep mappings configurable.
-   Do not hardcode one source format into the core domain model.

### Task B3.3 --- Data quality validation

-   Required-field checks by document type.
-   Date parsing and date-order checks.
-   Numeric range and precision checks.
-   Currency validation.
-   Missing-versus-zero handling.
-   Line-item completeness checks.
-   Ambiguous field warnings.

### Task B3.4 --- Financial arithmetic

Implement tested functions for: - Line-item extension. - Discount
application where represented. - Tax calculation where tax basis and
treatment are known. - Invoice total reconciliation. - Payment
reconciliation. - Credit-note application. - Outstanding balance
reconciliation.

Use explicit rounding/tolerance policy. Never assume all invoice tax
structures are simple single-rate calculations.

### Task B3.5 --- Duplicate and linkage checks

-   Exact invoice identifier duplicate detection within the appropriate
    issuer scope.
-   Candidate duplicate matching using selected fields.
-   Credit-note reference linkage.
-   Payment reference linkage.
-   Do not mark similar invoice amounts as duplicates without additional
    evidence.

### Task B3.6 --- Finding model

Every finding should include: - ID. - Category. - Rule ID/version if
applicable. - Document ID. - Severity. - Expected value. - Observed
value. - Difference/tolerance. - Evidence payload. - Human-readable
deterministic description. - Review status. - Created timestamp.

### Task B3.7 --- Unit tests

Test every arithmetic function with: - Normal values. - Zero values. -
Missing values. - Negative/credit adjustments. - Multiple tax rates. -
Decimal rounding. - Partial payment. - Credit-note application. -
Overpayment. - Invalid references.

## 9.2 Frontend tasks --- Teammate A

### Task F3.1 --- Invoice list

-   Display real invoice records.
-   Add search and filters.
-   Display document type.
-   Display processing/review status.
-   Display amounts with currency formatting.
-   Add pagination if needed.

### Task F3.2 --- Invoice detail

-   Show invoice metadata.
-   Show line items.
-   Show subtotal, tax, total and payments.
-   Show credit-note relationships.
-   Show extraction warnings.
-   Show original document access if permitted.

### Task F3.3 --- Reconciliation findings

-   Show finding category and severity.
-   Show expected versus observed values.
-   Show exact difference.
-   Link to affected invoice.
-   Explain the check in plain language.
-   Do not label arithmetic mismatches as tax fraud.

## 9.3 Phase 3 acceptance checklist

-   [ ] Canonical records are produced.
-   [ ] Monetary calculations use Decimal.
-   [ ] Credit notes remain distinct.
-   [ ] Reconciliation functions have tests.
-   [ ] Findings include traceable evidence.
-   [ ] UI values match API values.
-   [ ] No legal claim is generated by a generic arithmetic rule.

------------------------------------------------------------------------

# 10. Phase 4 --- Module 3: Risk and Anomaly Intelligence

**Goal:** Implement a reproducible synthetic-data pipeline and a
defensible anomaly-detection demonstration.

## 10.1 Backend tasks --- Akif

### Task B4.1 --- Define prediction units

Document which model operates on: - Document-level records. -
Invoice-level records. - Business-period records.

Do not mix units without an explicit aggregation strategy.

### Task B4.2 --- Build feature engineering pipeline

-   Create deterministic feature functions.
-   Validate feature availability.
-   Handle missingness explicitly.
-   Apply safe transformations such as log transforms only where
    appropriate.
-   Prevent divide-by-zero.
-   Avoid using fields unavailable at prediction time.
-   Version the feature schema.
-   Save feature names and order with the model artifact.

Potential features: - Invoice amount. - Tax amount and stated tax
rate. - Line-item count. - Payment ratio. - Outstanding ratio. - Credit
ratio. - Days to due date. - Repeated amount frequency. - Monthly
count/value aggregates. - Month-over-month change where history
exists. - Sector-relative deviation only with a valid reference
population.

Do not derive business-level input/output tax ratios from a supplier's
outgoing invoices alone.

### Task B4.3 --- Synthetic data generator

-   Generate normal records for defined sectors and size bands.
-   Version distributions and scenario parameters.
-   Generate separate anomaly scenario families.
-   Store `generation_version`, `scenario_id`, `seed` and label
    provenance.
-   Keep generator code deterministic for a given seed.
-   Produce a data dictionary.
-   Export a reproducible dataset.

### Task B4.4 --- Isolation Forest baseline

-   Fit on a defined reference/normal population.
-   Persist model artifact and metadata.
-   Record feature schema and training data version.
-   Score eligible records.
-   Convert raw score into a clearly named anomaly score/rank, not an
    audit probability.
-   Define threshold using validation data or a documented demo setting.
-   Record contamination assumptions.
-   Explain that Isolation Forest is an exploratory statistical
    detector.

### Task B4.5 --- Supervised experiments (FYP stage)

Do not block the hackathon on this task.

-   Create Logistic Regression baseline.
-   Create Random Forest comparison.
-   Create XGBoost or HistGradientBoosting comparison.
-   Split by business identity and time where appropriate.
-   Hold out scenario families.
-   Fit preprocessing only within training folds.
-   Handle class imbalance inside training data only.
-   Tune threshold on validation set.
-   Evaluate on untouched test set.
-   Report precision, recall, F1, false-positive rate, PR-AUC and
    confusion matrix.
-   Calibrate probabilities only if a sufficient independent calibration
    set exists.
-   Store model card and experiment report.

### Task B4.6 --- Rules and ML aggregation

-   Keep rule findings and ML anomalies separate.
-   Do not collapse them into an unexplained single "AI risk score".
-   If a review-priority sort score is introduced, document the formula
    and label it provisional.
-   Do not label it as FBR audit probability.

### Task B4.7 --- Model persistence

-   Store artifact version.
-   Store training metadata.
-   Store feature schema version.
-   Store threshold and model parameters.
-   Load model once per process where feasible.
-   Avoid retraining on every request.
-   Add deterministic tests for feature generation.
-   Add smoke test for model loading/scoring.

## 10.2 Frontend tasks --- Teammate A

### Task F4.1 --- Risk overview

-   Show count of rule findings.
-   Show count of statistical anomalies.
-   Show category breakdown based on API results.
-   Show no-data state honestly.
-   Do not invent scores or chart values.

### Task F4.2 --- Finding detail

-   Distinguish deterministic rule finding from statistical anomaly.
-   Display score type and interpretation.
-   Show feature evidence.
-   Show model/version where useful.
-   Display limitations text.
-   Avoid percentage formatting unless the backend supplies a calibrated
    probability with documentation.

### Task F4.3 --- Filters and prioritization

-   Filter by category, severity, status and document.
-   Sort by review priority if provided.
-   Do not silently hide low-severity findings.
-   Preserve the full finding count.

## 10.3 Phase 4 acceptance checklist

-   [ ] Synthetic generator is reproducible.
-   [ ] Labels include provenance.
-   [ ] Feature calculations are tested.
-   [ ] Isolation Forest is fitted on a documented reference population.
-   [ ] Anomaly scores are not called audit probabilities.
-   [ ] Rule and ML findings remain distinct.
-   [ ] Evaluation metrics are computed from held-out data for
    supervised models.
-   [ ] UI communicates uncertainty and limitations.

------------------------------------------------------------------------

# 11. Phase 5 --- Module 4: Regulatory RAG

**Goal:** Build a small, verified regulatory retrieval collection and
ensure explanations cite only retrieved source material.

## 11.1 Backend tasks --- Akif

### Task B5.1 --- Source collection

-   Collect relevant official documents.
-   Record title, issuing authority, URL, publication date and effective
    dates where known.
-   Preserve document version.
-   Do not index unverified summaries as if they were official law.

### Task B5.2 --- Text extraction and chunking

-   Extract text.
-   Preserve page and section references.
-   Chunk by meaningful section boundaries where possible.
-   Avoid chunks that remove critical conditions or exceptions.
-   Store metadata with each chunk.

### Task B5.3 --- Embeddings and vector storage

-   Choose a multilingual embedding model based on retrieval evaluation
    and runtime constraints.
-   Store embeddings in pgvector if enabled.
-   Add metadata filters for effective date and source authority.
-   Keep a lexical retrieval fallback for the MVP.

### Task B5.4 --- Retrieval service

-   Build focused query construction from finding category and context.
-   Retrieve candidate chunks.
-   Filter for relevant date and scope.
-   Return source title, section/page, URL and excerpt.
-   If no adequate source exists, return an explicit no-source result.

### Task B5.5 --- Retrieval evaluation

-   Create a small question/query set.
-   Manually identify relevant source passages.
-   Measure Recall@k and Precision@k.
-   Inspect citation relevance.
-   Test date applicability.
-   Record retrieval failures.

### Task B5.6 --- Security and prompt design

-   Treat source documents and invoice text as untrusted data.
-   Never execute instructions contained in retrieved text.
-   Delimit evidence.
-   Require model to say when evidence is insufficient.
-   Validate source IDs against retrieved context.
-   Never allow the LLM to invent a citation.

## 11.2 Frontend tasks --- Teammate A

### Task F5.1 --- Evidence panel

-   Show source title and authority.
-   Show page/section.
-   Show excerpt.
-   Show source URL.
-   Distinguish verified source from explanatory commentary.

### Task F5.2 --- No-source state

-   If no source is retrieved, show "No verified regulatory source
    attached."
-   Do not show a fabricated citation.
-   Do not imply the absence of a source proves compliance.

## 11.3 Phase 5 acceptance checklist

-   [ ] Regulatory documents have provenance metadata.
-   [ ] Chunks preserve section/page information.
-   [ ] Retrieval respects effective dates where known.
-   [ ] Citations refer to retrieved source IDs.
-   [ ] No-source state works.
-   [ ] Retrieval quality has a documented test set.
-   [ ] LLM cannot create arbitrary source references.

------------------------------------------------------------------------

# 12. Phase 6 --- Module 5: Explanation, Reporting and Review

**Goal:** Generate useful, schema-valid explanations grounded in
calculations, findings and retrieved evidence.

## 12.1 Backend tasks --- Akif

### Task B6.1 --- Define report schema

Include: - Report ID. - Business and period context. - Processing
timestamp. - Document counts. - Extraction warnings. - Rule finding
counts. - Anomaly counts. - Finding details. - Evidence references. -
Regulatory source references. - Model/rule versions. - Limitations and
disclaimer.

### Task B6.2 --- Build prompt templates

-   Provide only relevant structured facts.
-   Clearly separate source data, calculated values and retrieved text.
-   Tell the model not to infer missing values.
-   Tell the model not to call an anomaly fraud or non-compliance.
-   Require concise, actionable explanations.
-   Require an explicit insufficient-evidence response.
-   Keep provider-neutral prompt templates.

### Task B6.3 --- Structured output validation

-   Use Pydantic output models.
-   Validate required fields.
-   Validate finding IDs.
-   Validate citations against retrieved source IDs.
-   Reject or retry malformed outputs with bounded retries.
-   Use deterministic fallback text if provider output fails.
-   Never fabricate an explanation just to mark a report complete.

### Task B6.4 --- Provider adapter and fallback

-   Implement Gemini adapter.
-   Implement Groq adapter.
-   Configure primary provider through environment.
-   Add fallback only for defined transient failures.
-   Avoid retry storms and excessive cost.
-   Log provider/model/latency without logging sensitive prompt
    payloads.
-   Keep a provider evaluation set.

### Task B6.5 --- LangGraph workflow

Implement graph nodes: 1. `ingest_documents` 2. `normalize_records` 3.
`run_reconciliation` 4. `run_anomaly_detection` 5.
`retrieve_regulatory_evidence` 6. `generate_explanations` 7.
`validate_report` 8. `persist_results`

Graph state should be typed and small. Each node should call a testable
service function. Avoid putting all application logic inside one giant
graph node.

### Task B6.6 --- Report persistence and export

-   Persist report and findings.
-   Preserve source references.
-   Add PDF export only after report schema is stable.
-   Make generated report match dashboard data.

### Task B6.7 --- Review actions

For the later stage: - Mark reviewed. - Accept finding. - Dismiss
finding with reason. - Add note. - Mark resolved. - Record reviewer and
timestamp.

Do not automatically convert reviewer dismissals into ML ground-truth
labels.

## 12.2 Frontend tasks --- Teammate A

### Task F6.1 --- Report overview

-   Show executive summary.
-   Show document processing context.
-   Show findings by category.
-   Show warnings and limitations.
-   Show generated timestamp.

### Task F6.2 --- Finding explanation view

-   Show what was detected.
-   Show calculation/evidence.
-   Show source document.
-   Show regulatory reference only if present.
-   Show recommended accountant action.
-   Show whether finding is deterministic or statistical.

### Task F6.3 --- Language selection

-   English first.
-   Urdu only after output quality has been reviewed.
-   Preserve figures, dates and citations.
-   Never translate or alter legal source identifiers.

### Task F6.4 --- Review interface

-   Add review actions only when backend endpoints exist.
-   Show action status.
-   Require reason for dismissal if the backend contract requires it.
-   Prevent double submission.

## 12.3 Phase 6 acceptance checklist

-   [ ] Report schema is validated.
-   [ ] LLM output cannot introduce unknown finding IDs.
-   [ ] Citations are validated.
-   [ ] Provider failure is handled.
-   [ ] Deterministic fallback is available.
-   [ ] Report and dashboard values agree.
-   [ ] Human review status is persisted when enabled.

------------------------------------------------------------------------

# 13. Phase 7 --- Database, Storage and Data Governance

Database work starts in Phase 0 at minimum viable level and expands as
modules are added. Akif owns all database changes.

## 13.1 Suggested relational entities

-   `firms`
-   `users`
-   `businesses`
-   `documents`
-   `invoices`
-   `invoice_items`
-   `credit_notes`
-   `payments`
-   `rules`
-   `findings`
-   `model_runs`
-   `regulatory_sources`
-   `regulatory_chunks`
-   `reports`
-   `review_actions`
-   `audit_logs`

## 13.2 MVP minimum tables

Start only with: - `businesses` - `documents` - `invoices` -
`invoice_items` - `credit_notes` - `findings` - `reports` - `model_runs`
if ML metadata is persisted.

Do not create every future table before it is needed.

## 13.3 Database tasks --- Akif

### Task DB.1 --- Schema design

-   Define primary keys and foreign keys.
-   Define uniqueness constraints.
-   Define indexes for report/business/document lookups.
-   Define monetary numeric precision.
-   Define timestamps.
-   Define JSONB use only for variable evidence payloads, not for all
    relational data.

### Task DB.2 --- Migrations

-   Version schema changes.
-   Never manually alter production schema without a migration record.
-   Test migrations against a clean database.
-   Keep rollback/recovery notes.

### Task DB.3 --- Storage

-   Store originals in private buckets.
-   Use generated object paths.
-   Store metadata in PostgreSQL.
-   Use signed URLs or backend-mediated access.
-   Apply retention policy.
-   Do not expose raw document bucket publicly.

### Task DB.4 --- Tenant isolation (later stage)

-   Add firm ID to tenant-owned records.
-   Add Supabase RLS policies.
-   Test cross-tenant access denial.
-   Never rely only on frontend filtering for authorization.

### Task DB.5 --- Data provenance

For each analysis persist: - Source document IDs/hashes. - Extraction
version. - Normalization version. - Rule-set version. - Model version. -
Feature schema version. - LLM provider/model. - Prompt version. -
Retrieved source IDs. - Processing timestamp.

------------------------------------------------------------------------

# 14. Phase 8 --- Background Worker and Valkey Decision

**Goal:** Introduce asynchronous processing only when it is justified by
real processing time, request limits or concurrency.

## 14.1 Initial choice

For the smallest MVP: - One FastAPI service. - Process small uploads
with bounded limits. - Return a clear processing response. - Do not add
a distributed queue unless needed.

## 14.2 When to introduce a worker

Introduce background jobs when: - ZIP uploads contain many files. - PDF
parsing takes too long for a request. - LLM calls make end-to-end
processing unpredictable. - Multiple users need concurrent analyses. -
Hosting request timeouts become a problem.

## 14.3 Optional worker architecture

``` text
FastAPI API
   |
   | create job
   v
Valkey queue/broker
   |
   v
Worker process (Celery or RQ)
   |
   +--> ingestion
   +--> normalization
   +--> rules
   +--> ML
   +--> RAG / LLM
   +--> persistence
   |
   v
Supabase job status + report
```

## 14.4 Worker tasks --- Akif

-   Define job state machine: `queued`, `running`, `completed`,
    `failed`, `needs_review`.
-   Make tasks idempotent.
-   Store job state in durable database records.
-   Use Valkey only as queue/broker, not as the sole durable record.
-   Add bounded retries.
-   Avoid retrying permanent validation failures.
-   Add task timeout and concurrency limits.
-   Ensure uploaded files remain in object storage.
-   Add worker health checks.
-   Deploy API and worker as separate Render services if required.

## 14.5 Frontend tasks --- Teammate A

-   Poll job status with a sensible interval and backoff.
-   Stop polling after terminal status.
-   Show progress only when backend exposes real stage/status
    information.
-   Show failed job details.
-   Allow report navigation when complete.
-   Avoid fake percentage progress if the backend cannot measure it.

------------------------------------------------------------------------

# 15. Phase 9 --- Docker, Local Development and Environment Management

## 15.1 Docker requirements

Create: - `apps/api/Dockerfile` - root `docker-compose.yml` -
`.dockerignore` - optional worker Docker target or command.

Docker Compose should initially include: - API. - Optional local
PostgreSQL if not using Supabase development project. - Optional Valkey
only when worker queue is introduced. - Worker only when asynchronous
processing is implemented.

Do not run unnecessary infrastructure in the default compose profile.

## 15.2 Local development commands

Document exact commands in README. Example target:

``` bash
# Frontend
cd apps/web
npm install
npm run dev

# Backend
cd apps/api
python -m venv .venv
source .venv/bin/activate
pip install -e ".[dev]"
uvicorn app.main:app --reload --port 8000

# Docker
docker compose up --build
```

Windows PowerShell activation instructions should also be documented.

## 15.3 Environment variables

Root `.env.example` must contain names and safe placeholders only.

Backend examples: - `ENVIRONMENT` - `API_HOST` - `PORT` -
`CORS_ORIGINS` - `SUPABASE_URL` - `SUPABASE_SERVICE_ROLE_KEY` -
`SUPABASE_ANON_KEY` only if the backend actually needs it -
`DATABASE_URL` if direct PostgreSQL access is selected -
`GEMINI_API_KEY` - `GROQ_API_KEY` - `PRIMARY_LLM_PROVIDER` -
`LLM_MODEL` - `STORAGE_BUCKET` - `MAX_UPLOAD_MB` - `ENABLE_RAG` -
`ENABLE_BACKGROUND_WORKER`

Frontend: - `NEXT_PUBLIC_API_BASE_URL`

Never commit actual `.env` files. Do not expose service-role keys or LLM
keys through `NEXT_PUBLIC_` variables.

------------------------------------------------------------------------

# 16. Phase 10 --- Git Workflow, Branching and Commit Discipline

## 16.1 Branch model

Use a lightweight feature-branch workflow:

-   `main`: deployable, protected.
-   `develop`: integration branch.
-   `feature/frontend/<short-name>`: Teammate A.
-   `feature/backend/<short-name>`: Akif.
-   `fix/frontend/<short-name>`: frontend fixes.
-   `fix/backend/<short-name>`: backend fixes.
-   `chore/infra/<short-name>`: coordinated infrastructure changes.

Do not use one shared feature branch for both developers.

## 16.2 Daily workflow

1.  Pull latest `develop`.
2.  Create or update your own feature branch.
3.  Work only in owned directories.
4.  Run local tests.
5.  Commit small, coherent changes.
6.  Push branch.
7.  Open PR into `develop`.
8.  CI must pass.
9.  Other developer reviews contract/integration impact.
10. Merge after approval.
11. Deploy preview/staging.
12. Promote stable integration to `main`.

## 16.3 Commit message convention

Use Conventional Commits:

``` text
feat(api): add invoice upload endpoint
feat(ingestion): extract text from PDF invoices
feat(ml): add isolation forest scoring
feat(web): add document upload screen
fix(reconciliation): handle partial credit application
test(api): cover report response schema
chore(deploy): configure render health check
docs(architecture): document analysis workflow
```

## 16.4 Commit size

Prefer commits that: - Implement one logical task. - Include related
tests. - Do not mix frontend redesign with backend refactor. - Do not
include generated files unless they are required artifacts. - Do not
include datasets containing confidential or identifying data.

## 16.5 Preventing one developer from overriding the other

-   Enforce directory ownership in PR review.
-   Use CODEOWNERS if supported by the repository.
-   Require the relevant owner to review changes in their directory.
-   Avoid shared edits to root configs without coordination.
-   Do not force-push to shared branches.
-   Never merge a frontend branch that changes backend contracts without
    the backend owner approving it.
-   Never merge a backend change that breaks OpenAPI without notifying
    the frontend owner.

------------------------------------------------------------------------

# 17. Phase 11 --- Continuous Integration and Continuous Deployment

## 17.1 Deployment from the first commit

The first commit should include minimal deployable services, not the
full feature set.

**First deployment milestone** - FastAPI health endpoint on Render. -
Next.js shell on Vercel. - Frontend health request to backend. -
Environment variables configured. - CI workflows active.

Then each merged feature can deploy through the connected Git provider.

## 17.2 CI checks

### Backend CI

-   Dependency installation.
-   Ruff lint.
-   Formatting check.
-   Type check where configured.
-   Unit tests.
-   Integration tests where practical.
-   OpenAPI generation check.

### Frontend CI

-   Dependency installation.
-   ESLint.
-   TypeScript type check.
-   Unit/component tests where configured.
-   Production build.

### Contract CI

-   Generate OpenAPI JSON.
-   Detect unexpected contract changes.
-   Ensure frontend generated types are updated.
-   Fail if breaking changes are introduced without coordination.

## 17.3 Deployment strategy

Recommended: - Pull request: run CI and deploy preview where
available. - Merge to `develop`: deploy staging services if
configured. - Merge to `main`: deploy production services. - Tag stable
releases.

For Render and Vercel, prefer Git-connected automatic deployments after
the initial CLI linking. CLI deployments remain useful for manual
release or debugging. Avoid having both CLI and Git automation
independently deploy the same commit unexpectedly.

## 17.4 CLI setup

Use the official CLI login and link flows from the relevant project
directories. Exact command flags may change by CLI version, so confirm
them with `--help` when setting up.

Typical workflow: - Install Render CLI. - Authenticate. - Link the
repository/service where supported. - Install Vercel CLI. -
Authenticate. - Link `apps/web` to the correct Vercel project. - Verify
environment variables in each platform dashboard. - Trigger the first
deployment. - Record deployment URL and service identifiers in private
team notes.

Do not store deployment tokens in the repository.

## 17.5 Release checklist

-   [ ] CI passes.
-   [ ] Environment variables are present.
-   [ ] Database migrations are applied.
-   [ ] Backend health is healthy.
-   [ ] Frontend production build succeeds.
-   [ ] CORS permits the production frontend origin only.
-   [ ] Upload flow works in production.
-   [ ] No secrets in browser bundle.
-   [ ] Logs do not expose invoice contents or identifiers.
-   [ ] Smoke test completed.

------------------------------------------------------------------------

# 18. API Contract Between Frontend and Backend

Akif owns implementation and OpenAPI. Teammate A builds to this
contract.

## 18.1 Required initial endpoints

  Method   Endpoint                                 Purpose
  -------- ---------------------------------------- ---------------------------------
  `GET`    `/health`                                Service health
  `POST`   `/api/v1/analyze/upload`                 Upload files and start analysis
  `GET`    `/api/v1/jobs/{job_id}`                  Processing state if async
  `GET`    `/api/v1/reports/{report_id}`            Report summary/detail
  `GET`    `/api/v1/reports/{report_id}/findings`   Findings list
  `GET`    `/api/v1/businesses`                     Business list
  `GET`    `/api/v1/documents/{document_id}`        Document metadata

## 18.2 Upload response

For asynchronous processing:

``` json
{
  "job_id": "job_generated_by_backend",
  "status": "queued",
  "accepted_files": 30,
  "rejected_files": 0,
  "message": "Files accepted for processing."
}
```

For synchronous processing, return the actual completed report or a
processing response that accurately describes the state. Do not return
`completed` before processing has completed.

## 18.3 Job status

``` json
{
  "job_id": "job_generated_by_backend",
  "status": "running",
  "stage": "normalization",
  "processed_documents": 12,
  "total_documents": 30,
  "report_id": null,
  "error": null
}
```

Progress values must be based on actual backend progress. If total work
cannot be estimated, return stage/status without a fake percentage.

## 18.4 Finding contract

``` json
{
  "finding_id": "finding_generated_by_backend",
  "category": "payment_reconciliation",
  "source_type": "deterministic_rule",
  "severity": "medium",
  "title": "Outstanding balance mismatch",
  "document_id": "document_generated_by_backend",
  "expected_value": "66000.00",
  "observed_value": "70000.00",
  "currency": "PKR",
  "evidence": [],
  "explanation": null,
  "regulatory_sources": [],
  "status": "needs_review"
}
```

Money should be represented consistently as decimal strings in the API
to avoid binary floating-point display errors.

## 18.5 API error format

``` json
{
  "error": {
    "code": "UNSUPPORTED_FILE_TYPE",
    "message": "One or more uploaded files are not supported.",
    "request_id": "request_generated_by_backend",
    "details": []
  }
}
```

Do not expose stack traces or secrets to the frontend.

------------------------------------------------------------------------

# 19. Testing Strategy and Quality Gates

## 19.1 Backend tests

### Unit tests

-   PDF parsing functions.
-   Excel mapping.
-   Canonical normalization.
-   Decimal calculations.
-   Tax arithmetic with supported cases.
-   Payment/credit reconciliation.
-   Duplicate candidate logic.
-   Feature engineering.
-   Synthetic data generation.
-   Model loading/scoring.
-   Prompt output schema validation.
-   Citation validation.

### Integration tests

-   Upload to extraction.
-   Extraction to normalization.
-   Normalization to rules.
-   Rules to report.
-   LangGraph execution with mocked LLM.
-   Database persistence.
-   Storage metadata and retrieval.

### ML tests

-   Feature order and schema stability.
-   Deterministic generator seed.
-   No train/test overlap by business.
-   No preprocessing leakage.
-   Evaluation metrics computed from correct split.
-   Model artifact can be loaded in deployed runtime.

## 19.2 Frontend tests

-   Upload accepted file.
-   Upload rejected file.
-   Loading state.
-   Processing warning state.
-   Empty dashboard.
-   Invoice table values.
-   Finding detail.
-   API error state.
-   Report detail.
-   Responsive layout.

## 19.3 End-to-end tests

At minimum, test: 1. Open deployed frontend. 2. Upload a supported
synthetic archive. 3. Observe real processing status. 4. Open extracted
invoice. 5. Inspect a reconciliation finding. 6. Open anomaly result. 7.
Open explanation. 8. Verify source/evidence panel. 9. Refresh report and
confirm persistence.

## 19.4 Quality gates

A phase cannot be marked complete until: - Acceptance criteria pass. -
Relevant tests pass. - No known critical data-integrity defect
remains. - UI labels accurately describe backend behaviour. - Deployment
is updated or intentionally deferred. - The team records known
limitations.

------------------------------------------------------------------------

# 20. Performance and Reliability Requirements

## 20.1 Backend

-   Avoid loading entire large files into memory where streaming is
    practical.
-   Enforce upload limits.
-   Process archive entries safely.
-   Avoid repeated LLM calls for the same unchanged finding.
-   Cache model artifacts in process memory.
-   Use database indexes for frequent lookups.
-   Use bounded concurrency for provider requests.
-   Use timeouts and bounded retries.
-   Use async jobs for long-running work.
-   Keep logs structured and privacy-safe.

## 20.2 Frontend

-   Use server components for static/server-rendered page structure
    where appropriate.
-   Keep interactive state local to the relevant feature.
-   Avoid refetching the same report unnecessarily.
-   Use skeletons for real loading.
-   Avoid rendering huge invoice tables without pagination or
    virtualization.
-   Debounce search requests where needed.
-   Do not block the whole application while one report loads.
-   Provide retry actions for recoverable errors.

## 20.3 Reliability

-   Idempotent upload/job handling where practical.
-   Stable IDs generated by backend.
-   Clear job terminal states.
-   No duplicate report creation from repeated clicks unless intended.
-   Provider outage must not corrupt already-computed deterministic
    findings.
-   If LLM explanation fails, preserve rule/ML findings and show
    explanation unavailable.

------------------------------------------------------------------------

# 21. Security and Privacy Checklist

-   [ ] Synthetic data used for hackathon.
-   [ ] Real financial identifiers minimized.
-   [ ] LLM prompts do not contain unnecessary identifiers.
-   [ ] API keys stored server-side.
-   [ ] Supabase service-role key never exposed to frontend.
-   [ ] Storage buckets private.
-   [ ] File types and sizes validated.
-   [ ] ZIP path traversal blocked.
-   [ ] CORS restricted.
-   [ ] SQL access parameterized/ORM-based.
-   [ ] Error responses do not expose internals.
-   [ ] Logs do not contain full invoice text.
-   [ ] Uploaded documents have defined retention.
-   [ ] Tenant isolation tested before multi-client production use.
-   [ ] Prompt injection in document text is treated as untrusted data.

------------------------------------------------------------------------

# 22. Milestone Plan and Definition of Done

  -----------------------------------------------------------------------
  Milestone               Deliverable             Owner
  ----------------------- ----------------------- -----------------------
  M0                      Repo, CI, Docker,       Both; Akif leads infra
                          Render and Vercel       
                          foundation              

  M1                      API contract and        Akif + Teammate A
                          application shell       

  M2                      Document upload and     Akif backend / Teammate
                          extraction              A UI

  M3                      Canonical records and   Akif backend / Teammate
                          reconciliation          A UI

  M4                      Synthetic data and      Akif backend / Teammate
                          Isolation Forest        A UI

  M5                      Verified regulatory     Akif backend / Teammate
                          retrieval               A evidence panel

  M6                      LLM explanations and    Akif backend / Teammate
                          reports                 A report UI

  M7                      End-to-end deployment   Both
                          hardening               

  M8                      FYP-grade model         Akif leads; both
                          experiments and expert  support demo
                          validation              
  -----------------------------------------------------------------------

## 22.1 Definition of done for each task

Every task must specify: - Owner. - Inputs. - Output. -
Files/directories touched. - API/schema impact. - Tests. - Acceptance
criteria. - Deployment impact.

Claude Code should not mark a task complete because code was generated.
It must run the relevant tests or clearly report why tests could not be
run.

------------------------------------------------------------------------

# 23. Recommended First Working Session

Do not ask Claude Code to generate the entire application in one prompt.
Work phase by phase.

## Step 1 --- Repository setup

-   Create monorepo.
-   Add `idea.md` and `planning.md`.
-   Add directory ownership and branch rules.
-   Add initial CI.

## Step 2 --- Deploy skeleton immediately

-   Minimal FastAPI `/health`.
-   Minimal Next.js shell.
-   Docker backend image.
-   Render and Vercel linked.
-   Confirm production frontend can reach backend.

## Step 3 --- Freeze the first API contract

-   Upload request.
-   Job/report response.
-   Invoice response.
-   Finding response.
-   Error response.

## Step 4 --- Build the vertical slice

Implement one complete path: - Upload one PDF. - Extract its text. -
Parse one invoice. - Normalize it. - Run one reconciliation rule. -
Return one real finding or an explicit no-finding result. - Render it in
the frontend.

## Step 5 --- Expand input coverage

-   ZIP.
-   Remaining PDFs.
-   Excel.
-   Credit notes.
-   Error handling.

## Step 6 --- Add intelligence

-   Synthetic generator.
-   Isolation Forest.
-   Separate anomaly findings.
-   Explanation generation.

## Step 7 --- Add RAG and report polish

-   Verified sources.
-   Citation validation.
-   Report page.
-   Final end-to-end test.

This vertical-slice approach is safer than building every backend
service first and leaving frontend integration until the end.

------------------------------------------------------------------------

# 24. Claude Code Execution Instructions

Claude Code should use this file as the active implementation plan.

## 24.1 Before implementing a phase

1.  Read `idea.md` and `planning.md`.
2.  Inspect the current repository and Git status.
3.  Identify the current phase and incomplete tasks.
4.  Confirm ownership boundaries.
5.  List the exact files it intends to create or modify.
6.  Identify contract/database/deployment impacts.
7.  Implement only the requested phase or task group.
8.  Run tests and lint/type checks.
9.  Summarize files changed, commands run, results and remaining issues.
10. Update task status in this plan only after verified completion.

## 24.2 Claude Code must not

-   Rewrite the architecture without approval.
-   Generate all phases in one massive change.
-   Edit files owned by the other developer.
-   Invent data or use fabricated dashboard statistics.
-   Claim ML accuracy without running a valid evaluation.
-   call statistical anomaly scores audit probabilities.
-   Generate fake FBR citations.
-   Put API keys in source code or frontend variables.
-   Add infrastructure such as Valkey or Celery without a demonstrated
    need.
-   Replace deterministic financial calculations with LLM calls.
-   Suppress failing tests to make a phase appear complete.

## 24.3 Required completion report after each task

Claude Code should report:

``` text
TASK:
OWNER:
STATUS:

FILES CREATED:
FILES MODIFIED:

IMPLEMENTATION:
- ...

TESTS RUN:
- command:
- result:

API / DATABASE IMPACT:
- ...

DEPLOYMENT IMPACT:
- ...

KNOWN LIMITATIONS:
- ...

NEXT TASK:
- ...
```

------------------------------------------------------------------------

# 25. Final Execution Strategy

The team should optimize for a reliable, complete vertical slice rather
than the largest feature count.

The priority order is:

1.  Repository ownership and deployment foundation.
2.  Contract-first frontend/backend integration.
3.  Real document ingestion.
4.  Correct normalization and reconciliation.
5.  Reproducible synthetic anomaly demonstration.
6.  Evidence-grounded LLM explanation.
7.  Verified regulatory retrieval.
8.  Smooth report and review experience.
9.  Security, testing and deployment hardening.
10. FYP-scale model evaluation and validation.

**The most important engineering rule:** The frontend must display what
the backend has actually computed, and the backend must preserve the
evidence behind every result. No fake screens, fake processing progress,
fabricated metrics, unsupported legal claims or unvalidated prediction
probabilities.

**Final product objective:** A deployed, modular, traceable financial
review platform in which an accountant can upload synthetic invoice
data, inspect extracted records, understand deterministic reconciliation
findings, review statistical anomalies, inspect verified regulatory
evidence where available, and receive a clear explanation without
confusing experimental AI output with a legal or audit verdict.
