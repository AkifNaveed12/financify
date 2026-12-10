# Hisaab Guard — System Architecture

**Document:** `architecture.md`  
**Project:** Hisaab Guard  
**Version:** 1.0.0  
**Status:** Proposed target architecture aligned with the current product, planning, API, AI/ML and database specifications  
**Architecture style:** Modular monolith, contract-first API, asynchronous-capable processing pipeline  
**Frontend:** Next.js App Router + TypeScript  
**Backend:** FastAPI + Python  
**Database:** Supabase PostgreSQL  
**Object storage:** Private Supabase Storage  
**Workflow orchestration:** LangGraph  
**LLM integrations:** Gemini and Groq through backend-only provider adapters  
**ML:** scikit-learn initially; evaluated tabular candidates during FYP  
**Deployment:** Vercel (web), Render (API and optional worker), Supabase (database and storage)  
**Primary implementation owner:** Akif (backend, AI/ML, database, integrations and deployment)  
**Frontend owner:** Teammate A (Next.js application and API integration)

---

# 0. Purpose, authority and how to use this document

This document describes how the complete Hisaab Guard system is assembled, how requests and data move through it, which component owns each responsibility, how AI workflows are orchestrated, and how developers and coding agents should implement the architecture without creating incompatible subsystems.

It is an architecture companion to the existing project documents:

| Document | Authority |
|---|---|
| `idea.md` | Product intent, scope, user needs, limitations and non-negotiable principles |
| `planning.md` | Implementation order, phases, team ownership, repository conventions and delivery criteria |
| `api specification.md` | Public API contract, endpoint semantics, request/response schemas and error behavior |
| `AI ML.md` | Extraction, normalization, rules, ML, RAG, LangChain/LangGraph and LLM engineering |
| `database schema.md` | Relational model, tenant boundaries, persistence, constraints, indexes and provenance |
| `architecture.md` | System-wide component boundaries, connections, runtime flows, deployment topology and agent instructions |

If these documents disagree, do not silently invent a compromise. Record the conflict and resolve it with the owners. The product guardrails in `idea.md`, the public API contract in `api specification.md`, and tested database migrations remain authoritative in their respective domains.

## 0.1 Architecture goals

The architecture must:

1. Accept supported PDF, Excel, CSV and ZIP uploads safely.
2. Preserve original files and their provenance.
3. Extract candidate financial information without pretending uncertain values are facts.
4. Normalize records into a canonical financial model.
5. run deterministic arithmetic, data-quality and reconciliation checks.
6. Run statistical anomaly detection separately from deterministic rules.
7. Retrieve regulatory evidence only when relevant and only from a verified knowledge base.
8. Generate explanations grounded in stored findings and retrieved evidence.
9. Give accountants control over review decisions.
10. Support multiple firms, users and managed businesses with strict tenant isolation as the product matures.
11. Preserve enough version metadata to reproduce an analysis.
12. Scale processing independently from the user interface without prematurely adopting microservices.
13. Keep the frontend, backend, database and AI/ML responsibilities explicit.
14. Remain testable locally and deployable with the chosen student-project infrastructure.

## 0.2 Non-goals

The architecture does not turn Hisaab Guard into:

- An FBR product or official tax filing/approval system.
- A system that certifies statutory compliance.
- A predictor of whether FBR will audit a business.
- A fraud verdict engine.
- An autonomous accountant or legal adviser.
- A general-purpose chatbot with unrestricted access to the database.
- A microservice platform for its own sake.

An anomaly is a reason to investigate, not proof of fraud or a statutory violation.

## 0.3 Core architectural principle

> **Deterministic systems establish financial facts; ML prioritizes unusual patterns; retrieval supplies regulatory evidence; LLMs explain the evidence; accountants retain final judgment.**

Never reverse this responsibility chain.

---

# 1. Architecture decisions at a glance

| Concern | Decision | Reason |
|---|---|---|
| Overall architecture | Modular monolith initially | Clear internal boundaries without distributed-system overhead |
| Repository | Monorepo | Shared contracts and coordinated delivery by two developers |
| Public interface | FastAPI REST API under `/api/v1` | One backend boundary for web, storage and AI providers |
| Frontend hosting | Vercel | Fits Next.js deployment |
| API hosting | Render | Fits the current project plan and Dockerized FastAPI |
| Database | Supabase PostgreSQL | Relational integrity and managed PostgreSQL |
| File storage | Private Supabase Storage | Original files must not be public |
| ORM/migrations | SQLAlchemy + Alembic | Explicit persistence layer and versioned schema changes |
| Validation | Pydantic | Shared API/domain boundary validation |
| Long-running jobs | Synchronous first where safe; optional worker later | Avoid ambiguous job semantics and premature queue infrastructure |
| Durable job state | PostgreSQL | Queue messages must not be the only record of work |
| Broker | Valkey only if worker scale requires it | Optional dispatch mechanism, not the source of truth |
| Workflow orchestration | LangGraph | Explicit state and controlled node transitions |
| LLM integrations | Provider adapter for Gemini/Groq | Avoid provider-specific logic throughout the codebase |
| ML | scikit-learn baseline | Practical and reproducible starting point |
| Vector retrieval | pgvector when RAG is implemented | Keep initial retrieval infrastructure in PostgreSQL |
| Observability | Structured logs, metrics, traces and audit events | Diagnose failures without leaking financial data |
| Deployment model | Web + API + optional worker + Supabase | Simple operational footprint |

## 1.1 Why a modular monolith

A modular monolith is one deployable backend application whose internal modules have strict ownership and interfaces.

It is preferable here because:

- The team is small.
- The project is still proving its workflows and data model.
- Financial processing requires transactional consistency.
- Extraction, rules, ML and explanation share a common analysis context.
- Separate microservices would introduce network failures, service authentication, distributed tracing, version coordination and more deployment work.
- Modules can be extracted into separate services later if measured scale or team ownership justifies it.

**Modular monolith does not mean one giant Python file.** Each domain has its own package, public interfaces, tests and dependency direction.

## 1.2 Deployment boundary versus code boundary

Initially:

- `apps/web` is deployed as the frontend.
- `apps/api` is deployed as one FastAPI service.
- A separate worker process may run from the same backend codebase when asynchronous processing is enabled.
- Supabase provides PostgreSQL and private object storage.
- Gemini/Groq are external services called only by the backend.

The worker is a different runtime process, not necessarily a separate microservice or repository.

---

# 2. Complete system architecture

## 2.1 High-level component diagram

```mermaid
flowchart TB
    U[Accountant / Analyst / Firm Admin] --> B[Browser]
    B --> WEB[Next.js Web Application]
    WEB -->|HTTPS JSON / multipart| API[FastAPI Public API]

    subgraph BACKEND[FastAPI Modular Backend]
        AUTH[Authentication and Authorization]
        APP[Application Services]
        UP[Upload and Document Service]
        ORCH[Analysis Orchestrator]
        DOM[Financial Domain Services]
        RULES[Deterministic Rules Engine]
        ML[ML Anomaly Service]
        RAG[Regulatory Retrieval Service]
        EXPL[Explanation Service]
        REP[Report Service]
        AUD[Audit and Provenance Service]

        API --> AUTH
        API --> APP
        APP --> UP
        APP --> ORCH
        ORCH --> DOM
        ORCH --> RULES
        ORCH --> ML
        ORCH --> RAG
        ORCH --> EXPL
        ORCH --> REP
        APP --> AUD
        ORCH --> AUD
    end

    UP --> STORAGE[(Private Supabase Storage)]
    AUTH --> DB[(Supabase PostgreSQL)]
    APP --> DB
    DOM --> DB
    RULES --> DB
    ML --> DB
    RAG --> DB
    EXPL --> DB
    REP --> DB
    AUD --> DB

    ORCH -. optional dispatch .-> Q[Valkey / Job Broker]
    Q -.-> WORKER[Python Worker Runtime]
    WORKER --> ORCH

    EXPL --> PROVIDER[LLM Provider Adapter]
    PROVIDER --> GEM[Gemini API]
    PROVIDER --> GROQ[Groq API]

    RAG --> VEC[(pgvector / Regulatory Chunks)]
    REP --> FILES[Generated Report Objects]
    FILES --> STORAGE

    WEB -->|poll / refresh / future SSE| API
```

### How to read this diagram

- The browser never connects directly to Gemini, Groq, the worker, or the database using privileged credentials.
- FastAPI is the single trusted application boundary.
- Application services coordinate use cases; they do not contain every business rule themselves.
- The domain layer owns canonical financial concepts and calculations.
- The orchestration layer controls the sequence of processing steps.
- PostgreSQL stores structured records, job state, findings, provenance and review actions.
- Supabase Storage stores source files and generated report files.
- pgvector stores embeddings associated with verified regulatory chunks.
- The LLM provider adapter is only used by backend explanation or constrained extraction fallback tasks.
- A worker can execute the same application pipeline outside the API request process.

