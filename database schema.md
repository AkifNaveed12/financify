# Hisaab Guard — Database Architecture & Schema Design

**Document:** `database schema.md`  
**Version:** 1.0  
**Status:** Proposed logical and physical database design  
**Database:** Supabase PostgreSQL  
**Object storage:** Private Supabase Storage  
**Vector search:** pgvector (P1, when RAG is implemented)  
**Backend owner:** Akif  
**Related documents:** `idea.md`, `planning.md`, `api specification.md`, `AI ML.md`

---

# 1. Executive Database Architecture

Hisaab Guard is an AI-assisted financial review platform for Pakistani SMEs and accounting/tax consultancy firms. Its database is not merely a place to store invoices. It must preserve the relationship between:

1. The firm and its users.
2. The businesses managed by that firm.
3. Original uploaded documents.
4. Extracted invoice, credit-note and payment records.
5. Normalized financial records.
6. Deterministic rules and reconciliation results.
7. ML model runs and anomaly scores.
8. Regulatory sources and retrieved passages.
9. LLM-generated explanations.
10. Reports and accountant review actions.

The core principle is:

> **Store facts and relationships relationally; store flexible evidence payloads as JSONB; store original files in private object storage; store embeddings in pgvector; preserve every analysis run and its provenance.**

## 1.1 Recommended technology

| Technology | Responsibility |
|---|---|
| Supabase PostgreSQL | Structured application and financial data |
| Supabase Storage | Original PDFs, spreadsheets, archives and generated report files |
| pgvector | Embedding vectors for regulatory RAG |
| Supabase Auth | Authentication when enabled |
| FastAPI + SQLAlchemy / asyncpg | Backend database access |
| Alembic | Versioned database migrations |
| Pydantic | API and application schema validation |

Use PostgreSQL as the source of truth. Do not use Supabase Storage metadata or vector records as a replacement for relational data.

## 1.2 Database design principles

- Use UUID primary keys for application entities.
- Use foreign keys for relationships.
- Use `NUMERIC`, not floating point, for financial values.
- Store currency explicitly on monetary records.
- Store timestamps as `TIMESTAMPTZ` in UTC.
- Store date-only accounting dates as `DATE`.
- Use `JSONB` only for variable evidence, extraction payloads and provider metadata—not for every field.
- Use unique constraints for business invariants.
- Use indexes based on actual query patterns.
- Use migrations for every schema change.
- Scope tenant-owned records to a firm.
- Enforce authorization in the backend and with Row Level Security where appropriate.
- Keep original documents private.
- Preserve model, rule, prompt, extraction and knowledge-base versions.
- Never delete source evidence simply because a finding was dismissed.

---

# 2. Multi-Tenant Data Model

## 2.1 Why firms and businesses are separate

Hisaab Guard's users may be accounting firms that manage multiple client businesses.

For example:

- Firm Alpha is a customer of Hisaab Guard.
- Firm Alpha has three employees using the platform.
- Firm Alpha manages Business A, Business B and Business C.
- Documents and reports belong to one of those businesses.
- Users access businesses through their firm membership and assigned permissions.

Therefore, do not make `businesses` the tenant root. The **firm** is the tenant boundary; `businesses` are the firm's managed entities.

A direct SME customer can be represented by a firm/workspace that manages one business. This avoids designing a separate architecture for SMEs and accounting firms.

## 2.2 Tenant relationship diagram

```mermaid
erDiagram
    FIRMS ||--o{ FIRM_MEMBERSHIPS : has
    USERS ||--o{ FIRM_MEMBERSHIPS : joins
    FIRMS ||--o{ BUSINESSES : manages
    BUSINESSES ||--o{ DOCUMENTS : owns
    BUSINESSES ||--o{ INVOICES : has
    BUSINESSES ||--o{ CREDIT_NOTES : has
    BUSINESSES ||--o{ PAYMENTS : has
    FIRMS ||--o{ ANALYSIS_RUNS : initiates
    USERS ||--o{ ANALYSIS_RUNS : starts
    BUSINESSES ||--o{ ANALYSIS_RUNS : analyzed_in
```

## 2.3 Tenant isolation rules

Every tenant-owned record should carry `firm_id`, either directly or through a parent relationship. For the most sensitive/high-traffic tables, storing `firm_id` directly can simplify RLS and query filtering, but it introduces a consistency requirement: the backend must ensure the row's `firm_id` matches its parent records.

Recommended approach:

- `firms` is the tenant root.
- `firm_memberships` connects authenticated users to firms and roles.
- `businesses.firm_id` identifies the owning firm.
- Documents, invoices, findings, reports and analysis runs carry `firm_id` for straightforward filtering and RLS.
- Composite foreign keys can enforce that a child and parent belong to the same firm.
- Do not rely on frontend filtering for access control.
- Do not trust a client-provided `firm_id` or `business_id` without verifying membership.

For a three-hour demo, a single demo workspace can be used, as the product proposal allows. Do not confuse that shortcut with the production tenant design.

---

# 3. Core Entity Catalogue

## 3.1 MVP tables

The smallest credible relational implementation should include:

1. `firms`
2. `users` or Supabase Auth identity mapping
3. `firm_memberships`
4. `businesses`
5. `documents`
6. `analysis_runs`
7. `invoices`
8. `invoice_items`
9. `credit_notes`
10. `payments` (when payment data is supplied)
11. `rules`
12. `findings`
13. `reports`
14. `model_runs` (when ML metadata is persisted)

The original roadmap suggests an MVP minimum around businesses, documents, invoices, invoice items, credit notes, findings, reports and model runs. The firm and membership tables are added here to make the later multi-tenant model coherent. Payments are needed when the supplied records support payment reconciliation. <FileCite ref_id="turn4file0"/>

## 3.2 Extended / FYP tables

Add these when their respective modules are implemented:

- `extraction_runs`
- `extracted_fields`
- `invoice_payments` or `payment_allocations`
- `invoice_credit_note_allocations`
- `rule_versions`
- `finding_evidence`
- `finding_explanations`
- `regulatory_sources`
- `regulatory_source_versions`
- `regulatory_chunks`
- `retrieval_runs`
- `retrieval_results`
- `review_actions`
- `audit_logs`
- `analysis_documents` (if an analysis can include multiple uploads)
- `model_artifacts` (if model artifacts are managed in the DB registry)

Do not create every future table before it is needed. Introduce each table with the feature that needs it.

---

# 4. Entity Relationship Diagram — Full Logical Model

This diagram is the target logical model. Some tables are optional until the corresponding capability is implemented.