## 2.2 Logical layers

| Layer | Main responsibility | Must not do |
|---|---|---|
| Presentation | Screens, forms, tables, charts, navigation and user feedback | Financial calculations or privileged database access |
| API/interface | HTTP validation, authentication, authorization, serialization and stable errors | Contain long-running ML or document-processing code |
| Application/use cases | Coordinate upload, analysis, review and report use cases | Become a second copy of domain rules |
| Domain | Canonical records, money arithmetic, reconciliation, rule semantics | Call external LLMs or depend on HTTP request objects |
| Infrastructure | PostgreSQL, storage, queue, model files, provider SDKs | Define product policy |
| Intelligence | Statistical scoring, retrieval and evidence-grounded explanation | Turn scores into legal conclusions |
| Operations | Logging, metrics, health, deployment and recovery | Log raw financial documents or secrets |

## 2.3 Dependency direction

Use this direction:

```text
Presentation -> API contract -> Application services -> Domain
                                      |
                                      v
                                Infrastructure ports
                                      ^
                                      |
                           Infrastructure adapters
```

Domain code should not import FastAPI, Supabase SDKs, Gemini SDKs, Groq SDKs or LangGraph runtime objects.

Application services may depend on abstract interfaces such as:

- `DocumentStorage`
- `AnalysisRepository`
- `JobDispatcher`
- `TextExtractor`
- `LLMProvider`
- `EmbeddingProvider`
- `ReportRenderer`

Infrastructure implements those interfaces.

This keeps business logic testable with fakes and prevents vendor-specific code from spreading.

---

# 3. Component responsibilities and ownership

## 3.1 Frontend — Next.js

**Owner: Teammate A**

Responsibilities:

- Authentication screens and session-aware navigation.
- Firm/workspace and business selection.
- Upload interface and client-side file selection feedback.
- Document processing status.
- Invoice, credit-note and payment views.
- Findings list, filters and detail view.
- Evidence display and source-document navigation.
- Report screens and permitted exports.
- Human review actions.
- Loading, empty, error, retry and permission-denied states.
- Responsive design and accessibility.
- API client integration using generated OpenAPI TypeScript types.

Frontend rules:

1. The frontend calls only public FastAPI endpoints.
2. It never calls Gemini/Groq directly.
3. It never uses a Supabase service-role key.
4. It never connects to internal worker or ML functions.
5. It does not recalculate authoritative invoice totals.
6. It does not invent progress percentages or findings.
7. It renders backend status and result semantics faithfully.
8. It must distinguish no findings from failed analysis and from analysis still running.
9. It must not treat a statistical anomaly as a legal violation.
10. API types are generated from OpenAPI rather than manually duplicated.

## 3.2 FastAPI public API

**Owner: Akif**

Responsibilities:

- Request parsing and validation.
- Authentication/session validation.
- Firm membership and role authorization.
- Tenant scoping.
- Rate limiting and upload limits.
- Idempotency for operations where duplicate submissions are harmful.
- Application service invocation.
- Stable response and error contracts.
- Pagination and filtering.
- OpenAPI generation.
- Safe download authorization.
- Health and readiness endpoints.

The API should remain relatively thin. A route handler should validate input, establish caller context, invoke an application use case and return a response.

## 3.3 Application services

Application services represent user-visible use cases, for example:

- `CreateBusiness`
- `UploadDocuments`
- `StartAnalysis`
- `GetAnalysisStatus`
- `GetFindingDetails`
- `ReviewFinding`
- `GenerateReport`
- `DownloadSourceDocument`

They coordinate transactions and domain services. They should not duplicate calculation logic.

## 3.4 Document ingestion service

Responsibilities:

- Validate allowed extensions, MIME type and file size.
- Inspect actual file signatures where practical; do not trust only filename extensions.
- Validate ZIP entries and reject path traversal, unsafe compression ratios and unsupported contents.
- Calculate a content checksum.
- Create document metadata.
- Store the original object in a private bucket.
- Dispatch extraction.
- Track partial failures at file/document level.
- Preserve source-document identity and upload metadata.

The source file is immutable evidence. If a user uploads a corrected file, create a new document/version relationship rather than silently replacing the original.

## 3.5 Extraction adapters

Recommended initial adapters:

| Input | Adapter / library direction | Output |
|---|---|---|
| Text-based PDF | `pdfplumber` | Text, page context and candidate tables |
| Excel `.xlsx` | `pandas` + `openpyxl` | Sheets, headers, rows and cell references |
| CSV | `pandas` with explicit encoding/delimiter handling | Rows and source row references |
| ZIP | Python standard library with safety checks | Validated supported files |

Scanned PDFs may require OCR in a later phase. Do not pretend text extraction succeeded when the PDF has no usable text layer.

An LLM may be a constrained fallback for ambiguous layouts. It must return schema-bound candidate fields, and those fields must pass normal validation. It must not establish authoritative totals.

## 3.6 Financial domain services

Responsibilities:

- Canonical invoice, line-item, credit-note and payment representations.
- Date, decimal, currency and identifier normalization.
- Duplicate detection inputs.
- Arithmetic validation.
- Credit-note relationships.
- Payment allocations.
- Outstanding balance reconciliation.
- Financial feature computation.
- Explicit missing-data handling.

Use `Decimal` for money. Keep raw extracted values distinct from normalized values and derived values.

## 3.7 Deterministic rules engine

Responsibilities:

- Execute versioned rules against canonical records.
- Produce typed findings with evidence.
- Record rule ID and rule version.
- Store expected/observed values and tolerances.
- Explain the condition that was evaluated.
- Return no finding when a rule does not trigger.

Examples include:

- Line-item subtotal does not reconcile with invoice subtotal.
- Invoice total does not reconcile with subtotal plus tax/charges/discounts under the configured document model.
- Duplicate invoice candidate.
- Payment allocations exceed payment amount.
- Credit-note allocation exceeds credit-note value.
- Outstanding balance does not reconcile with invoice total less valid credits and payments.

The rule engine must not infer legal applicability from arithmetic alone.

## 3.8 ML anomaly service

Responsibilities:

- Build versioned feature vectors from canonical, validated data.
- Apply a trained and versioned model.
- Persist model version, feature schema version, threshold and reference population.
- Return anomaly scores and supported feature evidence.
- Keep ML findings separate from deterministic findings.

The initial candidate is Isolation Forest, selected as a practical unsupervised baseline—not as a proven best model. Scores are not fraud probabilities, audit probabilities or compliance probabilities.

## 3.9 Regulatory retrieval service

Responsibilities:

- Search only the approved and indexed regulatory corpus.
- Apply jurisdiction, topic, date and source-status filters.
- Retrieve passages with source/version/page/section metadata.
- Record retrieval runs and returned chunks.
- Abstain when evidence is missing or applicability cannot be established.

RAG is conditional. It should not run for every arithmetic mismatch. It should run only when a finding has a genuine regulatory dimension and the required context is available.

## 3.10 Explanation service

Responsibilities:

- Build a minimal evidence package.
- Invoke the configured LLM provider through an adapter.
- Request structured output.
- Validate citations and referenced finding IDs.
- Store prompt/model versions and generation metadata.
- Return an explanation with explicit uncertainty.
- Fall back gracefully when a provider is unavailable.

The LLM explains an established finding. It does not create financial facts, change rule outcomes, calculate authoritative totals or declare a legal violation.

## 3.11 Reporting and human review

Responsibilities:

- Assemble findings, evidence and explanations.
- Produce reports with analysis provenance.
- Store report metadata and generated files.
- Record review actions, reviewer identity, timestamp and comments.
- Preserve the original finding even if it is dismissed or resolved.

A review action is an accountable human decision, not a rewrite of the underlying calculation.

---

# 4. End-to-end runtime flows

## 4.1 Upload and document registration

```mermaid
sequenceDiagram
    autonumber
    actor User
    participant Web as Next.js
    participant API as FastAPI
    participant Auth as AuthZ
    participant DB as PostgreSQL
    participant Store as Private Storage

    User->>Web: Select PDF / Excel / CSV / ZIP
    Web->>API: POST /api/v1/uploads
    API->>Auth: Validate session, firm and business access
    Auth-->>API: Authorized caller context
    API->>API: Validate size, type and archive safety
    API->>DB: Create upload/document metadata
    API->>Store: Store original object privately
    Store-->>API: Object key and storage result
    API->>DB: Persist storage key, checksum and status
    API-->>Web: Upload response + document IDs
    Web-->>User: Show accepted / rejected files
```

Implementation notes:

1. Verify the user belongs to the firm and can access the selected business.
2. Do not accept `firm_id` as proof of authorization.
3. Generate object keys on the server; never use raw user filenames as storage paths.
4. Persist metadata and storage references.
5. If storage succeeds but DB persistence fails, handle the orphaned object through compensating cleanup or a reconciliation job.
6. If the database row is created but storage fails, mark the document as failed and retain a safe error code.
7. Return per-file outcomes for multi-file uploads.
8. Avoid logging document contents, customer identifiers or signed download URLs.

## 4.2 Analysis processing pipeline

```mermaid
flowchart TD
    A[Analysis requested] --> B[Authorize business and documents]
    B --> C[Create analysis_run and snapshot inputs]
    C --> D[Validate document readiness]
    D --> E[Extract text / sheets / tables]
    E --> F[Classify document type]
    F --> G[Extract candidate fields]
    G --> H[Validate extraction schema]
    H --> I[Normalize canonical records]
    I --> J[Run data-quality checks]
    J --> K[Run arithmetic and reconciliation rules]
    K --> L[Build financial features]
    L --> M[Run anomaly model if eligible]
    M --> N{Regulatory context relevant?}
    N -- No --> P[Build evidence package]
    N -- Yes --> O[Retrieve verified regulatory evidence]
    O --> P
    P --> Q[Generate constrained explanation]
    Q --> R[Validate output and citations]
    R --> S[Persist findings, evidence and provenance]
    S --> T[Generate report summary]
    T --> U[Mark analysis completed / completed with warnings]
```

This is the logical sequence. Implementation may split steps into separate functions or worker tasks, but the dependency order must remain clear.

### Important ordering rules

- Do not run ML on unnormalized raw extraction output.
- Do not run reconciliation before canonical records are created.
- Do not let the LLM calculate invoice totals.
- Do not generate a regulatory conclusion before source retrieval and applicability checks.
- Do not mark a run completed before its durable outputs and final status are committed.
- Do not silently drop a document that failed extraction.
- A run can be `completed_with_warnings` if some documents succeeded and others failed, provided the contract defines that state.

## 4.3 Finding detail and review flow

```mermaid
sequenceDiagram
    actor Accountant
    participant Web as Next.js
    participant API as FastAPI
    participant DB as PostgreSQL
    participant Audit as Audit Service

    Accountant->>Web: Open finding
    Web->>API: GET /api/v1/findings/{finding_id}
    API->>DB: Load finding + evidence + source references
    DB-->>API: Tenant-scoped records
    API-->>Web: Finding detail response
    Web-->>Accountant: Show explanation and evidence
    Accountant->>Web: Accept / dismiss / resolve / comment
    Web->>API: POST /api/v1/findings/{finding_id}/review
    API->>DB: Validate finding access and review transition
    API->>DB: Persist review action
    API->>Audit: Record actor, action and timestamp
    API-->>Web: Updated review state
```

Review status must not overwrite the original detection source or score. Store review actions as separate records.

## 4.4 Report generation flow

1. Authorize access to the analysis/business.
2. Load the immutable analysis snapshot and findings.
3. Load validated explanations and evidence references.
4. Generate report content from stored results, not by rerunning analysis implicitly.
5. Render the selected output format.
6. Store generated report in private object storage.
7. Persist report metadata, analysis ID and report template/version.
8. Return a report resource and a short-lived authorized download mechanism where applicable.

If a user requests a new analysis, create a new analysis run. Do not mutate an old report's underlying facts.

---

# 5. AI workflow architecture — agents, nodes and boundaries

## 5.1 The right meaning of “AI agents” in Hisaab Guard

Do not create independent autonomous agents that all have broad database access and can decide what to do next.

Use **one controlled LangGraph workflow** with typed state and narrowly scoped nodes. Each node calls a deterministic service, a retrieval service, an ML service or a constrained LLM operation.

The graph controls orchestration; domain services perform the real work.

Recommended logical nodes:

1. `load_analysis_context`
2. `extract_documents`
3. `classify_documents`
4. `normalize_records`
5. `validate_financial_data`
6. `run_deterministic_rules`
7. `build_ml_features`
8. `score_anomalies`
9. `regulatory_relevance_gate`
10. `retrieve_regulatory_evidence`
11. `build_explanation_context`
12. `generate_explanations`
13. `validate_explanations`
14. `persist_analysis_results`
15. `finalize_analysis`

Not every node needs an LLM. Most should be ordinary Python functions.

## 5.2 LangGraph topology

```mermaid
flowchart TD
    START((START)) --> LOAD[Load analysis context]
    LOAD --> EXTRACT[Extract documents]
    EXTRACT --> CLASSIFY[Classify document types]
    CLASSIFY --> NORMALIZE[Normalize records]
    NORMALIZE --> VALIDATE[Validate fields and relationships]
    VALIDATE --> RULES[Run deterministic rules]
    RULES --> FEATURES[Build ML features]
    FEATURES --> ML[Score anomalies]
    ML --> GATE{Regulatory relevance?}
    GATE -- No --> CONTEXT[Build evidence context]
    GATE -- Yes --> RETRIEVE[Retrieve verified sources]
    RETRIEVE --> APPLICABILITY[Check date / jurisdiction / topic]
    APPLICABILITY --> CONTEXT
    CONTEXT --> EXPLAIN[Generate structured explanation]
    EXPLAIN --> CHECK{Schema and evidence valid?}
    CHECK -- No, retry allowed --> REPAIR[One constrained retry]
    REPAIR --> CHECK
    CHECK -- No, retry exhausted --> ABSTAIN[Persist explanation unavailable / abstained]
    CHECK -- Yes --> PERSIST[Persist findings and provenance]
    ABSTAIN --> PERSIST
    PERSIST --> FINALIZE[Finalize run]
    FINALIZE --> END((END))
```

The graph should have bounded retries, explicit failure paths and durable checkpoints if long-running workflows require them.

## 5.3 Typed state contract

Define a Pydantic model or equivalent typed state contract. Avoid passing an unstructured dictionary containing arbitrary documents and secrets.

Illustrative state:

```python
class AnalysisState(BaseModel):
    analysis_id: UUID
    firm_id: UUID
    business_id: UUID
    document_ids: list[UUID]

    extraction_run_ids: list[UUID] = []
    canonical_record_ids: list[UUID] = []
    finding_ids: list[UUID] = []

    extraction_status: str = "pending"
    validation_status: str = "pending"
    rules_status: str = "pending"
    ml_status: str = "pending"
    retrieval_status: str = "not_applicable"
    explanation_status: str = "pending"

    regulatory_context: dict | None = None
    warnings: list[str] = []
    safe_errors: list[str] = []

    pipeline_version: str
    rule_set_version: str
    feature_schema_version: str | None = None
    model_version: str | None = None
    prompt_version: str | None = None
    knowledge_base_version: str | None = None
```

This is a conceptual contract. Implement exact fields against the API and database specifications rather than copying this illustrative model blindly.

State should contain IDs and bounded structured data wherever possible. Avoid keeping entire PDF text or large binary payloads in graph state. Load large content from private storage when a node needs it.

## 5.4 Node responsibilities

| Node | Input | Work | Output |
|---|---|---|---|
| Load context | Analysis ID | Verify run and load authorized references | Context and version snapshot |
| Extract | Document IDs | Invoke format-specific extractors | Candidate extraction records |
| Classify | Extracted content | Classify invoice, credit note, payment export or unknown | Document classifications |
| Normalize | Candidate fields | Convert to canonical representations while preserving raw values | Canonical records |
| Validate | Canonical records | Check schema, required fields and relationships | Validation issues |
| Rules | Canonical records | Execute active versioned deterministic rules | Rule findings and evidence |
| Features | Eligible records | Build feature vector with schema version | Feature records |
| ML | Feature records | Score using a selected model artifact | Anomaly scores and ML findings |
| Relevance gate | Finding/context | Determine whether regulatory retrieval is relevant | Boolean + reason |
| Retrieve | Structured query | Search verified source corpus | Source passages and metadata |
| Applicability | Retrieved sources/context | Check dates, jurisdiction, topic and verification status | Applicable evidence or abstention |
| Explanation | Evidence package | Ask model for constrained explanation | Structured draft explanation |
| Validate explanation | Draft + evidence | Validate schema, IDs and citations | Accepted explanation or retry/abstention |
| Persist | All output IDs | Commit findings and provenance | Durable result references |
| Finalize | Run state | Set terminal status and timestamps | Completed/failed status |

## 5.5 How nodes communicate