```mermaid
erDiagram
    FIRMS {
        uuid id PK
        text name
        text slug
        text status
        timestamptz created_at
        timestamptz updated_at
    }

    USERS {
        uuid id PK
        uuid auth_user_id UK
        text email
        text display_name
        timestamptz created_at
    }

    FIRM_MEMBERSHIPS {
        uuid id PK
        uuid firm_id FK
        uuid user_id FK
        text role
        text status
        timestamptz joined_at
    }

    BUSINESSES {
        uuid id PK
        uuid firm_id FK
        text legal_name
        text display_name
        text tax_identifier
        text industry
        text currency_code
        text status
        timestamptz created_at
    }

    DOCUMENTS {
        uuid id PK
        uuid firm_id FK
        uuid business_id FK
        uuid uploaded_by FK
        text storage_bucket
        text storage_path
        text original_filename
        text mime_type
        bigint file_size_bytes
        text sha256
        text document_type
        text processing_status
        timestamptz uploaded_at
    }

    ANALYSIS_RUNS {
        uuid id PK
        uuid firm_id FK
        uuid business_id FK
        uuid initiated_by FK
        text status
        text extraction_version
        text normalization_version
        text rule_set_version
        text feature_schema_version
        text knowledge_base_version
        timestamptz started_at
        timestamptz completed_at
    }

    ANALYSIS_DOCUMENTS {
        uuid analysis_run_id PK, FK
        uuid document_id PK, FK
    }

    EXTRACTION_RUNS {
        uuid id PK
        uuid firm_id FK
        uuid document_id FK
        uuid analysis_run_id FK
        text extractor_name
        text extractor_version
        text status
        jsonb metadata
        timestamptz created_at
    }

    INVOICES {
        uuid id PK
        uuid firm_id FK
        uuid business_id FK
        uuid document_id FK
        uuid analysis_run_id FK
        text invoice_number
        date issue_date
        date due_date
        text currency_code
        numeric subtotal
        numeric tax_total
        numeric discount_total
        numeric total
        text status
        timestamptz created_at
    }

    INVOICE_ITEMS {
        uuid id PK
        uuid firm_id FK
        uuid invoice_id FK
        integer line_number
        text description
        numeric quantity
        numeric unit_price
        numeric discount_amount
        numeric taxable_amount
        numeric tax_rate
        numeric tax_amount
        numeric line_total
    }

    CREDIT_NOTES {
        uuid id PK
        uuid firm_id FK
        uuid business_id FK
        uuid document_id FK
        uuid related_invoice_id FK
        text credit_note_number
        date issue_date
        text currency_code
        numeric subtotal
        numeric tax_total
        numeric total
        text status
    }

    PAYMENTS {
        uuid id PK
        uuid firm_id FK
        uuid business_id FK
        uuid document_id FK
        text external_reference
        date payment_date
        text currency_code
        numeric amount
        text payment_method
        text status
    }

    PAYMENT_ALLOCATIONS {
        uuid id PK
        uuid firm_id FK
        uuid payment_id FK
        uuid invoice_id FK
        numeric allocated_amount
        date allocation_date
    }

    CREDIT_NOTE_ALLOCATIONS {
        uuid id PK
        uuid firm_id FK
        uuid credit_note_id FK
        uuid invoice_id FK
        numeric allocated_amount
    }

    RULES {
        uuid id PK
        text rule_code UK
        text category
        text name
        boolean is_active
    }

    RULE_VERSIONS {
        uuid id PK
        uuid rule_id FK
        text version
        jsonb configuration
        text implementation_ref
        timestamptz effective_from
    }

    FINDINGS {
        uuid id PK
        uuid firm_id FK
        uuid business_id FK
        uuid analysis_run_id FK
        text source_type
        text category
        text severity
        text status
        text title
        text rule_code
        uuid model_run_id FK
        timestamptz created_at
    }

    FINDING_EVIDENCE {
        uuid id PK
        uuid finding_id FK
        uuid document_id FK
        text evidence_type
        jsonb evidence_payload
        integer page_number
        text sheet_name
        integer row_number
    }

    MODEL_RUNS {
        uuid id PK
        uuid firm_id FK
        uuid analysis_run_id FK
        text model_name
        text model_version
        text feature_schema_version
        text artifact_uri
        jsonb parameters
        jsonb metrics
        timestamptz created_at
    }

    REPORTS {
        uuid id PK
        uuid firm_id FK
        uuid business_id FK
        uuid analysis_run_id FK
        text status
        text title
        text storage_path
        timestamptz generated_at
    }

    REVIEW_ACTIONS {
        uuid id PK
        uuid firm_id FK
        uuid finding_id FK
        uuid reviewer_id FK
        text action
        text reason
        text note
        timestamptz created_at
    }

    REGULATORY_SOURCES {
        uuid id PK
        text authority
        text title
        text official_url
        text jurisdiction
        text source_type
    }

    REGULATORY_SOURCE_VERSIONS {
        uuid id PK
        uuid source_id FK
        text version_label
        date published_date
        date effective_from
        date effective_to
        text verification_status
        text checksum
    }

    REGULATORY_CHUNKS {
        uuid id PK
        uuid source_version_id FK
        text section_reference
        integer page_start
        integer page_end
        text content
        vector embedding
    }

    RETRIEVAL_RUNS {
        uuid id PK
        uuid analysis_run_id FK
        uuid finding_id FK
        text query_text
        text embedding_model
        timestamptz created_at
    }

    RETRIEVAL_RESULTS {
        uuid id PK
        uuid retrieval_run_id FK
        uuid regulatory_chunk_id FK
        numeric similarity_score
        integer rank
    }

    FIRMS ||--o{ FIRM_MEMBERSHIPS : contains
    USERS ||--o{ FIRM_MEMBERSHIPS : belongs_to
    FIRMS ||--o{ BUSINESSES : manages
    FIRMS ||--o{ DOCUMENTS : owns
    BUSINESSES ||--o{ DOCUMENTS : receives
    USERS ||--o{ DOCUMENTS : uploads
    FIRMS ||--o{ ANALYSIS_RUNS : owns
    BUSINESSES ||--o{ ANALYSIS_RUNS : analyzed
    USERS ||--o{ ANALYSIS_RUNS : initiates
    ANALYSIS_RUNS ||--o{ ANALYSIS_DOCUMENTS : includes
    DOCUMENTS ||--o{ ANALYSIS_DOCUMENTS : included_in
    DOCUMENTS ||--o{ EXTRACTION_RUNS : extracted
    ANALYSIS_RUNS ||--o{ EXTRACTION_RUNS : uses
    DOCUMENTS ||--o{ INVOICES : source
    ANALYSIS_RUNS ||--o{ INVOICES : creates
    INVOICES ||--o{ INVOICE_ITEMS : contains
    DOCUMENTS ||--o{ CREDIT_NOTES : source
    INVOICES ||--o{ CREDIT_NOTES : may_be_related_to
    DOCUMENTS ||--o{ PAYMENTS : source
    PAYMENTS ||--o{ PAYMENT_ALLOCATIONS : allocated
    INVOICES ||--o{ PAYMENT_ALLOCATIONS : receives
    CREDIT_NOTES ||--o{ CREDIT_NOTE_ALLOCATIONS : allocated
    INVOICES ||--o{ CREDIT_NOTE_ALLOCATIONS : adjusted_by
    RULES ||--o{ RULE_VERSIONS : versioned
    ANALYSIS_RUNS ||--o{ FINDINGS : produces
    MODEL_RUNS ||--o{ FINDINGS : supports
    FINDINGS ||--o{ FINDING_EVIDENCE : evidenced_by
    DOCUMENTS ||--o{ FINDING_EVIDENCE : referenced
    ANALYSIS_RUNS ||--o{ MODEL_RUNS : executes
    ANALYSIS_RUNS ||--o{ REPORTS : produces
    FINDINGS ||--o{ REVIEW_ACTIONS : reviewed
    USERS ||--o{ REVIEW_ACTIONS : performs
    REGULATORY_SOURCES ||--o{ REGULATORY_SOURCE_VERSIONS : versioned
    REGULATORY_SOURCE_VERSIONS ||--o{ REGULATORY_CHUNKS : split_into
    ANALYSIS_RUNS ||--o{ RETRIEVAL_RUNS : triggers
    FINDINGS ||--o{ RETRIEVAL_RUNS : contextualizes
    RETRIEVAL_RUNS ||--o{ RETRIEVAL_RESULTS : returns
    REGULATORY_CHUNKS ||--o{ RETRIEVAL_RESULTS : retrieved
```

**Diagram note:** `vector` is provided by pgvector. If RAG is not in the hackathon MVP, omit the regulatory tables and add them in the RAG migration later.

---

# 5. Detailed Table Design

## 5.1 `firms`

Represents the tenant/workspace. An accounting consultancy firm or a direct SME workspace can be represented here.

| Column | Type | Constraints | Purpose |
|---|---|---|---|
| `id` | UUID | PK | Firm identifier |
| `name` | TEXT | NOT NULL | Legal/display firm name |
| `slug` | TEXT | UNIQUE, NOT NULL | URL-safe workspace identifier |
| `status` | TEXT | NOT NULL | `active`, `suspended`, `closed` |
| `created_at` | TIMESTAMPTZ | NOT NULL | Creation time |
| `updated_at` | TIMESTAMPTZ | NOT NULL | Last update |

## 5.2 `users` and `firm_memberships`

If Supabase Auth is used, `users.auth_user_id` should reference `auth.users(id)`. Do not duplicate password or authentication secrets in the application schema.

`firm_memberships` is the many-to-many bridge between users and firms. A user may be a member of more than one firm.

Suggested roles:
- `owner`
- `admin`
- `accountant`
- `analyst`
- `viewer`

Membership status:
- `invited`
- `active`
- `suspended`
- `revoked`

Do not encode all permissions as frontend-only role checks. The backend must authorize every operation.

## 5.3 `businesses`

Represents a business managed by a firm.