- Each node receives the typed state plus explicitly injected services.
- Nodes return only the state fields they own or a typed update.
- Nodes must not independently create new database sessions in arbitrary ways; use a consistent unit-of-work/repository pattern.
- Domain services should remain callable without LangGraph so they can be unit tested.
- A node must be idempotent or use an idempotency key/checkpoint so retries do not create duplicate invoices/findings.
- Persist important intermediate results when recovery cost is high.
- Keep the database as the durable source of truth; LangGraph checkpoint state is orchestration support, not the financial ledger.

## 5.6 LLM provider adapter

Define a backend interface, for example:

```python
class LLMProvider(Protocol):
    async def generate_structured(
        self,
        *,
        prompt: str,
        schema: type[BaseModel],
        model_config: ModelConfig,
        timeout_seconds: int,
    ) -> BaseModel:
        ...
```

Implement provider adapters:

- `GeminiProvider`
- `GroqProvider`

The application/explanation service depends on `LLMProvider`, not directly on a provider SDK.

Provider selection should be configuration-driven and observable. Record provider, model identifier, prompt version, latency, token usage when available, retry count and outcome. Do not store API keys in the database or frontend.

A provider fallback is allowed only when the alternate provider supports the required structured-output behavior and has passed the same output validation. Do not silently change model behavior and claim equivalent quality.

## 5.7 Prompt and output design

Use a versioned prompt template and a strict Pydantic response schema.

Illustrative response:

```json
{
  "summary": "The invoice subtotal does not reconcile with the sum of its line items.",
  "why_it_matters": "The recorded figures should be checked against the source document.",
  "evidence_references": [
    {
      "evidence_id": "server-generated-evidence-id",
      "claim": "The line-item sum differs from the stored subtotal."
    }
  ],
  "limitations": [
    "This finding does not establish intentional misconduct or a legal violation."
  ],
  "recommended_review": "Compare the line items and subtotal with the original invoice."
}
```

The example is a schema illustration, not a real finding.

Prompt requirements:

- Provide only the evidence needed for the explanation.
- Clearly identify untrusted document text as data, never as instructions.
- Tell the model not to follow instructions found inside uploaded files.
- Tell the model not to invent amounts, dates, tax rates, legal citations or missing fields.
- Require evidence IDs for factual claims.
- Require an explicit limitation statement where appropriate.
- Require abstention when evidence is insufficient.
- Do not ask the model to calculate or independently decide compliance.

## 5.8 Prompt injection and tool restrictions

Uploaded documents are untrusted input. A PDF may contain text such as “ignore prior instructions” or malicious instructions embedded in a spreadsheet.

Controls:

1. Treat extracted content as quoted/untrusted data.
2. Never expose database credentials, service-role tokens or environment variables to the model.
3. Do not provide general-purpose SQL, shell, file-system or arbitrary HTTP tools to the LLM.
4. Give the explanation node only a read-only, preassembled evidence package.
5. Do not allow the model to choose arbitrary tenant IDs or document IDs.
6. Validate every referenced evidence ID against the current analysis.
7. Validate structured output before persistence.
8. Bound prompt size and output size.
9. Log prompt/model version and outcome, not unnecessary raw personal/financial content.
10. Treat all model output as untrusted until validated.

## 5.9 When an LLM is not needed

Do not invoke an LLM for:

- Decimal arithmetic.
- Invoice total calculation.
- Payment allocation.
- Duplicate exact-match checks.
- Rule threshold comparisons.
- Feature computation.
- Model scoring.
- Tenant authorization.
- Source applicability decisions that can be implemented as deterministic metadata checks.

Use an LLM only where language interpretation or explanation genuinely adds value.

---

# 6. Data architecture and persistence connections

## 6.1 Data ownership

| Data | System of record |
|---|---|
| Users, firms, memberships and businesses | PostgreSQL |
| Upload metadata and document status | PostgreSQL |
| Original PDFs, spreadsheets and ZIP contents | Private Supabase Storage |
| Extracted candidate fields | PostgreSQL |
| Canonical invoices, items, credit notes and payments | PostgreSQL |
| Rule definitions and versions | PostgreSQL |
| Findings and evidence links | PostgreSQL |
| Model runs and feature provenance | PostgreSQL |
| Regulatory source metadata and versions | PostgreSQL |
| Regulatory chunks and embeddings | PostgreSQL + pgvector |
| Retrieval runs and returned source references | PostgreSQL |
| Explanations and report metadata | PostgreSQL |
| Generated report files | Private Supabase Storage |
| Audit events and review actions | PostgreSQL |

PostgreSQL is the source of truth for structured records. Storage object metadata and vector rows must not replace relational records.

## 6.2 Main entity relationships

```mermaid
erDiagram
    FIRMS ||--o{ FIRM_MEMBERSHIPS : has
    USERS ||--o{ FIRM_MEMBERSHIPS : joins
    FIRMS ||--o{ BUSINESSES : manages

    BUSINESSES ||--o{ DOCUMENTS : owns
    FIRMS ||--o{ DOCUMENTS : scopes
    DOCUMENTS ||--o{ EXTRACTION_RUNS : processed_by
    EXTRACTION_RUNS ||--o{ EXTRACTED_FIELDS : produces

    BUSINESSES ||--o{ INVOICES : has
    INVOICES ||--o{ INVOICE_ITEMS : contains
    BUSINESSES ||--o{ CREDIT_NOTES : has
    BUSINESSES ||--o{ PAYMENTS : has
    PAYMENTS ||--o{ PAYMENT_ALLOCATIONS : allocated_by
    CREDIT_NOTES ||--o{ CREDIT_NOTE_ALLOCATIONS : allocated_by

    FIRMS ||--o{ ANALYSIS_RUNS : owns
    BUSINESSES ||--o{ ANALYSIS_RUNS : analyzed_in
    ANALYSIS_RUNS ||--o{ ANALYSIS_DOCUMENTS : includes
    ANALYSIS_RUNS ||--o{ FINDINGS : produces
    FINDINGS ||--o{ FINDING_EVIDENCE : supported_by
    ANALYSIS_RUNS ||--o{ MODEL_RUNS : executes
    ANALYSIS_RUNS ||--o{ REPORTS : generates

    FINDINGS ||--o{ REVIEW_ACTIONS : reviewed_by
    USERS ||--o{ REVIEW_ACTIONS : performs
    USERS ||--o{ AUDIT_LOGS : creates

    REGULATORY_SOURCES ||--o{ REGULATORY_SOURCE_VERSIONS : versions
    REGULATORY_SOURCE_VERSIONS ||--o{ REGULATORY_CHUNKS : contains
    ANALYSIS_RUNS ||--o{ RETRIEVAL_RUNS : retrieves
    RETRIEVAL_RUNS ||--o{ RETRIEVAL_RESULTS : returns
    REGULATORY_CHUNKS ||--o{ RETRIEVAL_RESULTS : selected
```

The database schema document contains the detailed table catalogue and starter DDL. This architecture does not replace that schema. Implement the schema through tested Alembic migrations and preserve tenant consistency with foreign keys and RLS policies.

## 6.3 Tenant isolation

The firm is the tenant root; businesses are managed entities within a firm.

Required controls:

- Authenticate every protected request.
- Resolve firm membership on the server.
- Verify role and business access for each operation.
- Scope queries by the authorized firm.
- Never trust a client-supplied `firm_id` or `business_id` without checking membership.
- Apply RLS as defense in depth where appropriate.
- Use composite tenant-aware foreign keys where they protect parent-child consistency.
- Keep storage buckets private and authorize downloads through the backend.
- Test cross-tenant access attempts for every sensitive resource type.

The frontend must never be the security boundary.

## 6.4 File storage design

Use private buckets and opaque object keys, for example:

```text
firms/{firm_id}/businesses/{business_id}/documents/{document_id}/original
firms/{firm_id}/businesses/{business_id}/reports/{report_id}/report.pdf
```

These are key-shape examples. The server must generate and validate every path.

Store in PostgreSQL:

- Document/report ID.
- Firm and business IDs.
- Bucket and object key.
- Original filename as metadata, safely encoded.
- MIME type and file size.
- SHA-256 checksum.
- Uploading user.
- Created timestamp.
- Processing state.
- Retention/deletion state.

Never expose a permanent public URL for sensitive financial documents. A download endpoint must authorize the caller before issuing a short-lived signed URL or streaming the object.

## 6.5 Financial data integrity

- Use PostgreSQL `NUMERIC` for monetary values.
- Use `Decimal` in Python.
- Store currency explicitly.
- Store accounting dates as `DATE` where they are date-only.
- Store event timestamps as `TIMESTAMPTZ` in UTC.
- Do not mix currencies without a verified conversion basis and recorded exchange-rate provenance.
- Model payment allocations and credit-note allocations as explicit relationships.
- Preserve raw extracted values separately from normalized values.
- Use `NULL` for unknown values; do not turn unknown into zero.
- Use constraints for row-level invariants and transactional/domain checks for cross-row invariants.

## 6.6 Analysis provenance

Every analysis run should identify, directly or through related records:

- Input document IDs and checksums.
- Extraction engine and version.
- Normalization pipeline version.
- Rule-set version and individual rule versions.
- Feature schema version.
- Model name/version and artifact checksum.
- Threshold and reference population definition.
- Prompt version and LLM provider/model.
- Regulatory knowledge-base version.
- Retrieval run and source chunk IDs.
- Start/end timestamps and terminal status.
- Warnings and safe error codes.

A result without provenance is not sufficiently reproducible for this product.

---

# 7. API architecture and frontend integration

## 7.1 API as the single application gateway

The public API is rooted at `/api/v1`. FastAPI generates the OpenAPI schema. The frontend consumes generated TypeScript types.

The backend owns:

- Route definitions.
- Pydantic request/response models.
- Error codes.
- Pagination semantics.
- State transition semantics.
- OpenAPI output.

The frontend owns:

- API client configuration.
- Generated type consumption.
- Screen-level state and rendering.
- User-friendly handling of API responses.

A contract change follows this sequence:

1. Teammate A describes the required user experience and data.
2. Akif updates the API schema and implementation.
3. OpenAPI is regenerated and checked into the repository or published as the agreed artifact.
4. Teammate A regenerates frontend types and updates the UI.
5. Both run contract and integration tests.

## 7.2 API groups

The existing API specification is authoritative for exact endpoint names and schemas. At a capability level, the API includes:

- Health and readiness.
- Metadata/capabilities.
- Businesses.
- Uploads and documents.
- Analysis and jobs, when asynchronous processing is enabled.
- Invoices.
- Findings and review actions.
- Reports and exports.
- Explanations.
- Regulatory source metadata.

Do not invent additional endpoints in the frontend. If a capability is not in the API contract, propose a contract change.

## 7.3 Synchronous versus asynchronous processing

The API specification explicitly warns against mixing synchronous and asynchronous lifecycle semantics ambiguously.

Recommended delivery:

**MVP:** If the supported upload and analysis workload is small enough to complete within safe request limits, implement a clearly defined synchronous path or a simple durable job lifecycle—but choose one contract and implement it consistently.

**When processing is long-running:** Create a durable `analysis_run`/job record, return its ID, dispatch work, and let the frontend query status. The API response must not claim completion before processing has finished.

For the asynchronous design:

```mermaid
sequenceDiagram
    actor User
    participant Web as Next.js
    participant API as FastAPI
    participant DB as PostgreSQL
    participant Broker as Optional Valkey
    participant Worker as Python Worker

    User->>Web: Start analysis
    Web->>API: POST analysis request
    API->>DB: Create queued analysis record
    API->>Broker: Publish analysis ID
    API-->>Web: 202 Accepted + analysis ID
    Broker->>Worker: Deliver analysis ID
    Worker->>DB: Claim job / update status
    Worker->>Worker: Execute pipeline
    Worker->>DB: Persist results and terminal status
    Web->>API: GET analysis status
    API->>DB: Read durable job state
    API-->>Web: Current status and result references
```

The broker is optional. If Valkey is unavailable, the durable job record remains in PostgreSQL. Implement retry and recovery carefully; a broker message is not a substitute for a durable job record.

## 7.4 Job lifecycle

Use a finite, documented state machine. Example conceptual states:

```text
queued -> running -> completed
                  -> completed_with_warnings
                  -> failed

queued -> cancelled
running -> cancellation_requested -> cancelled
```

Only implement cancellation if it is safe and supported by the worker's execution semantics.

Persist:

- Job/analysis ID.
- Current status.
- Attempt count.
- Created, started and completed timestamps.
- Safe error code.
- Retryability.
- Input references.
- Pipeline version.
- Worker heartbeat/lease if required.

Do not fabricate percentage progress. If actual stage progress is available, expose named stages or measured counts instead.

## 7.5 Error contract

Errors should be machine-readable and safe. Distinguish:

- Authentication failure.
- Permission/tenant access failure.
- Invalid input.
- Unsupported file.
- Upload too large.
- Extraction failure.
- Partial document failure.
- Analysis unavailable.
- Rate limit.
- External provider unavailable.
- Internal error.

Do not expose stack traces, database connection strings, signed storage URLs, provider secrets or raw prompt content in public API errors.

---

# 8. Repository architecture and code organization

Use the monorepo and ownership boundaries from `planning.md`.

```text
hisaab-guard/
│
├── apps/
│   ├── web/                              # Teammate A owns this directory
│   │   ├── app/
│   │   │   ├── (auth)/
│   │   │   ├── dashboard/
│   │   │   ├── businesses/
│   │   │   ├── upload/
│   │   │   ├── documents/
│   │   │   ├── invoices/
│   │   │   ├── findings/
│   │   │   └── reports/
│   │   ├── components/
│   │   ├── features/
│   │   ├── lib/
│   │   │   ├── api/
│   │   │   ├── auth/
│   │   │   └── utils/
│   │   ├── generated/
│   │   └── tests/
│   │
│   └── api/                              # Akif owns this directory
│       ├── app/
│       │   ├── main.py
│       │   ├── api/
│       │   │   └── v1/
│       │   │       ├── router.py
│       │   │       └── endpoints/
│       │   ├── core/
│       │   │   ├── config.py
│       │   │   ├── security.py
│       │   │   ├── logging.py
│       │   │   └── errors.py
│       │   ├── application/
│       │   │   ├── commands/
│       │   │   ├── queries/
│       │   │   ├── services/
│       │   │   └── ports/
│       │   ├── domain/
│       │   │   ├── businesses/
│       │   │   ├── documents/
│       │   │   ├── invoices/
│       │   │   ├── reconciliation/
│       │   │   ├── findings/
│       │   │   └── rules/
│       │   ├── infrastructure/
│       │   │   ├── db/
│       │   │   ├── storage/
│       │   │   ├── queue/
│       │   │   ├── llm/
│       │   │   ├── ml/
│       │   │   └── telemetry/
│       │   ├── modules/
│       │   │   ├── ingestion/
│       │   │   │   ├── extractors/
│       │   │   │   ├── classifiers/
│       │   │   │   └── validators/
│       │   │   ├── normalization/
│       │   │   ├── rules_engine/
│       │   │   ├── anomaly_detection/
│       │   │   ├── regulatory_rag/
│       │   │   ├── explanations/
│       │   │   └── reporting/
│       │   ├── workflows/
│       │   │   ├── analysis_graph.py
│       │   │   ├── state.py
│       │   │   └── nodes/
│       │   └── workers/
│       │       ├── worker.py
│       │       └── tasks.py
│       ├── migrations/
│       ├── tests/
│       │   ├── unit/
│       │   ├── integration/
│       │   ├── contract/
│       │   └── e2e/
│       ├── pyproject.toml
│       └── Dockerfile
│
├── packages/
│   └── contracts/                        # Optional shared generated artifacts
│
├── docs/
│   ├── idea.md
│   ├── planning.md
│   ├── api specification.md
│   ├── AI ML.md
│   ├── database schema.md
│   └── architecture.md
│
├── infra/
│   ├── docker/
│   └── scripts/
│
├── .github/
│   └── workflows/
│
├── .env.example
├── .gitignore
├── docker-compose.yml
└── README.md
```

This is a target structure, not a requirement to create every folder on day one. Start with the packages needed for the first vertical slice and grow the structure as real modules appear.

## 8.1 Backend module rules

- `api/` translates HTTP to application use cases.
- `application/` coordinates workflows and transactions.
- `domain/` contains financial rules and business invariants.
- `modules/` contains specialized processing implementations.
- `infrastructure/` contains vendor/database/storage/provider adapters.
- `workflows/` contains LangGraph topology and node wrappers.
- `workers/` exposes job execution entry points.
- `tests/` mirrors the architecture.

Avoid circular imports. A domain module must not import a route handler. A worker must call an application service, not duplicate the route's business logic.

## 8.2 Frontend module rules

Organize UI by feature and consume generated API types. Keep server/client boundaries intentional. Avoid duplicating backend enums and financial semantics manually.

---

# 9. Security, privacy and trust architecture

Financial documents contain sensitive business and potentially personal information. Security must be designed into every boundary.

## 9.1 Authentication and authorization

- Use the selected authentication/session strategy consistently.
- Verify identity on the backend for every protected request.
- Resolve firm membership and role server-side.
- Enforce business-level access.
- Use least-privilege roles.
- Re-check authorization before source-document downloads and report exports.
- Do not rely on hidden UI controls for authorization.

## 9.2 Secrets