| Column | Type | Constraints | Purpose |
|---|---|---|---|
| `id` | UUID | PK | Business ID |
| `firm_id` | UUID | FK → firms, NOT NULL | Tenant |
| `legal_name` | TEXT | NOT NULL | Registered/legal name |
| `display_name` | TEXT | NULL | UI name |
| `tax_identifier` | TEXT | NULL | Tax identifier; sensitive |
| `industry` | TEXT | NULL | Sector, if known |
| `currency_code` | CHAR(3) | NOT NULL, default `PKR` | Default reporting currency |
| `status` | TEXT | NOT NULL | Active/archived |
| `created_at` | TIMESTAMPTZ | NOT NULL | Creation time |
| `updated_at` | TIMESTAMPTZ | NOT NULL | Update time |

Use `tax_identifier` carefully. Encrypt or otherwise protect sensitive identifiers as appropriate, restrict access, and avoid logging it.

Do not use tax identifier as a global public lookup key. If uniqueness is needed, scope it to a firm and account for legitimate data-quality issues.

## 5.4 `documents`

This is the central source-document table. It stores metadata and a pointer to the file in Supabase Storage—not the file bytes themselves.

| Column | Type | Constraints | Purpose |
|---|---|---|---|
| `id` | UUID | PK | Document ID |
| `firm_id` | UUID | FK → firms, NOT NULL | Tenant |
| `business_id` | UUID | FK → businesses, NOT NULL | Business context |
| `uploaded_by` | UUID | FK → users, NULL | User who uploaded |
| `storage_bucket` | TEXT | NOT NULL | Private bucket name |
| `storage_path` | TEXT | UNIQUE, NOT NULL | Generated object path |
| `original_filename` | TEXT | NOT NULL | Original filename |
| `mime_type` | TEXT | NOT NULL | Verified MIME type |
| `file_extension` | TEXT | NULL | Normalized extension |
| `file_size_bytes` | BIGINT | NOT NULL | Size |
| `sha256` | CHAR(64) | NOT NULL | Content integrity/dedup hash |
| `document_type` | TEXT | NOT NULL | `invoice`, `credit_note`, `payment_record`, `spreadsheet`, `unknown` |
| `processing_status` | TEXT | NOT NULL | `uploaded`, `validated`, `processing`, `completed`, `failed`, `needs_review` |
| `page_count` | INTEGER | NULL | PDF page count |
| `metadata` | JSONB | NOT NULL, default `{}` | Non-core file metadata |
| `uploaded_at` | TIMESTAMPTZ | NOT NULL | Upload time |
| `created_at` | TIMESTAMPTZ | NOT NULL | Row creation |

**Important:** A single spreadsheet may contain many invoices. A single PDF may contain one invoice or multiple pages. Do not enforce one document = one invoice. `documents` and financial records should be separate entities.

For deduplication, consider a unique key such as `(firm_id, business_id, sha256)` if the product should prevent repeated identical uploads within a business. If users must be allowed to upload the same file again as a new event, store duplicate upload attempts separately or use a document-content table plus upload-event table. Choose this deliberately.

## 5.5 `analysis_runs` and `analysis_documents`

An analysis run represents one execution of the Hisaab Guard pipeline. It is not the same as a document.

An analysis may include multiple documents, and a document may be included in more than one analysis run. Therefore use a many-to-many junction table.

`analysis_runs` should store:
- Firm and business.
- Initiating user.
- Status.
- Pipeline version.
- Extraction version.
- Normalization version.
- Rule-set version.
- Feature schema version.
- Model run references.
- Knowledge-base version if RAG was used.
- Started/completed timestamps.
- Error/warning summary.

Suggested statuses:
- `queued`
- `running`
- `completed`
- `completed_with_warnings`
- `failed`
- `needs_review`

`analysis_documents`:
- `analysis_run_id`
- `document_id`
- Optional processing role or inclusion metadata.
- Composite primary key `(analysis_run_id, document_id)`.

This allows the system to answer: “Which exact documents were included in this report?”

## 5.6 `extraction_runs` and `extracted_fields`

An extraction run captures one attempt to parse a document. This is useful when extraction code or models improve and the same document is reprocessed.

`extraction_runs` fields:
- `id`
- `firm_id`
- `document_id`
- `analysis_run_id`
- `extractor_name`
- `extractor_version`
- `status`
- `started_at`
- `completed_at`
- `warnings` JSONB
- `metadata` JSONB

`extracted_fields` fields:
- `id`
- `extraction_run_id`
- `entity_type` (`invoice`, `invoice_item`, `credit_note`, `payment`)
- `entity_temp_key`
- `field_name`
- `raw_value`
- `normalized_value` JSONB or text
- `source_page`
- `source_sheet`
- `source_row`
- `source_text`
- `extraction_method`
- `confidence`
- `validation_status`

Why keep these separately? The normalized invoice row stores the accepted canonical value. `extracted_fields` stores the extraction provenance and candidate history. For a smaller MVP, field-level provenance can be stored in JSONB on a dedicated extraction result, but a normalized table is more queryable for a mature system.

## 5.7 `invoices`

One row per normalized invoice.

| Column | Type | Constraints | Purpose |
|---|---|---|---|
| `id` | UUID | PK | Internal invoice ID |
| `firm_id` | UUID | FK, NOT NULL | Tenant |
| `business_id` | UUID | FK, NOT NULL | Business being analyzed |
| `document_id` | UUID | FK, NOT NULL | Source document |
| `analysis_run_id` | UUID | FK, NULL | Run that created/updated it |
| `invoice_number` | TEXT | NULL | Source invoice number |
| `supplier_name` | TEXT | NULL | Supplier |
| `supplier_identifier` | TEXT | NULL | Supplier identifier |
| `customer_name` | TEXT | NULL | Customer |
| `customer_identifier` | TEXT | NULL | Customer identifier |
| `issue_date` | DATE | NULL | Invoice date |
| `due_date` | DATE | NULL | Due date |
| `currency_code` | CHAR(3) | NOT NULL | Currency |
| `subtotal` | NUMERIC(18,2) | NULL | Subtotal |
| `discount_total` | NUMERIC(18,2) | NULL | Discount |
| `taxable_total` | NUMERIC(18,2) | NULL | Taxable base |
| `tax_total` | NUMERIC(18,2) | NULL | Tax |
| `other_charges_total` | NUMERIC(18,2) | NULL | Other represented charges |
| `total` | NUMERIC(18,2) | NULL | Invoice total |
| `amount_paid_reported` | NUMERIC(18,2) | NULL | Amount reported by source |
| `outstanding_reported` | NUMERIC(18,2) | NULL | Outstanding reported by source |
| `status` | TEXT | NOT NULL | `draft`, `validated`, `needs_review`, `void`, etc. |
| `raw_extraction` | JSONB | NOT NULL, default `{}` | Optional source extraction payload |
| `created_at` | TIMESTAMPTZ | NOT NULL | Created |
| `updated_at` | TIMESTAMPTZ | NOT NULL | Updated |

### Important invoice design choices

- `invoice_number` is not globally unique. Different suppliers may reuse the same number.
- Avoid a strict unique constraint on `(business_id, invoice_number)` until the product's data semantics are confirmed.
- A better duplicate candidate key may include supplier identifier, invoice number, issue date and amount.
- Missing amounts remain `NULL`, not zero.
- Do not mix currencies in one total.
- Preserve the original source value where it matters for auditability.
- Use `NUMERIC(18,2)` as an initial PKR-oriented money precision; verify the required scale for supported currencies and source formats before finalizing.
- If multi-currency support becomes important, consider a currency-aware precision policy and explicit exchange-rate records. Do not silently convert.

## 5.8 `invoice_items`

One row per line item.

| Column | Type | Constraints | Purpose |
|---|---|---|---|
| `id` | UUID | PK | Line item ID |
| `firm_id` | UUID | NOT NULL | Tenant scope |
| `invoice_id` | UUID | FK → invoices, NOT NULL | Parent invoice |
| `line_number` | INTEGER | NOT NULL | Source line number |
| `description` | TEXT | NULL | Item description |
| `product_code` | TEXT | NULL | Product/service code |
| `quantity` | NUMERIC(18,4) | NULL | Quantity |
| `unit_of_measure` | TEXT | NULL | Unit |
| `unit_price` | NUMERIC(18,4) | NULL | Unit price |
| `discount_amount` | NUMERIC(18,2) | NULL | Discount |
| `taxable_amount` | NUMERIC(18,2) | NULL | Taxable base |
| `tax_rate` | NUMERIC(9,4) | NULL | Stated rate |
| `tax_amount` | NUMERIC(18,2) | NULL | Tax |
| `line_total` | NUMERIC(18,2) | NULL | Line total |
| `source_page` | INTEGER | NULL | PDF page |
| `source_row` | INTEGER | NULL | Spreadsheet row |
| `created_at` | TIMESTAMPTZ | NOT NULL | Created |