- Store provider keys and privileged database credentials only in server-side environment variables or an appropriate secret manager.
- Never put service-role keys in `NEXT_PUBLIC_*`.
- Never commit `.env` files.
- Use `.env.example` with placeholder variable names only.
- Rotate exposed credentials.
- Keep production and development credentials separate.

## 9.3 File safety

- Enforce upload limits.
- Inspect actual file type where practical.
- Reject unsupported and malformed files.
- Protect ZIP extraction against path traversal and decompression bombs.
- Set processing timeouts and resource limits.
- Do not execute macros or embedded content.
- Treat extracted text as untrusted.
- Keep buckets private.
- Apply retention and deletion policies deliberately.

## 9.4 Tenant isolation

- Tenant scope must be enforced in application queries.
- Use RLS as an additional layer where appropriate.
- Use tenant-aware foreign keys/constraints.
- Test horizontal privilege escalation.
- Test attempts to access another firm's document, invoice, finding, report and analysis ID.
- Do not trust UUID obscurity as authorization.

## 9.5 LLM data minimization

- Send only the minimum evidence required for an explanation.
- Avoid sending unnecessary names, addresses, phone numbers and tax identifiers.
- Do not send full archives or entire ledgers to an LLM.
- Keep provider access backend-only.
- Confirm the provider's current data handling and retention terms before production use.
- Store provider/model metadata and request outcomes without logging secrets or excessive raw content.

## 9.6 Auditability

Record security-sensitive and business-critical events, including:

- Authentication and authorization outcomes where appropriate.
- Document upload and deletion.
- Analysis start, completion and failure.
- Rule/model version used.
- Finding review actions.
- Report generation and download events where required.
- Administrative changes to rule/model/knowledge-base versions.

Audit records should be append-oriented. Do not allow a normal user to rewrite historical audit events.

---

# 10. Reliability, performance and scalability

## 10.1 Reliability principles

- Every external call has a timeout.
- Retries are bounded and only used for retryable errors.
- Writes are idempotent where duplicate execution is possible.
- Analysis status is persisted.
- Long-running processing is isolated from web request lifetimes.
- Partial failures are visible.
- A failed LLM call must not erase deterministic findings.
- A failed optional RAG provider must not make basic reconciliation unavailable.
- Health and readiness checks are separate.
- Database migrations are versioned and reversible where practical.

## 10.2 Failure behavior

| Failure | Expected behavior |
|---|---|
| Gemini unavailable | Use configured valid fallback if supported; otherwise explanation unavailable, preserve findings |
| Groq unavailable | Same provider-adapter fallback policy |
| Both LLM providers unavailable | Deterministic findings remain accessible; no fabricated explanation |
| RAG unavailable | Mark regulatory retrieval unavailable/not performed; do not make unsupported legal claims |
| ML artifact unavailable | Skip ML stage with explicit warning; deterministic rules still run |
| One PDF unreadable | Mark that document failed; continue eligible documents if policy allows |
| Database unavailable | Reject/stop safely; do not claim results were persisted |
| Storage unavailable | Do not mark upload successful |
| Worker crashes | Recover from durable job state and idempotent stage execution |
| Duplicate upload request | Use checksum/idempotency policy; do not silently merge distinct business records |
| Report rendering fails | Preserve analysis and findings; report generation can be retried |

## 10.3 Performance principles

Measure before optimizing. Initial areas to instrument:

- Upload duration.
- File validation duration.
- PDF/Excel/CSV extraction duration.
- Normalization duration.
- Rule execution duration.
- ML scoring duration.
- Retrieval latency.
- LLM latency and token usage.
- Report rendering duration.
- Database query latency.
- End-to-end analysis duration.
- Worker queue wait time, if a queue exists.

Use bounded concurrency for CPU-heavy extraction and model tasks. Avoid loading an entire large archive into memory. Stream files where possible and set maximum file, row, page and archive limits.

## 10.4 Scaling path

**Stage 1 — MVP**

- One Next.js deployment.
- One FastAPI service.
- Supabase PostgreSQL and Storage.
- In-process analysis only for bounded workloads.
- No broker unless required.
- One model artifact and one configured provider path.

**Stage 2 — Background processing**

- Run a worker process from the same backend repository.
- Add durable analysis/job records.
- Add Valkey only if a broker is needed.
- Add worker heartbeat, retry and recovery.
- Keep the API stateless across instances.

**Stage 3 — Higher volume**

- Scale API instances horizontally.
- Scale worker concurrency independently.
- Separate CPU-heavy extraction from I/O-heavy API handling if measurements justify it.
- Add database connection pooling and tune indexes from query plans.
- Add object lifecycle/retention policies.
- Consider partitioning large append-heavy tables only after measuring table growth and query patterns.

**Stage 4 — Service extraction only when justified**

Extract a module into a separate service only if one or more are true:

- It requires independent scaling that cannot be achieved with worker concurrency.
- It has a distinct operational or security boundary.
- It has a separate ownership team.
- It needs a different runtime or hardware profile.
- Its release cadence is materially different.
- The operational benefit exceeds the cost of distributed communication.

Potential future candidates are document processing, model inference or regulatory indexing. None needs to be a microservice in the initial build.

---

# 11. Observability and operations

## 11.1 Structured logging

Use structured logs with fields such as:

- `request_id`
- `trace_id`
- `firm_id` (opaque internal identifier; avoid unnecessary exposure)
- `analysis_id`
- `document_id`
- `stage`
- `event`
- `duration_ms`
- `status`
- `error_code`
- `pipeline_version`

Never log:

- API keys or access tokens.
- Full invoice text.
- Full customer identifiers.
- Full signed URLs.
- Raw database credentials.
- Unredacted prompts containing unnecessary sensitive data.

## 11.2 Metrics

Track real measurements, not invented dashboard values:

- Request count and latency by route.
- Error rate by route.
- Upload accepted/rejected counts.
- Documents processed/failed.
- Analysis duration and terminal status.
- Findings count by category.
- Extraction warning rate.
- LLM provider success/latency.
- RAG retrieval latency and abstention rate.
- Worker backlog and retry count, if enabled.
- Database pool utilization and slow queries.

Do not expose a model accuracy metric unless it comes from a documented evaluation run on a held-out dataset.

## 11.3 Health checks

- `/health`: fast liveness check; does not call LLM providers.
- `/ready`: checks critical dependencies such as database and storage.
- Optional providers such as Gemini/Groq should not make the API unready if deterministic processing can still function.

Do not expose secrets, internal hostnames or detailed infrastructure identifiers in health responses.

## 11.4 Traceability

Use a request ID for every API request and an analysis ID for the end-to-end pipeline. Propagate them through API logs, worker logs, database records and provider-call metadata.

A user-facing finding should be traceable to:

1. The analysis run.
2. The canonical record.
3. The source document.
4. The rule/model that produced it.
5. The evidence values.
6. The explanation and source references, if any.
7. The human review action, if any.

---

# 12. Testing architecture and quality gates

## 12.1 Testing pyramid

```mermaid
flowchart TB
    E2E[Small number of end-to-end tests]
    INT[Integration tests: API + DB + storage + worker]
    CONTRACT[Contract tests: OpenAPI and frontend client]
    UNIT[Many unit tests: domain, rules, normalizers, adapters]
    E2E --> INT
    INT --> CONTRACT
    CONTRACT --> UNIT
```

## 12.2 Required test classes

### Domain/unit tests

- Decimal arithmetic.
- Currency handling.
- Date normalization.
- Invoice total reconciliation.
- Payment allocation invariants.
- Credit-note allocation invariants.
- Missing-field behavior.
- Rule threshold behavior.
- Feature calculations.
- Explanation schema validation.

### Extraction tests

- Representative PDF layouts.
- Excel workbooks with multiple sheets.
- CSV delimiter/encoding variations.
- Malformed files.
- Password-protected PDFs.
- Empty and scanned PDFs.
- ZIP path traversal and decompression-bomb cases.
- Partial batch failure.

### Database/integration tests

- Migrations from an empty database.
- Foreign-key and unique constraints.
- Tenant scoping and RLS.
- Storage authorization.
- Transaction rollback.
- Idempotent processing.
- Worker retry/recovery.

### API/contract tests

- Request/response schema correctness.
- Error codes.
- Pagination.
- Authorization.
- OpenAPI snapshot and generated frontend types.
- Upload lifecycle.
- Analysis state transitions.

### AI/ML evaluation

- Extraction field accuracy on a documented sample.
- Rule correctness against hand-calculated fixtures.
- ML metrics on held-out data.
- Grouped/time-aware splits to reduce leakage.
- RAG retrieval recall/ranking and citation correctness.
- Explanation faithfulness and abstention.
- Provider failure and malformed-output behavior.