Constraint: `UNIQUE(invoice_id, line_number)`.

Do not assume every invoice has line-item detail. Some invoices may contain only summary totals.

## 5.9 `credit_notes`

Credit notes should be modeled separately from invoices because they have different accounting meaning and linkage behavior.

Suggested fields:
- `id`
- `firm_id`
- `business_id`
- `document_id`
- `credit_note_number`
- `related_invoice_id` (nullable; linkage may be unresolved)
- `issue_date`
- `currency_code`
- `subtotal`
- `tax_total`
- `total`
- `reason`
- `status`
- `created_at`
- `updated_at`

Do not store a credit note as a negative invoice by default. Preserve the original document semantics and define the sign convention in the calculation layer.

A credit note may reference an invoice that is not present in the uploaded batch. In that case, keep the reference text and mark linkage status as unresolved; do not invent a foreign key.

## 5.10 `payments` and `payment_allocations`

Payments should be separate financial events. A payment can be allocated across multiple invoices; an invoice can be paid by multiple payments. This is a many-to-many relationship.

`payments`:
- `id`
- `firm_id`
- `business_id`
- `document_id` (nullable if imported from a spreadsheet)
- `external_reference`
- `payment_date`
- `currency_code`
- `amount`
- `payment_method`
- `counterparty`
- `status`
- `created_at`

`payment_allocations`:
- `id`
- `firm_id`
- `payment_id`
- `invoice_id`
- `allocated_amount`
- `allocation_date`
- `allocation_method`
- `created_at`

Constraints:
- `allocated_amount > 0` if the domain uses positive allocations.
- Payment and invoice currency must match unless an explicit FX allocation model exists.
- Sum of allocations must not exceed payment amount without a documented overpayment/credit treatment.
- Allocation total is calculated from allocation rows; do not duplicate an independently editable `amount_paid` as the authoritative value.

Likewise use `credit_note_allocations` if credit notes can be allocated partially or across multiple invoice balances.

## 5.11 `rules` and `rule_versions`

Separate a stable rule identity from its version.

`rules`:
- `id`
- `rule_code` (unique, e.g. `INVOICE_TOTAL_001`)
- `category` (`data_quality`, `arithmetic`, `reconciliation`, `duplicate`)
- `name`
- `description`
- `is_active`
- `created_at`

`rule_versions`:
- `id`
- `rule_id`
- `version`
- `configuration` JSONB
- `implementation_ref`
- `effective_from`
- `effective_to`
- `created_at`

Unique constraint: `(rule_id, version)`.

The actual calculation should live in tested Python code. A JSON configuration can define thresholds/tolerances, but do not execute arbitrary code from the database.

## 5.12 `findings`

A finding is a durable, reviewable result produced by a rule, model or verified regulatory analysis.

Recommended columns:
- `id`
- `firm_id`
- `business_id`
- `analysis_run_id`
- `source_type` (`deterministic_rule`, `statistical_anomaly`, `regulatory_review`)
- `category`
- `severity`
- `status`
- `title`
- `summary`
- `rule_version_id` nullable
- `model_run_id` nullable
- `subject_type` (`document`, `invoice`, `invoice_item`, `payment`, `business_period`)
- `subject_id` UUID nullable
- `fingerprint` for deduplication within a run
- `created_at`
- `updated_at`

Finding status examples:
- `open`
- `needs_review`
- `accepted`
- `dismissed`
- `resolved`

Severity examples:
- `low`
- `medium`
- `high`
- `critical`

Severity is a review-priority label, not a legal conclusion.

Do not store all evidence only in one large JSON object. Use `finding_evidence` rows for queryable evidence and optionally keep a flexible `details` JSONB payload for rule/model-specific attributes.

## 5.13 `finding_evidence`

A finding may be supported by multiple documents, fields, calculation inputs or model features.

Columns:
- `id`
- `finding_id`
- `document_id`
- `evidence_type` (`source_field`, `calculation`, `feature`, `retrieved_regulation`, `payment_link`, etc.)
- `field_name`
- `source_page`
- `source_sheet`
- `source_row`
- `source_text`
- `evidence_payload` JSONB
- `created_at`

This table makes the finding explainable and allows the UI to navigate from a finding to the exact source document location.

## 5.14 `model_runs`

A model run records the model used for a particular analysis. It is not the same as a model artifact registry.

Recommended columns:
- `id`
- `firm_id`
- `analysis_run_id`
- `model_name`
- `model_version`
- `artifact_uri`
- `feature_schema_version`
- `training_dataset_version`
- `threshold`
- `score_type`
- `score_direction`
- `parameters` JSONB
- `metrics` JSONB
- `run_metadata` JSONB
- `created_at`

For Isolation Forest, `score_type` should indicate an anomaly score/rank, not probability. Store the threshold and score direction.

Individual record scores can be stored in a separate `model_predictions` table if there are many scored records or if the UI needs per-record score history. Do not overload `findings` with every normal prediction.

## 5.15 `reports`

A report is a generated view of a specific analysis run.

Columns:
- `id`
- `firm_id`
- `business_id`
- `analysis_run_id`
- `status`
- `title`
- `summary` JSONB or normalized summary columns
- `storage_bucket` nullable
- `storage_path` nullable
- `generated_at`
- `created_at`

A report should reference the analysis run rather than copying every invoice and finding into a new unrelated structure. The report summary can be materialized for display, but the source records remain canonical.

One analysis may produce one or more report versions. If the product only permits one current report per analysis, enforce a suitable unique constraint.

## 5.16 `review_actions`

Review actions are append-only events.

Columns:
- `id`
- `firm_id`
- `finding_id`
- `reviewer_id`
- `action` (`accept`, `dismiss`, `resolve`, `reopen`, `comment`)
- `reason`
- `note`
- `created_at`

Do not overwrite the entire review history on the finding row. The finding can have a current status for efficient queries, while `review_actions` preserves who did what and when.

A dismissed finding is not automatically a negative ML label. Expert-reviewed labels require a separate labeling protocol and clear definitions.

## 5.17 Regulatory RAG tables

These tables are P1/FYP, not required to complete the initial deterministic MVP.

### `regulatory_sources`

One logical source, such as an official act, rule, notification or guidance document.

Fields:
- `id`
- `authority`
- `title`
- `official_url`
- `jurisdiction`
- `source_type`
- `topic`
- `created_at`

### `regulatory_source_versions`

One captured version of a source.

Fields:
- `id`
- `source_id`
- `version_label`
- `published_date`
- `document_date`
- `effective_from`
- `effective_to`
- `verification_status`
- `checksum`
- `storage_path`
- `verified_by`
- `verified_at`

Never overwrite a prior source version when an amendment arrives. Add a new version and preserve historical applicability.

### `regulatory_chunks`

One section-aware chunk from a source version.

Fields:
- `id`
- `source_version_id`
- `chunk_index`
- `section_reference`
- `page_start`
- `page_end`
- `content`
- `content_hash`
- `embedding`
- `embedding_model`
- `embedding_dimension`
- `chunking_version`
- `metadata` JSONB

Each chunk must preserve its source version, section and page references.

### `retrieval_runs` and `retrieval_results`

Record what the system retrieved for a finding:
- Query text or a privacy-safe normalized query.
- Embedding model.
- Retrieval filters.
- Knowledge-base version.
- Candidate chunk IDs.
- Similarity score.
- Rank.
- Reranker score if used.
- Timestamp.

This is important because a generated explanation should be reproducible against the evidence that was actually retrieved at that time.

---

# 6. Financial Relationships and Reconciliation

## 6.1 Why payment allocations matter

A simplistic invoice schema might put `amount_paid` on the invoice and stop there. That is insufficient when one payment settles multiple invoices or an invoice is paid in installments.

Correct relational structure:

```mermaid
erDiagram
    INVOICES ||--o{ PAYMENT_ALLOCATIONS : receives
    PAYMENTS ||--o{ PAYMENT_ALLOCATIONS : allocated_through
    INVOICES ||--o{ CREDIT_NOTE_ALLOCATIONS : adjusted_by
    CREDIT_NOTES ||--o{ CREDIT_NOTE_ALLOCATIONS : allocated_through

    INVOICES {
        uuid id PK
        numeric total
        char currency_code
    }

    PAYMENTS {
        uuid id PK
        numeric amount
        date payment_date
        char currency_code
    }

    PAYMENT_ALLOCATIONS {
        uuid id PK
        uuid payment_id FK
        uuid invoice_id FK
        numeric allocated_amount
    }

    CREDIT_NOTES {
        uuid id PK
        numeric total
        char currency_code
    }

    CREDIT_NOTE_ALLOCATIONS {
        uuid id PK
        uuid credit_note_id FK
        uuid invoice_id FK
        numeric allocated_amount
    }
```

The derived outstanding balance can be computed as:

`invoice total - sum(payment allocations) - sum(credit-note allocations)`

This formula is only valid when:
- All amounts are in the same currency.
- Allocation signs and credit-note semantics are consistent.
- The relevant payment and credit-note records are available.
- The invoice total is valid and known.

Persist the source-reported outstanding amount separately if it exists. Compare it to the backend-derived amount in a deterministic rule.

## 6.2 Do not duplicate derived financial facts

Avoid maintaining multiple independently editable values for:
- Invoice amount paid.
- Sum of payment allocations.
- Outstanding balance.
- Sum of credit allocations.

The canonical transaction events and allocation rows should be the source of truth. Derived totals may be cached/materialized for performance, but they must be recomputable and traceable.

---

# 7. Analysis, Provenance and Evidence Lifecycle

## 7.1 Analysis run sequence

```mermaid
flowchart TD
    A[Upload documents] --> B[Create document records]
    B --> C[Create analysis run]
    C --> D[Link documents to run]
    D --> E[Extract candidates]
    E --> F[Normalize financial records]
    F --> G[Run deterministic rules]
    F --> H[Build ML features]
    H --> I[Score anomalies]
    G --> J[Create findings]
    I --> J
    J --> K{Regulatory context needed?}
    K -- Yes --> L[Retrieve verified source passages]
    K -- No --> M[Skip RAG]
    L --> N[Generate evidence-grounded explanations]
    M --> N
    N --> O[Validate explanations and citations]
    O --> P[Persist report]
    P --> Q[Accountant review]
```

## 7.2 Why `analysis_runs` is essential

Without an analysis-run entity, the system cannot reliably answer:
- Which uploaded files produced this report?
- Which rule version was executed?
- Which model version produced this anomaly score?
- Which feature schema was used?
- Which regulatory corpus version was retrieved?
- Did a later reprocessing change the result?
- Which report corresponds to which processing execution?

An analysis run is therefore a core provenance entity, not just a job status row.

## 7.3 Preserve historical results

If an invoice is reprocessed:
- Do not silently overwrite the old analysis result.
- Create a new analysis run.
- Preserve prior extraction and rule/model versions.
- Link the new run to the same source document(s).
- Compare outputs if the product needs a “changed since last analysis” feature.

The canonical invoice record can represent the latest accepted normalized state, while each analysis run preserves its own output snapshot/provenance. For strict historical reproducibility, store versioned normalized records or analysis snapshots rather than relying only on a mutable invoice row.

---

# 8. Mermaid Diagram — Database Deployment Architecture

```mermaid
flowchart LR
    UI[Next.js Frontend] --> API[FastAPI Backend]

    API --> AUTH[Supabase Auth]
    API --> DB[(Supabase PostgreSQL)]
    API --> STORAGE[(Private Supabase Storage)]

    DB --> CORE[Core relational tables]
    DB --> VECTOR[pgvector regulatory chunks]

    API --> PARSER[PDF / Excel / CSV extraction]
    API --> RULES[Deterministic rules engine]
    API --> ML[scikit-learn model service]
    API --> GRAPH[LangGraph workflow]

    GRAPH --> GEMINI[Gemini API]
    GRAPH --> GROQ[Groq API]
    GRAPH --> RAG[RAG retrieval service]

    RAG --> VECTOR
    RAG --> SOURCES[Verified regulatory sources]

    API --> REPORT[Report generation]
    REPORT --> STORAGE
```

The browser communicates with FastAPI. It must not connect directly to the database with a service-role key, call Gemini/Groq directly, or access internal ML/worker services.

---

# 9. PostgreSQL Physical Schema — Starter DDL

The following SQL is a **starter migration**, not a complete production migration. It demonstrates the core relational design and constraints. Review it against the exact API schemas and deployed Supabase version before running it.

It intentionally keeps the MVP core smaller. Add extended tables in separate migrations.

## 9.1 Extensions and common types

```sql
create extension if not exists pgcrypto;

-- Enable only when the RAG/vector migration is introduced:
-- create extension if not exists vector;

create schema if not exists app;

create or replace function app.set_updated_at()
returns trigger
language plpgsql
as $$
begin
  new.updated_at = now();
  return new;
end;
$$;
```

Use `TEXT` with check constraints or PostgreSQL enums for status fields. For a fast-changing MVP, `TEXT CHECK (...)` can be easier to evolve through migrations than enum types.

## 9.2 Tenant and business tables

```sql
create table app.firms (
    id uuid primary key default gen_random_uuid(),
    name text not null,
    slug text not null unique,
    status text not null default 'active'
        check (status in ('active', 'suspended', 'closed')),
    created_at timestamptz not null default now(),
    updated_at timestamptz not null default now()
);

create table app.users (
    id uuid primary key default gen_random_uuid(),
    auth_user_id uuid unique,
    email text not null,
    display_name text,
    created_at timestamptz not null default now()
);

create table app.firm_memberships (
    id uuid primary key default gen_random_uuid(),
    firm_id uuid not null references app.firms(id) on delete cascade,
    user_id uuid not null references app.users(id) on delete cascade,
    role text not null check (role in ('owner','admin','accountant','analyst','viewer')),
    status text not null default 'active'
        check (status in ('invited','active','suspended','revoked')),
    joined_at timestamptz,
    created_at timestamptz not null default now(),
    unique (firm_id, user_id)
);

create table app.businesses (
    id uuid primary key default gen_random_uuid(),
    firm_id uuid not null references app.firms(id),
    legal_name text not null,
    display_name text,
    tax_identifier text,
    industry text,
    currency_code char(3) not null default 'PKR',
    status text not null default 'active'
        check (status in ('active','archived')),
    created_at timestamptz not null default now(),
    updated_at timestamptz not null default now(),
    unique (firm_id, id)
);

create index idx_businesses_firm
    on app.businesses(firm_id);
```

If using Supabase Auth, create a controlled trigger or backend provisioning flow to map `auth.users` to `app.users`. Do not let arbitrary clients write privileged membership rows.

## 9.3 Documents and analysis runs

```sql
create table app.documents (
    id uuid primary key default gen_random_uuid(),
    firm_id uuid not null references app.firms(id),
    business_id uuid not null,
    uploaded_by uuid references app.users(id),
    storage_bucket text not null,
    storage_path text not null unique,
    original_filename text not null,
    mime_type text not null,
    file_extension text,
    file_size_bytes bigint not null check (file_size_bytes > 0),
    sha256 char(64) not null,
    document_type text not null default 'unknown'
        check (document_type in (
            'invoice','credit_note','payment_record',
            'spreadsheet','archive','unknown'
        )),
    processing_status text not null default 'uploaded'
        check (processing_status in (
            'uploaded','validated','processing','completed',
            'failed','needs_review'
        )),
    page_count integer check (page_count is null or page_count >= 0),
    metadata jsonb not null default '{}'::jsonb,
    uploaded_at timestamptz not null default now(),
    created_at timestamptz not null default now(),
    foreign key (firm_id, business_id)
        references app.businesses(firm_id, id)
);

create index idx_documents_business_uploaded
    on app.documents(firm_id, business_id, uploaded_at desc);

create index idx_documents_sha256
    on app.documents(firm_id, business_id, sha256);

create table app.analysis_runs (
    id uuid primary key default gen_random_uuid(),
    firm_id uuid not null references app.firms(id),
    business_id uuid not null,
    initiated_by uuid references app.users(id),
    status text not null default 'queued'
        check (status in (
            'queued','running','completed',
            'completed_with_warnings','failed','needs_review'
        )),
    pipeline_version text not null,
    extraction_version text,
    normalization_version text,
    rule_set_version text,
    feature_schema_version text,
    knowledge_base_version text,
    error_summary text,
    warnings jsonb not null default '[]'::jsonb,
    started_at timestamptz,
    completed_at timestamptz,
    created_at timestamptz not null default now(),
    foreign key (firm_id, business_id)
        references app.businesses(firm_id, id)
);

create index idx_analysis_runs_business_created
    on app.analysis_runs(firm_id, business_id, created_at desc);

create table app.analysis_documents (
    analysis_run_id uuid not null references app.analysis_runs(id) on delete cascade,
    document_id uuid not null references app.documents(id),
    created_at timestamptz not null default now(),
    primary key (analysis_run_id, document_id)
);
```

In production, enforce that the `analysis_runs` and `documents` rows linked by `analysis_documents` share the same firm and business. This can be done with composite unique keys and composite foreign keys, or with a carefully tested trigger. Do not assume independent foreign keys prove tenant consistency.

## 9.4 Invoices and invoice items

```sql
create table app.invoices (
    id uuid primary key default gen_random_uuid(),
    firm_id uuid not null references app.firms(id),
    business_id uuid not null,
    document_id uuid not null references app.documents(id),
    analysis_run_id uuid references app.analysis_runs(id),
    invoice_number text,
    supplier_name text,
    supplier_identifier text,
    customer_name text,
    customer_identifier text,
    issue_date date,
    due_date date,
    currency_code char(3) not null,
    subtotal numeric(18,2),
    discount_total numeric(18,2),
    taxable_total numeric(18,2),
    tax_total numeric(18,2),
    other_charges_total numeric(18,2),
    total numeric(18,2),
    amount_paid_reported numeric(18,2),
    outstanding_reported numeric(18,2),
    status text not null default 'needs_review'
        check (status in ('draft','validated','needs_review','void')),
    raw_extraction jsonb not null default '{}'::jsonb,
    created_at timestamptz not null default now(),
    updated_at timestamptz not null default now(),
    foreign key (firm_id, business_id)
        references app.businesses(firm_id, id),
    check (subtotal is null or subtotal >= 0),
    check (tax_total is null or tax_total >= 0),
    check (total is null or total >= 0)
);

create index idx_invoices_business_date
    on app.invoices(firm_id, business_id, issue_date desc);

create index idx_invoices_number
    on app.invoices(firm_id, business_id, invoice_number);

create index idx_invoices_document
    on app.invoices(document_id);

create table app.invoice_items (
    id uuid primary key default gen_random_uuid(),
    firm_id uuid not null references app.firms(id),
    invoice_id uuid not null references app.invoices(id) on delete cascade,
    line_number integer not null check (line_number > 0),
    description text,
    product_code text,
    quantity numeric(18,4),
    unit_of_measure text,
    unit_price numeric(18,4),
    discount_amount numeric(18,2),
    taxable_amount numeric(18,2),
    tax_rate numeric(9,4),
    tax_amount numeric(18,2),
    line_total numeric(18,2),
    source_page integer,
    source_row integer,
    created_at timestamptz not null default now(),
    unique (invoice_id, line_number)
);

create index idx_invoice_items_invoice
    on app.invoice_items(invoice_id);
```

Do not add a generic check that every nullable field is non-negative if legitimate credit/adjustment line semantics are not yet defined. Constraints must reflect the actual accounting data model, not assumptions.

## 9.5 Credit notes and payments

```sql
create table app.credit_notes (
    id uuid primary key default gen_random_uuid(),
    firm_id uuid not null references app.firms(id),
    business_id uuid not null,
    document_id uuid not null references app.documents(id),
    related_invoice_id uuid references app.invoices(id),
    credit_note_number text,
    issue_date date,
    currency_code char(3) not null,
    subtotal numeric(18,2),
    tax_total numeric(18,2),
    total numeric(18,2),
    reason text,
    linkage_status text not null default 'unresolved'
        check (linkage_status in ('linked','unresolved','not_applicable','needs_review')),
    status text not null default 'needs_review',
    created_at timestamptz not null default now(),
    updated_at timestamptz not null default now(),
    foreign key (firm_id, business_id)
        references app.businesses(firm_id, id)
);

create table app.payments (
    id uuid primary key default gen_random_uuid(),
    firm_id uuid not null references app.firms(id),
    business_id uuid not null,
    document_id uuid references app.documents(id),
    external_reference text,
    payment_date date,
    currency_code char(3) not null,
    amount numeric(18,2) not null check (amount > 0),
    payment_method text,
    counterparty text,
    status text not null default 'unmatched'
        check (status in ('unmatched','partially_allocated','allocated','needs_review')),
    created_at timestamptz not null default now(),
    foreign key (firm_id, business_id)
        references app.businesses(firm_id, id)
);

create table app.payment_allocations (
    id uuid primary key default gen_random_uuid(),
    firm_id uuid not null references app.firms(id),
    payment_id uuid not null references app.payments(id),
    invoice_id uuid not null references app.invoices(id),
    allocated_amount numeric(18,2) not null check (allocated_amount > 0),
    allocation_date date,
    allocation_method text not null default 'manual'
        check (allocation_method in ('manual','reference_match','system_suggested')),
    created_at timestamptz not null default now()
);

create index idx_payment_allocations_invoice
    on app.payment_allocations(invoice_id);

create index idx_payment_allocations_payment
    on app.payment_allocations(payment_id);
```

Add cross-row allocation checks in a transaction-safe service or database trigger. A normal `CHECK` constraint cannot validate a sum across multiple allocation rows.

## 9.6 Rules, model runs and findings

```sql
create table app.rules (
    id uuid primary key default gen_random_uuid(),
    rule_code text not null unique,
    category text not null,
    name text not null,
    description text,
    is_active boolean not null default true,
    created_at timestamptz not null default now()
);

create table app.rule_versions (
    id uuid primary key default gen_random_uuid(),
    rule_id uuid not null references app.rules(id),
    version text not null,
    configuration jsonb not null default '{}'::jsonb,
    implementation_ref text not null,
    effective_from timestamptz not null default now(),
    effective_to timestamptz,
    created_at timestamptz not null default now(),
    unique (rule_id, version)
);

create table app.model_runs (
    id uuid primary key default gen_random_uuid(),
    firm_id uuid not null references app.firms(id),
    analysis_run_id uuid not null references app.analysis_runs(id),
    model_name text not null,
    model_version text not null,
    artifact_uri text,
    feature_schema_version text not null,
    training_dataset_version text,
    threshold numeric,
    score_type text not null,
    score_direction text not null,
    parameters jsonb not null default '{}'::jsonb,
    metrics jsonb not null default '{}'::jsonb,
    run_metadata jsonb not null default '{}'::jsonb,
    created_at timestamptz not null default now(),
    check (score_direction in ('higher_is_more_anomalous','lower_is_more_anomalous'))
);

create table app.findings (
    id uuid primary key default gen_random_uuid(),
    firm_id uuid not null references app.firms(id),
    business_id uuid not null,
    analysis_run_id uuid not null references app.analysis_runs(id),
    source_type text not null
        check (source_type in ('deterministic_rule','statistical_anomaly','regulatory_review')),
    category text not null,
    severity text not null
        check (severity in ('low','medium','high','critical')),
    status text not null default 'needs_review'
        check (status in ('open','needs_review','accepted','dismissed','resolved')),
    title text not null,
    summary text,
    rule_version_id uuid references app.rule_versions(id),
    model_run_id uuid references app.model_runs(id),
    subject_type text,
    subject_id uuid,
    fingerprint text,
    details jsonb not null default '{}'::jsonb,
    created_at timestamptz not null default now(),
    updated_at timestamptz not null default now(),
    foreign key (firm_id, business_id)
        references app.businesses(firm_id, id)
);

create index idx_findings_analysis
    on app.findings(firm_id, analysis_run_id, created_at);

create index idx_findings_business_status
    on app.findings(firm_id, business_id, status, severity);

create index idx_findings_category
    on app.findings(firm_id, category, created_at desc);

create table app.finding_evidence (
    id uuid primary key default gen_random_uuid(),
    finding_id uuid not null references app.findings(id) on delete cascade,
    document_id uuid references app.documents(id),
    evidence_type text not null,
    field_name text,
    source_page integer,
    source_sheet text,
    source_row integer,
    source_text text,
    evidence_payload jsonb not null default '{}'::jsonb,
    created_at timestamptz not null default now()
);

create index idx_finding_evidence_finding
    on app.finding_evidence(finding_id);
```