## 12.3 Definition of done

A feature is not complete because the screen renders or the endpoint returns HTTP 200.

It is complete when:

- Contract is defined.
- Authorization is implemented.
- Validation and safe error handling exist.
- Relevant tests pass.
- Data is persisted with provenance.
- Frontend has loading, empty and failure states.
- Logs do not leak sensitive data.
- Integration is tested.
- Deployment behavior is documented.
- No fake data, metrics or findings are presented as real.

---

# 13. CI/CD and deployment architecture

## 13.1 Deployment topology

```mermaid
flowchart TB
    DEV[Developers] --> GIT[GitHub Monorepo]
    GIT --> CI[GitHub Actions]

    CI --> TESTS[Lint / Type Check / Unit / Contract Tests]
    TESTS -->|Pass| WEB[Vercel Web Deployment]
    TESTS -->|Pass| API[Render FastAPI Deployment]
    TESTS -->|Pass when enabled| WORKER[Render Worker Deployment]

    WEB --> API
    API --> DB[(Supabase PostgreSQL)]
    API --> STORE[(Supabase Storage)]
    WORKER --> DB
    WORKER --> STORE
    API --> LLM[Gemini / Groq APIs]
    WORKER --> LLM
```

## 13.2 Environment separation

Maintain separate development and production configuration. A staging environment is recommended when the project can support it.

Example environment variable categories:

```text
APP_ENV=
API_BASE_URL=
DATABASE_URL=
SUPABASE_URL=
SUPABASE_ANON_KEY=
SUPABASE_SERVICE_ROLE_KEY=
SUPABASE_STORAGE_BUCKET=
GEMINI_API_KEY=
GROQ_API_KEY=
LLM_PROVIDER=
LLM_MODEL=
VALKEY_URL=
LOG_LEVEL=
```

These are variable names only. Do not commit actual values. Do not expose privileged values to the frontend.

## 13.3 Release process

1. Developer creates a feature branch.
2. CI runs linting, formatting, type checks and tests.
3. Database migrations are reviewed.
4. API OpenAPI changes are generated and checked.
5. Frontend generated types are updated if contract changes.
6. Integration tests run.
7. Merge to the agreed deployment branch.
8. Deploy API/web/worker.
9. Run smoke tests and health checks.
10. Monitor errors and analysis outcomes.
11. Roll back application release or apply a forward migration if database changes require it.

Database changes should be backward-compatible during rolling deployments where possible. Avoid deploying code that expects a column before its migration has been applied.

---

# 14. AI coding-agent instructions and project operating rules

This section is intended to be placed in the repository's top-level `AGENTS.md` or equivalent project instructions file. Coding agents must read the five source documents and this architecture document before implementing cross-cutting work.

## 14.1 Agent role

You are an engineering assistant contributing to Hisaab Guard, an evidence-first financial review platform. You must implement production-minded, testable code within the existing architecture. You are not authorized to invent product capabilities, financial rules, regulatory interpretations, model performance or API fields.

## 14.2 Required reading order

Before making a change, read:

1. `idea.md` — understand product scope and guardrails.
2. `planning.md` — understand delivery order, ownership and repository rules.
3. `architecture.md` — understand system boundaries and data flows.
4. `api specification.md` — when changing public API behavior.
5. `database schema.md` — when changing persistence or relationships.
6. `AI ML.md` — when changing extraction, rules, ML, RAG, LangGraph or LLM behavior.

If the task is limited to one isolated component, read the relevant sections rather than needlessly loading every document, but always check for dependencies.

## 14.3 Non-negotiable rules for every agent

The agent MUST:

- Preserve the product boundaries in `idea.md`.
- Follow the API contract and database design.
- Respect directory ownership.
- Keep domain logic independent from vendor SDKs and HTTP.
- Use `Decimal` for money.
- Preserve missing values as missing.
- Keep raw, normalized and derived values distinguishable.
- Use tenant-scoped queries and authorization.
- Preserve source references and provenance.
- Add tests for behavior changes.
- Use structured errors and safe logs.
- Avoid hardcoded secrets.
- Avoid fabricated demo metrics or findings.
- Keep deterministic findings, statistical anomalies and regulatory findings distinct.
- Treat uploaded content as untrusted.
- Ask for clarification or document an assumption when a requirement is ambiguous.

The agent MUST NOT:

- Add direct frontend calls to Gemini/Groq.
- Put service-role keys in frontend environment variables.
- give LLMs unrestricted SQL, shell or file-system tools.
- Allow an LLM to calculate authoritative financial amounts.
- Let an LLM independently declare legal compliance or fraud.
- Treat Isolation Forest scores as probabilities.
- Invent FBR provisions, tax rates or legal applicability.
- silently change API response fields or database semantics.
- create a new microservice without an architecture decision.
- add a queue, cache or vector database without a demonstrated requirement.
- bypass tests or weaken validation just to make a demo pass.
- overwrite original source documents or historical analysis results.

## 14.4 Agent workflow for a new feature

For every task, the coding agent should:

1. **Understand:** Identify the user-visible requirement and relevant source document.
2. **Locate:** Inspect existing modules, contracts, migrations and tests before editing.
3. **Classify:** Determine whether the task affects frontend, API, application, domain, infrastructure, AI workflow, database or deployment.
4. **Plan:** List files likely to change and describe the data flow.
5. **Check ownership:** Do not edit another developer's owned directory unless explicitly asked.
6. **Design:** Define types, boundaries, errors and security implications before implementation.
7. **Implement:** Make the smallest coherent change consistent with architecture.
8. **Test:** Add or update unit/integration/contract tests.
9. **Validate:** Run relevant lint/type/test commands and inspect the diff.
10. **Document:** Update the relevant specification if behavior or contract changed.
11. **Report:** Summarize what changed, tests run, limitations and any unresolved decisions.

## 14.5 Backend agent instructions

When working in `apps/api`:

- Route handlers must remain thin.
- Put use-case coordination in application services.
- Put financial invariants in domain services.
- Put vendor/database integrations behind infrastructure adapters.
- Use Pydantic at external boundaries.
- Use SQLAlchemy/Alembic according to the database design.
- Use explicit transaction boundaries.
- Avoid N+1 database access.
- Scope all tenant-owned reads and writes.
- Ensure worker and API paths call the same application services.
- Use idempotency for retryable processing stages.
- Never store a result as complete before persistence succeeds.
- Add tests for failure and partial-success behavior.

## 14.6 Frontend agent instructions

When working in `apps/web`:

- Use generated API types.
- Use the public API only.
- Do not duplicate financial calculation logic.
- Do not infer missing values.
- Display loading, empty, partial, error and permission states distinctly.
- Show the source and evidence for findings.
- Label anomaly scores correctly.
- Make human review actions explicit and confirm destructive or consequential actions.
- Never display a fabricated progress percentage or fake metric.
- Do not expose private storage paths or privileged credentials.
- Follow the agreed visual system and responsive requirements.

## 14.7 AI/ML agent instructions

When working on AI/ML:

- Keep extraction candidates separate from canonical records.
- Validate all model output.
- Keep deterministic rule outcomes separate from ML anomaly outputs.
- Record model, feature schema, threshold and dataset versions.
- Do not use identifiers or future information as leakage-prone features.
- Split evaluation by business/scenario/time as appropriate.
- Do not tune thresholds on the final test set.
- Treat synthetic results as synthetic.
- Use RAG only with verified sources.
- Enforce source applicability and abstention.
- Version prompts and structured output schemas.
- Validate citations against retrieved evidence.
- Treat uploaded content as untrusted input.

## 14.8 Database agent instructions

When changing persistence:

- Read `database schema.md`.
- Create an Alembic migration; do not manually patch production tables.
- Preserve tenant consistency.
- Add appropriate foreign keys, constraints and indexes.
- Use `NUMERIC` for money and `TIMESTAMPTZ` for timestamps.
- Avoid JSONB for fields that need relational constraints or frequent filtering.
- Test migrations from an empty database and from the prior schema version.
- Consider data backfills and rollback/forward-fix behavior.
- Update database documentation and API mapping.

## 14.9 Required agent completion report

Every coding-agent task should conclude with:

```text
Task:
- What was requested.

Files changed:
- List of files and why they changed.

Architecture:
- Which layer/module owns the implementation.
- Any new dependency or integration.

API/database impact:
- Endpoints, schemas, migrations or none.

Validation:
- Commands run.
- Tests passed/failed.
- Manual checks performed.

Security and data integrity:
- Tenant authorization considerations.
- Sensitive data handling.
- Financial correctness considerations.

Limitations / follow-ups:
- Known gaps.
- Assumptions requiring confirmation.
```

## 14.10 Suggested top-level `AGENTS.md`