`subject_id` is a polymorphic reference in this example and therefore cannot be protected by a conventional foreign key to several possible tables. For a stricter model, use nullable typed foreign keys such as `invoice_id`, `document_id`, `payment_id`, or create a unified `financial_records` supertype table. Choose one approach and enforce that exactly one subject reference is populated.

## 9.7 Reports and review actions

```sql
create table app.reports (
    id uuid primary key default gen_random_uuid(),
    firm_id uuid not null references app.firms(id),
    business_id uuid not null,
    analysis_run_id uuid not null references app.analysis_runs(id),
    status text not null default 'generated'
        check (status in ('generating','generated','failed')),
    title text not null,
    summary jsonb not null default '{}'::jsonb,
    storage_bucket text,
    storage_path text,
    generated_at timestamptz not null default now(),
    created_at timestamptz not null default now(),
    foreign key (firm_id, business_id)
        references app.businesses(firm_id, id)
);

create index idx_reports_business_generated
    on app.reports(firm_id, business_id, generated_at desc);

create table app.review_actions (
    id uuid primary key default gen_random_uuid(),
    firm_id uuid not null references app.firms(id),
    finding_id uuid not null references app.findings(id),
    reviewer_id uuid references app.users(id),
    action text not null
        check (action in ('accept','dismiss','resolve','reopen','comment')),
    reason text,
    note text,
    created_at timestamptz not null default now()
);

create index idx_review_actions_finding
    on app.review_actions(finding_id, created_at desc);
```

## 9.8 Regulatory source tables — later migration

Enable pgvector only when the RAG module is ready.

```sql
-- create extension if not exists vector;

create table app.regulatory_sources (
    id uuid primary key default gen_random_uuid(),
    authority text not null,
    title text not null,
    official_url text not null,
    jurisdiction text not null,
    source_type text not null,
    topic text,
    created_at timestamptz not null default now()
);

create table app.regulatory_source_versions (
    id uuid primary key default gen_random_uuid(),
    source_id uuid not null references app.regulatory_sources(id),
    version_label text not null,
    published_date date,
    document_date date,
    effective_from date,
    effective_to date,
    verification_status text not null
        check (verification_status in ('pending','verified','rejected','superseded')),
    checksum char(64),
    storage_path text,
    verified_by uuid references app.users(id),
    verified_at timestamptz,
    created_at timestamptz not null default now(),
    unique (source_id, version_label)
);

-- Choose vector dimension only after selecting and verifying
-- the exact embedding model. Example dimension is intentionally omitted.
-- embedding vector(<verified_dimension>)

create table app.regulatory_chunks (
    id uuid primary key default gen_random_uuid(),
    source_version_id uuid not null references app.regulatory_source_versions(id),
    chunk_index integer not null,
    section_reference text,
    page_start integer,
    page_end integer,
    content text not null,
    content_hash char(64) not null,
    embedding_model text not null,
    embedding_dimension integer not null,
    chunking_version text not null,
    metadata jsonb not null default '{}'::jsonb,
    created_at timestamptz not null default now(),
    unique (source_version_id, chunk_index)
);
```

Once embedding dimension is finalized, add the `vector(n)` column and the appropriate HNSW or IVFFlat index based on measured workload and pgvector version.

---

# 10. Indexing Strategy

Indexes should support actual API queries, not be added indiscriminately.

| Table | Index | Query it supports |
|---|---|---|
| `businesses` | `(firm_id)` | List businesses in a firm |
| `documents` | `(firm_id, business_id, uploaded_at DESC)` | Business document list |
| `documents` | `(firm_id, business_id, sha256)` | Duplicate-content lookup |
| `analysis_runs` | `(firm_id, business_id, created_at DESC)` | Analysis history |
| `invoices` | `(firm_id, business_id, issue_date DESC)` | Invoice list/date filtering |
| `invoices` | `(firm_id, business_id, invoice_number)` | Invoice lookup |
| `invoice_items` | `(invoice_id)` | Invoice detail |
| `findings` | `(firm_id, analysis_run_id, created_at)` | Report findings |
| `findings` | `(firm_id, business_id, status, severity)` | Review queue |
| `reports` | `(firm_id, business_id, generated_at DESC)` | Report history |
| `review_actions` | `(finding_id, created_at DESC)` | Finding review history |
| `regulatory_chunks` | Vector index | Semantic retrieval |

Additional considerations:
- Add B-tree indexes to foreign-key columns used in joins and deletes.
- Add partial indexes for active/open findings if those queries are frequent.
- Use GIN on JSONB only for specific, measured query patterns.
- Avoid indexing every JSONB field.
- Avoid duplicate indexes that cover the same leading columns.
- Check query plans with `EXPLAIN (ANALYZE, BUFFERS)` using realistic data volumes.
- For large tables, review partitioning only after measuring scale and maintenance cost.

---

# 11. Row Level Security and Access Control

## 11.1 RLS design

Enable RLS on tenant-owned tables when using Supabase client access. If all database access is exclusively through a trusted backend service, the backend must still enforce tenant isolation; RLS remains a valuable defense-in-depth layer.

A membership check function can centralize the policy logic.

Illustrative policy pattern:

```sql
-- Conceptual example. Adapt to the chosen auth-user mapping and
-- SECURITY DEFINER/search_path hardening before production use.

alter table app.businesses enable row level security;

create policy "firm members can read their businesses"
on app.businesses
for select
using (
    exists (
        select 1
        from app.firm_memberships m
        join app.users u on u.id = m.user_id
        where m.firm_id = businesses.firm_id
          and u.auth_user_id = auth.uid()
          and m.status = 'active'
    )
);
```

Do not copy this policy blindly into production. Validate schema permissions, function security, `search_path`, membership revocation and Supabase role behavior.

## 11.2 RLS policy matrix

| Entity | Viewer | Accountant | Admin / Owner |
|---|---:|---:|---:|
| Read businesses | Yes | Yes | Yes |
| Read documents | Yes | Yes | Yes |
| Upload documents | No | Yes | Yes |
| Read findings/reports | Yes | Yes | Yes |
| Review findings | No | Yes | Yes |
| Manage memberships | No | No | Yes |
| Change firm settings | No | No | Yes |
| Delete source documents | No | Policy-controlled | Policy-controlled |

The actual role permissions must be agreed and implemented in the backend authorization layer as well as RLS.

## 11.3 Storage security

- Use private buckets.
- Generate opaque object paths, not paths containing tax IDs or sensitive names.
- Store bucket/path in `documents`.
- Issue short-lived signed URLs or stream through the backend.
- Validate firm membership before generating a URL.
- Never expose the service-role key to the browser.
- Define deletion/retention policy.
- Keep generated report files private too.

---

# 12. Normalization and Data Integrity

## 12.1 Recommended normalization level

Use a relational, mostly 3NF design for core entities:

- Firms, users and memberships are separate.
- Businesses are separate from firms.
- Documents are separate from invoices.
- Invoices and invoice items are separate.
- Payments and payment allocations are separate.
- Credit notes and allocations are separate.
- Rules and versions are separate.
- Findings and evidence are separate.
- Reports reference analysis runs.
- Regulatory sources, versions and chunks are separate.

This avoids update anomalies and preserves the meaning of financial events.

## 12.2 Where JSONB is appropriate

Use JSONB for:
- Extractor-specific metadata.
- Variable raw extraction payloads.
- Rule-specific evidence details.
- Model parameters and metrics.
- Report summary snapshots.
- Provider response metadata with sensitive content excluded.
- RAG metadata that is not central to relational joins.

Do not use JSONB as the only place to store:
- Invoice number.
- Issue date.
- Currency.
- Invoice total.
- Payment amount.
- Finding status.
- Tenant ID.
- Foreign-key relationships.

These fields must be typed and queryable.

## 12.3 Missing values

- `NULL` means unknown, absent or not extracted.
- Zero means a known numeric zero.
- Empty string should not be used as a substitute for missing data.
- `not_evaluated` is a rule outcome, not a database null.
- `needs_review` indicates a workflow state, not a missing value.