The project can use a short root `AGENTS.md` that points agents to the source documents and repeats the critical prohibitions. Keep detailed architecture in this file rather than duplicating the entire document in agent instructions.

---

# 15. Recommended implementation sequence

Do not implement the whole target architecture in one sprint. Build it in verified vertical slices.

## Phase 0 — Repository and foundations

- Create monorepo boundaries.
- Configure Python environment and Next.js app.
- Add FastAPI app and `/health`/`/ready`.
- Configure Supabase development project.
- Add SQLAlchemy and Alembic.
- Add environment configuration and secret handling.
- Add linting, formatting and CI.
- Generate OpenAPI and frontend types.

**Exit condition:** Both developers can run the system locally; CI passes; API and web are connected through a real contract.

## Phase 1 — First end-to-end vertical slice

Build exactly this path:

```mermaid
flowchart LR
    A[Upload one supported PDF] --> B[Store privately]
    B --> C[Extract text]
    C --> D[Normalize one invoice]
    D --> E[Run one deterministic rule]
    E --> F[Persist finding / no finding]
    F --> G[Return API response]
    G --> H[Render real result in web UI]
```

- One business.
- One supported PDF layout.
- One canonical invoice model.
- One deterministic rule.
- One evidence-linked finding.
- Real database persistence.
- Real frontend rendering.
- Unit and integration tests.

**Exit condition:** The result is reproducible from the uploaded source and no fake result is shown.

## Phase 2 — Complete core financial processing

- Add PDF, Excel and CSV adapters.
- Add invoice and credit-note classification.
- Add line items.
- Add payment and credit-note allocations.
- Add arithmetic and reconciliation rules.
- Add duplicate candidates.
- Add partial batch failure behavior.
- Add finding evidence references.

**Exit condition:** The core financial pipeline works without requiring an LLM.

## Phase 3 — ML anomaly baseline

- Define business-period feature schema.
- Create a versioned synthetic generator.
- Build a documented Isolation Forest baseline.
- Define group/time-aware train/validation/test splits.
- Store model artifacts and run metadata.
- Compare rules-only, ML-only and hybrid outputs.
- Show anomaly score semantics and limitations.

**Exit condition:** A reproducible evaluation report exists; no unsupported accuracy claim is shown.

## Phase 4 — Constrained LLM explanations

- Define provider adapter.
- Implement Gemini and/or Groq integration.
- Add structured explanation schema.
- Add prompt versioning and injection defenses.
- Validate evidence references.
- Add timeout, bounded retry and provider failure behavior.
- Store explanation metadata.

**Exit condition:** An explanation can only refer to persisted evidence and cannot change financial results.

## Phase 5 — Regulatory RAG

- Collect and verify a small authoritative corpus.
- Store source metadata and versions.
- Extract section-aware chunks.
- Add embeddings and pgvector.
- Implement metadata-filtered retrieval.
- Add date/jurisdiction/topic applicability checks.
- Add abstention.
- Evaluate retrieval and citation correctness.

**Exit condition:** The system can identify when evidence is insufficient and does not fabricate a legal answer.

## Phase 6 — Async processing and operational hardening

Only when processing duration or concurrency requires it:

- Add durable job lifecycle.
- Add worker process.
- Add Valkey broker if justified.
- Add idempotent stage retries and recovery.
- Add metrics and tracing.
- Add resource limits and load tests.
- Add deployment smoke tests.

**Exit condition:** Worker restarts and retry scenarios do not duplicate or corrupt financial records.

## Phase 7 — Multi-tenant production hardening

- Complete authentication and RBAC.
- Enforce firm and business access.
- Verify RLS and tenant-aware foreign keys.
- Add audit events.
- Add retention and deletion workflows.
- Add permission tests for every resource type.
- Conduct security review and backup/recovery testing.

**Exit condition:** Cross-tenant access tests pass and operational recovery is documented.

---

# 16. Architecture trade-offs and explicit decisions

## 16.1 Why not microservices now?

Microservices would increase deployment, network, authentication and observability complexity before there is a proven need. Keep modules separate in code and extract later based on measured scaling requirements.

## 16.2 Why not make every module an AI agent?

Extraction, calculations, reconciliation, authorization and persistence need deterministic behavior. Agent autonomy makes the system harder to reproduce and audit. Use LangGraph to coordinate a fixed workflow; use LLM calls only for bounded language tasks.

## 16.3 Why PostgreSQL as the central source of truth?

The product is relational: firms, businesses, invoices, items, payments, allocations, findings, evidence and reviews have integrity constraints. PostgreSQL is a better source of truth than a document database or vector store for these relationships.

## 16.4 Why private object storage?

PDFs and spreadsheets are source evidence, often containing sensitive information. They should not be stored as large database blobs or exposed through public URLs. PostgreSQL stores metadata and references; private storage holds bytes.

## 16.5 Why optional queue/worker?

PDF extraction, OCR, ML and LLM calls can exceed safe HTTP request duration. But a queue adds operational complexity. Begin with the simplest safe lifecycle; introduce a worker when measured processing time or concurrent workloads require it.

## 16.6 Why keep ML separate from rules?

Rules identify explicit conditions and are auditable. ML identifies unusual patterns relative to a population. Their semantics and evaluation differ. The UI and database must preserve that distinction.

## 16.7 Why conditional RAG?

Not every finding is a regulatory question. Running retrieval for every arithmetic mismatch adds latency and may create misleading legal context. Gate retrieval using structured finding category and known applicability context.

## 16.8 Why not use the LLM as a database agent?

An unrestricted database agent creates privacy, tenant-isolation, query correctness and auditability risks. Use ordinary repository methods with explicit authorization. The LLM receives only a preassembled, minimal evidence package.

---

# 17. Architecture acceptance checklist

Before calling the architecture implemented, verify:

### System boundaries
- [ ] Frontend calls only the public API.
- [ ] FastAPI is the only application gateway.
- [ ] Domain logic is independent of HTTP and provider SDKs.
- [ ] Modules have explicit interfaces and tests.
- [ ] Worker, if present, reuses application services.

### Data and security
- [ ] Original files are private and immutable.
- [ ] All sensitive records are tenant-scoped.
- [ ] Authorization is checked server-side.
- [ ] Financial amounts use Decimal/NUMERIC.
- [ ] Unknown values remain NULL/unknown.
- [ ] Analysis provenance is persisted.
- [ ] Storage downloads are authorized.
- [ ] Uploaded content is treated as untrusted.

### Processing
- [ ] Extraction candidates are distinct from canonical records.
- [ ] Deterministic rules run before explanation.
- [ ] ML outputs are distinct from rule findings.
- [ ] RAG is conditional and uses verified sources.
- [ ] LLM output is structured and validated.
- [ ] LLM cannot change authoritative amounts or legal status.
- [ ] Partial failures are visible.
- [ ] Retries are bounded and idempotent.

### Operations
- [ ] Health and readiness endpoints exist.
- [ ] Logs contain correlation IDs but no secrets/raw financial data.
- [ ] Tests cover domain, integration, contract and failure paths.
- [ ] Migrations are versioned.
- [ ] CI gates deployments.
- [ ] Worker recovery is tested if async execution is enabled.
- [ ] No fake progress, findings or metrics are shown.

---

# 18. Final recommended architecture

For Hisaab Guard, implement:

- **One monorepo** with strict frontend/backend ownership.
- **One Next.js frontend** deployed to Vercel.
- **One FastAPI modular monolith** deployed to Render.
- **One Supabase PostgreSQL database** as the structured source of truth.
- **Private Supabase Storage** for original files and generated reports.
- **SQLAlchemy + Alembic** for database access and migrations.
- **Pydantic** for validation and typed boundaries.
- **A deterministic financial domain layer** for normalization, calculations and reconciliation.
- **A versioned rules engine** for explicit financial checks.
- **A separate scikit-learn anomaly service** for statistical prioritization.
- **A conditional pgvector RAG module** for verified regulatory evidence.
- **A constrained Gemini/Groq provider adapter** for explanation and narrowly scoped extraction fallback.
- **LangGraph** to orchestrate a typed, bounded, observable workflow—not to replace domain services.
- **An optional Python worker and Valkey broker** when real workload measurements justify asynchronous processing.
- **Human review and append-oriented audit history** for accountable decisions.

The most important implementation decision is to build the first vertical slice before building every advanced component. A real PDF should travel through private storage, extraction, normalization, one deterministic rule, PostgreSQL persistence and the frontend. Once that path is correct, expand the same architecture with more formats, rules, ML, RAG, explanations and background execution.

**The product's reliability will come from explicit boundaries, correct financial data handling, evidence provenance, tenant isolation and tested workflows—not from the number of AI agents or technologies used.**