---

# 13. Auditability and Immutable History

Create `audit_logs` for security-relevant actions:

- Upload.
- Download/access to sensitive document.
- Analysis initiation.
- Report export.
- Review action.
- Membership/role changes.
- Source version approval.
- Data deletion.

Suggested columns:
- `id`
- `firm_id`
- `actor_user_id`
- `action`
- `entity_type`
- `entity_id`
- `request_id`
- `ip_hash` or carefully governed request metadata if needed
- `metadata` JSONB
- `created_at`

Avoid logging full invoice text, tax identifiers, secrets or complete prompts.

Use append-only semantics for audit logs and review actions. Restrict update/delete privileges. For stronger tamper evidence later, consider hash chaining or external immutable audit storage, but do not claim ordinary PostgreSQL rows are cryptographically immutable.

---

# 14. Database Migration Strategy

Use Alembic or a controlled SQL migration workflow.

Suggested migration sequence:

| Migration | Contents | Priority |
|---|---|---|
| `0001_tenant_core` | Firms, users, memberships, businesses | P0 foundation |
| `0002_documents_analysis` | Documents, analysis runs, analysis_documents | P0 |
| `0003_financial_records` | Invoices, invoice items, credit notes, payments | P0 |
| `0004_rules_findings_reports` | Rules, rule versions, findings, evidence, reports | P0 |
| `0005_model_provenance` | Model runs and optional model predictions | P0 if ML metadata persisted |
| `0006_review_audit` | Review actions and audit logs | P1 |
| `0007_extraction_provenance` | Extraction runs and extracted fields | P1 |
| `0008_regulatory_rag` | Sources, versions, chunks, retrieval runs/results | P1 |
| `0009_vector_index` | pgvector column and vector index | P1 |
| `0010_rls_policies` | Tenant policies and hardened helper functions | Before multi-tenant production |

Rules:
- Never manually alter production schema without a migration.
- Test migrations against a clean database.
- Test upgrade from the previous schema.
- Document rollback/recovery notes.
- Keep seed data separate from migrations.
- Never seed fake production findings or fabricated KPIs.
- Use synthetic fixtures for demos and automated tests.
- Back up before destructive migrations.

---

# 15. Example Query Patterns

## 15.1 List reports for a business

```sql
select
    r.id,
    r.title,
    r.status,
    r.generated_at,
    ar.status as analysis_status
from app.reports r
join app.analysis_runs ar on ar.id = r.analysis_run_id
where r.firm_id = :firm_id
  and r.business_id = :business_id
order by r.generated_at desc
limit :limit offset :offset;
```

## 15.2 Retrieve findings for a report's analysis

```sql
select
    f.id,
    f.source_type,
    f.category,
    f.severity,
    f.status,
    f.title,
    f.summary,
    f.created_at
from app.findings f
where f.firm_id = :firm_id
  and f.analysis_run_id = :analysis_run_id
order by
    case f.severity
        when 'critical' then 1
        when 'high' then 2
        when 'medium' then 3
        else 4
    end,
    f.created_at desc;
```

## 15.3 Calculate allocated payment total

```sql
select
    i.id as invoice_id,
    i.total,
    coalesce(sum(pa.allocated_amount), 0) as allocated_payments
from app.invoices i
left join app.payment_allocations pa
    on pa.invoice_id = i.id
where i.firm_id = :firm_id
  and i.id = :invoice_id
group by i.id, i.total;
```

For production reconciliation, include credit-note allocations, currency validation and the documented sign convention.

## 15.4 Find documents by business and date

```sql
select
    id,
    original_filename,
    document_type,
    processing_status,
    uploaded_at
from app.documents
where firm_id = :firm_id
  and business_id = :business_id
  and uploaded_at >= :start_at
  and uploaded_at < :end_at
order by uploaded_at desc;
```

All tenant and business IDs in these examples must be derived from authenticated authorization context, not trusted directly from the request body.

---

# 16. API-to-Database Mapping

The public API should expose stable resource contracts and must not expose every database column.

| API resource | Main tables |
|---|---|
| Businesses | `businesses` |
| Upload / document | `documents`, `analysis_documents` |
| Analysis/job status | `analysis_runs` |
| Invoice list/detail | `invoices`, `invoice_items` |
| Credit notes | `credit_notes`, allocation tables |
| Payments | `payments`, `payment_allocations` |
| Findings | `findings`, `finding_evidence` |
| Reports | `reports`, `analysis_runs`, `findings` |
| Review | `review_actions`, `findings` |
| Model provenance | `model_runs` |
| Regulatory citations | `regulatory_sources`, versions, chunks, retrieval results |

The database schema and API specification are related but not identical:
- The database is optimized for persistence and integrity.
- The API is optimized for safe, stable client interaction.
- Pydantic schemas map database entities to public response models.
- Do not expose internal storage paths, service-role metadata, prompts or sensitive provider payloads.

---

# 17. Data Lifecycle and Deletion

Define lifecycle rules before storing real client data.

Possible document lifecycle:
1. Uploaded.
2. Validated.
3. Processed.
4. Included in one or more analysis runs.
5. Findings/reports retained.
6. Archived or deleted according to retention policy.

Deleting an original document may affect the ability to reproduce a finding. Therefore:
- Define whether deletion is hard delete, soft delete or retention expiry.
- Preserve legally/contractually required audit metadata where permitted.
- If the file is deleted, mark its source evidence unavailable rather than pretending it remains accessible.
- Use cascading deletes only where data ownership and retention requirements permit them.
- Avoid cascading deletion from a business to audit history without explicit policy.

---

# 18. Implementation Priorities

## P0 — Hackathon-ready database

Build:
- Firms / demo workspace (or a controlled single-workspace shortcut).
- Businesses.
- Documents.
- Analysis runs and document linkage.
- Invoices and invoice items.
- Credit notes.
- Payments and allocations only if payment data is in scope.
- Rules / rule versions.
- Findings and evidence.
- Reports.
- Model runs if Isolation Forest metadata is persisted.

P0 exit condition:
- One uploaded document is traceable to extracted records.
- An analysis run identifies the exact documents and versions used.
- Rule findings have evidence.
- ML findings have model metadata.
- A report references the analysis run.
- The same data can be queried by the API without fake values.

## P1 — Reliability and RAG

Add:
- Extraction runs and field-level provenance.
- Review actions.
- Audit logs.
- Regulatory sources and versions.
- Regulatory chunks and retrieval records.
- pgvector.
- RLS and role policies before external multi-tenant usage.
- Stronger report versioning.

## P2 — FYP / production maturity

Add:
- Model artifact registry.
- Per-record model predictions.
- Feature snapshots / model input lineage.
- Data-quality and source coverage metrics.
- Accountant-reviewed labels under a formal labeling protocol.
- More complete audit event retention.
- Advanced retention, export and deletion workflows.
- Partitioning or materialized views only if scale justifies them.

---

# 19. Final Recommendations

1. Use PostgreSQL as the source of truth.
2. Treat `firms` as the tenant boundary and `businesses` as managed entities.
3. Separate uploaded documents from extracted financial records.
4. Use `analysis_runs` to preserve processing history and provenance.
5. Model invoice line items as child rows.
6. Model payments and credit notes as separate financial events.
7. Use allocation tables for many-to-many settlement relationships.
8. Keep money in `NUMERIC`, never floating point.
9. Keep rules and rule versions separate.
10. Keep findings and evidence separate.
11. Keep reports linked to analysis runs.
12. Keep model metadata and regulatory retrieval provenance.
13. Store originals in private Supabase Storage.
14. Use pgvector only when the RAG corpus is ready.
15. Use JSONB for variable payloads, not as a replacement for relational modeling.
16. Add RLS and test cross-tenant denial before supporting real multi-tenant customers.
17. Use Alembic/versioned migrations.
18. Do not overbuild the FYP schema before the P0 vertical slice works.

**The most important design decision is the `analysis_runs` + provenance model.** It allows Hisaab Guard to explain not only what it found, but exactly which documents, financial records, rules, model version and regulatory evidence produced the result.

---

**Document status:** Proposed database architecture.  
**Implementation status:** Logical model and starter DDL; constraints, indexes, RLS policies and migrations must be tested against the actual repository and Supabase project before production use.
