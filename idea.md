# Hisaab Guard

## Product Idea, Functional Specification & Technical Architecture

**Working title:** Hisaab Guard\
**Product category:** AI-assisted financial compliance, invoice
intelligence and audit-risk awareness platform\
**Initial market:** Pakistani SMEs and the accounting / tax-consultancy
firms that manage their books\
**Document purpose:** Detailed product and technical blueprint for the
hackathon MVP and the longer-term Final Year Project (FYP)

> **Important positioning:** Hisaab Guard is an early-warning and
> accountant-assistance system. It is not an FBR product, does not
> certify tax compliance, does not predict that FBR will audit a
> business, and does not replace a qualified accountant or tax adviser.
> A detected anomaly is a reason to investigate, not proof of fraud or a
> statutory violation.

------------------------------------------------------------------------

# 1. Executive Summary

Hisaab Guard is an AI-assisted financial intelligence platform designed
to help accounting firms and small-to-medium businesses review invoice
and transaction data, identify financial inconsistencies and unusual
patterns, and understand why those findings may deserve attention.

Businesses increasingly use digital invoicing, accounting and
point-of-sale systems. These systems record transactions and may support
tax reporting, but recording or transmitting invoices is not the same as
reviewing the quality and consistency of the underlying financial data.
Accountants still need to reconcile invoices, credit notes, payments,
tax amounts and reporting-period totals. When an accounting firm manages
many clients, manually reviewing every record can be time-consuming and
inconsistent.

Hisaab Guard adds an analysis layer on top of existing records. A user
uploads supported PDF invoices, Excel workbooks or CSV exports. The
platform extracts and normalizes the information, validates arithmetic
and relationships, calculates financial features, applies deterministic
checks and statistical anomaly detection, retrieves relevant regulatory
material where applicable, and produces an evidence-linked explanation.

The system deliberately separates four kinds of output:

1.  **Data-quality and arithmetic findings** --- for example, a
    line-item subtotal that does not reconcile with the invoice
    subtotal.
2.  **Accounting and reconciliation findings** --- for example, a credit
    note or payment that does not reconcile with the recorded balance.
3.  **Statistical anomalies** --- records or business-period patterns
    that are unusual relative to a defined comparison population.
4.  **Regulatory findings** --- potential issues supported by a
    specific, verified rule or regulatory source that is applicable to
    the transaction date and business context.

These categories must not be conflated. A statistical anomaly is not
automatically a tax violation. A calculation mismatch is not
automatically evidence of intentional misconduct. A legal or regulatory
conclusion must never be generated from an LLM's unsupported guess.

The long-term FYP contribution is an evaluated hybrid approach combining
a versioned deterministic rules engine, tabular anomaly detection,
supervised classification on carefully generated synthetic labels,
regulation-grounded retrieval and human-readable explanations. The
central research comparison is:

-   Rules-only detection
-   ML-only detection
-   Hybrid rules-plus-ML detection

The system should be evaluated for precision, recall, F1, false-positive
rate, PR-AUC where appropriate, probability calibration where
probabilities are presented, explanation faithfulness and expert
agreement when an accountant-reviewed validation set becomes available.

------------------------------------------------------------------------

# 2. Problem Definition

## 2.1 The practical problem

Accounting and tax-consultancy firms frequently receive data in multiple
formats: PDF invoices, Excel workbooks, CSV exports and reports from
different accounting or invoicing systems. The data may contain:

-   Different column names for the same concept.
-   Different date, currency and number formats.
-   Invoice-level totals and line-item details.
-   Multiple tax rates or tax treatments.
-   Partial payments and outstanding balances.
-   Credit notes and adjustments.
-   Duplicate records or inconsistent references.
-   Missing fields or malformed values.
-   Different reporting periods and business sectors.

An accountant must understand the data, reconcile related records and
investigate unusual values. Reviewing these records manually becomes
difficult as the number of clients and transactions grows.

## 2.2 The gap Hisaab Guard addresses

The proposed gap is not simply invoice creation, invoice storage or
invoice transmission. Hisaab Guard focuses on **reviewing and
interpreting the financial information already recorded by a business**.

It aims to answer questions such as:

-   Do invoice line items reconcile with the invoice subtotal?
-   Does the recorded tax amount agree with the stated rate and taxable
    base, subject to the applicable tax treatment?
-   Do payments and credit notes reconcile with the outstanding balance?
-   Are there duplicate or suspiciously similar records?
-   Are a business's monthly values unusually different from its own
    history?
-   Are its ratios unusual relative to a sufficiently comparable sector
    and business-size group?
-   Which findings are based on deterministic checks, and which are only
    statistical anomalies?
-   Is there a verified regulatory provision relevant to a particular
    finding?
-   What should an accountant inspect next?

## 2.3 Why this is difficult

The project has three major technical and research challenges.

### A. Heterogeneous and imperfect data

Different invoice providers and accounting systems represent similar
information differently. A reliable platform must normalize those
formats without silently changing their meaning.

### B. Scarce labelled audit-risk data

There is no assumption that a public, representative Pakistani dataset
exists containing business records and confirmed audit outcomes with
reliable reasons. Synthetic data can support controlled experiments, but
it cannot by itself prove real-world audit prediction performance.

### C. Trustworthy explanations

Financial findings can affect business decisions. An LLM must not invent
legal provisions, claim that a business is non-compliant without
evidence, or disguise an experimental anomaly score as a probability of
an FBR audit.

------------------------------------------------------------------------

# 3. Product Vision and End Goal

## 3.1 Vision

Build a dependable financial review assistant that helps accounting
professionals examine many clients' invoice and transaction data more
consistently, prioritize records for human review, and explain findings
in accessible English and Urdu.

## 3.2 Long-term product outcome

The intended mature product should allow an accounting firm to:

1.  Create and manage multiple client business profiles.
2.  Upload financial exports from supported systems.
3.  Review extraction quality and resolve uncertain fields.
4.  Run repeatable financial checks and statistical analysis.
5.  Compare a business with its own historical periods and, only when
    enough comparable data exists, an appropriate peer group.
6.  Inspect every finding's underlying evidence.
7.  Retrieve relevant, versioned regulatory sources.
8.  Generate an English or Urdu report for an accountant or business
    owner.
9.  Track whether findings were reviewed, accepted, dismissed or
    resolved.
10. Maintain an audit trail of source files, processing versions, rules,
    models and user decisions.

## 3.3 What the product will not claim

Hisaab Guard will not:

-   Guarantee that a business will or will not be audited.
-   Claim to detect tax fraud from an unusual invoice.
-   Automatically determine legal liability.
-   Treat synthetic-data model scores as real-world probabilities.
-   Replace an accountant's review.
-   Present an LLM-generated legal statement without a traceable source.
-   Claim that a small number of invoices represents a complete business
    ledger.
-   Claim regulatory coverage for sectors or tax situations that have
    not been researched and implemented.

------------------------------------------------------------------------

# 4. Users and Target Market

## 4.1 Primary target users

### 1. Accounting and tax-consultancy firms --- primary buyer

These firms manage bookkeeping, reconciliation, tax preparation or
compliance support for multiple SME clients.

**Pain points** - Repetitive manual review across many clients. -
Different file formats and inconsistent exports. - Difficulty
prioritizing which records deserve attention. - Time spent checking
arithmetic and reconciling credits and payments. - Need to explain
findings to clients clearly. - Professional risk when an inconsistency
is overlooked.

**Value proposition** - Faster first-pass review. - Consistent checks
across clients. - Evidence-linked findings. - A consolidated client
review dashboard. - Reports that support, rather than replace,
professional judgment.

### 2. Accountants and bookkeepers --- primary daily users

They upload data, inspect extracted records, review exceptions and
decide which findings need follow-up.

**Needs** - Accurate extraction. - Clear calculations. - Traceability to
source documents. - Ability to correct extraction mistakes. - Low
false-positive burden. - Exportable reports.

## 4.2 Secondary target users

### 3. SME owners and finance managers

Owners or finance staff may use the platform to understand issues
identified by their accountant. Their interface should use plain
language and avoid unexplained technical terms.

### 4. Internal finance and audit teams

A growing company may use Hisaab Guard as a preliminary review tool for
its own invoice and transaction records.

### 5. Tax and compliance advisers

Qualified professionals may use the evidence and regulatory references
to support their review. The system must make clear that the
professional remains responsible for the final interpretation.

## 4.3 User roles in the mature product

  -----------------------------------------------------------------------
  Role                                Main permissions
  ----------------------------------- -----------------------------------
  Firm administrator                  Manage firm, users and client
                                      profiles

  Accountant / analyst                Upload data, run analyses and
                                      review findings

  Reviewer / senior accountant        Approve, dismiss or annotate
                                      findings

  Client owner / viewer               View permitted reports and
                                      explanations

  System administrator                Manage platform-level configuration
                                      and operational monitoring
  -----------------------------------------------------------------------

For the hackathon, full multi-tenant role-based access control is out of
scope. Use a controlled demo account or demo workspace.

## 4.4 Initial market entry

The most practical initial buyer is an accounting or tax-consultancy
firm rather than an individual shop owner. One firm may manage multiple
client businesses, making the review workflow more valuable and creating
a practical channel for feedback from accounting professionals.

------------------------------------------------------------------------

# 5. Evidence and Current Data Position

## 5.1 Original FYP proposal's data strategy

The original proposal recognizes that labelled audit-outcome data is the
hardest dependency. It proposes:

-   A synthetic business-transaction simulator across sectors.
-   Deliberately injected, documented patterns for controlled labels.
-   Thousands of synthetic business-month records for model experiments.
-   A small anonymized real-world validation set, if it can be obtained.
-   Review of the injected patterns by a practicing Chartered
    Accountant.

This is a research strategy, not a claim that synthetic labels are
equivalent to confirmed FBR audit outcomes.

## 5.2 Hackathon dataset currently available

The uploaded invoice archive was previously inspected and was reported
to contain approximately 30 text-readable PDF documents: 19 sales
invoices and 11 credit notes. The archive includes invoice identifiers,
dates, customer details, line items, subtotal/tax/total fields, payment
information, credits and outstanding balances.

The previous inspection also indicated that the documents appear to be
issued by one supplier to multiple customers. This provides useful
transaction-document diversity, but it does **not** establish that the
archive contains complete accounting histories for those customers.

The separate Excel workbook mentioned during the hackathon should be
inspected before finalizing the ingestion schema. The available PDF
archive alone does not establish the structure or quality of that
workbook.

## 5.3 What the current invoices can support

  -----------------------------------------------------------------------
  Capability                          Current suitability
  ----------------------------------- -----------------------------------
  Text extraction from readable PDFs  Strong

  Invoice field extraction            Strong, subject to validation

  Line-item normalization             Strong, subject to layout
                                      consistency

  Tax arithmetic checks               Useful

  Invoice total reconciliation        Useful

  Payment and balance reconciliation  Useful where fields are present

  Credit-note identification and      Useful where references exist
  linkage                             

  Duplicate-document tests            Possible

  Customer-level transaction          Limited to the supplied issuer's
  summaries                           records

  Complete customer business risk     Not supported by these invoices
  profile                             alone

  Input/output tax ratio for each     Not supported without complete
  customer                            purchase and sales records

  Sector benchmarking                 Not supported without comparable
                                      peer data

  Real-world FBR audit prediction     Not supported
  -----------------------------------------------------------------------

## 5.4 Critical unit-of-analysis distinction

An invoice is not the same as a business-month.

A single invoice can support document-level checks. A complete
business-month analysis requires an adequate collection of transactions
and relevant business context for that business and period.

For example, an invoice issued by Supplier A to Customer B can show the
sale from Supplier A's perspective. It does not reveal Customer B's
total sales, all purchases, input tax claims, output tax, return data or
total turnover.

The platform must not infer missing business-level information from a
supplier's invoice.

## 5.5 Data strategy by project phase

**Hackathon** - Use the supplied synthetic PDFs and Excel data for
ingestion and reconciliation. - Generate a separate synthetic
business-month dataset for anomaly demonstration. - Label generated
anomalies by their known injection mechanism. - Clearly mark all
synthetic/demo results.

**FYP** - Build a configurable synthetic transaction generator. - Seek
accountant-reviewed patterns. - Seek a small, permissioned, anonymized
validation set if feasible. - Keep training, validation and test
populations separated by business and, where appropriate, time. -
Evaluate how well findings transfer across independently generated
scenarios. - Document the limitations of synthetic-to-real
generalization.

------------------------------------------------------------------------

# 6. Proposed Solution: Five Core Modules

The MVP is organized into five functional modules. LangGraph
orchestrates the workflow across them; it is not a substitute for the
actual extraction, rules or ML logic.

## Module 1 --- Document Ingestion and Extraction

### Purpose

Accept invoice and financial documents from different supported formats
and extract their contents into machine-readable records.

### Supported input formats

-   Text-based PDF invoices.
-   PDF credit notes.
-   Excel workbooks (`.xlsx`, `.xls` where supported by the chosen
    engine).
-   CSV exports.
-   ZIP archives containing supported documents.

Scanned PDFs may require OCR. OCR is not a first-priority requirement
for the hackathon if the supplied PDFs contain extractable text.

### Processing workflow

1.  Validate file type, size and archive contents.
2.  Safely inspect ZIP entries and reject unsafe paths or unsupported
    files.
3.  Assign a document ID and record upload metadata.
4.  Detect document type: invoice, credit note or unknown.
5.  Extract PDF text with `pdfplumber`.
6.  Parse workbook sheets with `pandas` and `openpyxl`.
7.  Identify candidate fields and line-item tables.
8.  Preserve the original extracted text or source coordinates where
    practical.
9.  Record field-level extraction confidence or validation status.
10. Send normalized candidates to Module 2.

### Candidate invoice fields

-   Invoice number.
-   Invoice issue date.
-   Due date.
-   Supplier name and identifiers.
-   Customer name and identifiers.
-   Currency.
-   Purchase order or reference number.
-   Line-item description.
-   Quantity.
-   Unit price.
-   Discount.
-   Taxable amount.
-   Tax rate.
-   Tax amount.
-   Subtotal.
-   Total.
-   Amount paid.
-   Payment date or payment references.
-   Outstanding balance.
-   Related credit-note reference.

Not every source will contain every field. Missing data must remain
missing; the system must not fabricate it.

### Extraction strategy

Use deterministic parsers and layout-aware extraction first. Use an LLM
only as a constrained fallback for ambiguous layouts, with a
schema-bound response and subsequent validation. The LLM must not be
trusted as the source of arithmetic truth.

### Outputs

A document record, extracted candidate fields, line items, document
classification, extraction warnings and references to the original file.

### Error handling

-   Unsupported format: reject with a clear message.
-   Password-protected or unreadable PDF: mark as failed or requiring
    manual review.
-   Ambiguous invoice number: preserve the candidate and flag
    uncertainty.
-   Missing tax fields: do not infer a legal tax treatment.
-   ZIP with invalid or unsafe paths: reject unsafe entries.
-   Partial extraction: keep successful documents and report failures
    individually.

### Hackathon acceptance criteria

-   Upload the provided ZIP.
-   Extract text from supported PDFs.
-   Identify invoices and credit notes.
-   Parse a supported Excel sheet.
-   Show the number of documents processed and failed.
-   Preserve document-level references so a finding can be traced to its
    source.

------------------------------------------------------------------------

## Module 2 --- Normalization, Validation and Financial Reconciliation

### Purpose

Convert extracted data from different sources into one consistent schema
and perform deterministic arithmetic and relationship checks.

This module is foundational: poor normalization produces misleading
downstream model features.

### Canonical data model

Use a normalized internal representation rather than assuming every
source has identical column names.

Example invoice record:

``` json
{
  "document_id": "doc_001",
  "document_type": "invoice",
  "invoice_number": "INV-001",
  "invoice_date": "2026-01-15",
  "due_date": "2026-02-14",
  "supplier_id": "supplier_demo_01",
  "customer_id": "customer_demo_01",
  "currency": "PKR",
  "subtotal": 100000.00,
  "tax_amount": 16000.00,
  "total_amount": 116000.00,
  "amount_paid": 50000.00,
  "credit_applied": 0.00,
  "outstanding_amount": 66000.00,
  "source_document_id": "doc_001"
}
```

This is an illustrative schema, not a representation of a specific
uploaded invoice.

### Normalization responsibilities

-   Standardize dates to ISO 8601.
-   Parse numeric values without losing decimal precision.
-   Normalize currency codes and units.
-   Standardize document types.
-   Map source-specific column names to canonical fields.
-   Normalize tax-rate representations while preserving the original
    value.
-   Standardize business and counterparty references.
-   Preserve source values alongside normalized values where
    auditability matters.
-   Keep missing values distinct from zero.
-   Use decimal arithmetic for money calculations.

### Deterministic checks

**A. Line-item subtotal check**

Compare the invoice subtotal with the sum of applicable line-item
amounts, accounting for discounts and other explicitly represented
adjustments.

**B. Tax arithmetic check**

Compare the recorded tax with the tax calculated from the taxable base
and stated rate only when the tax treatment and calculation basis are
sufficiently clear. Exemptions, zero-rating, mixed rates, rounding and
special rules must be handled explicitly rather than assumed.

**C. Invoice total check**

Compare the recorded invoice total with the expected total based on the
document's stated components.

**D. Payment reconciliation**

Where the source fields support it:

`expected_outstanding = invoice_total - payments_applied - credits_applied`

Compare expected outstanding with the recorded balance.

**E. Credit-note linkage**

Check whether a credit note references an identifiable invoice, whether
the relationship is consistent and whether the credit is applied without
exceeding the relevant amount unless a documented business rule allows
it.

**F. Duplicate detection**

Use exact identifiers and carefully designed similarity checks. Similar
amounts alone are not sufficient to call two invoices duplicates.

**G. Date and reference validation**

Identify impossible date sequences, missing references and inconsistent
document relationships.

### Finding classification

Each finding must have a type and evidence:

-   `data_quality`
-   `arithmetic_mismatch`
-   `payment_reconciliation`
-   `credit_note_reconciliation`
-   `duplicate_candidate`
-   `date_or_reference_issue`

A finding should include: - Finding ID. - Document ID. - Check ID and
version. - Severity. - Expected value. - Observed value. -
Difference/tolerance. - Explanation. - Review status.

### Important distinction

A failed arithmetic check is a financial consistency issue. It is not
automatically an FBR statutory violation. Regulatory classification
belongs to a separate, verified rule with a source and effective date.

### Hackathon acceptance criteria

-   Normalize PDF and Excel records into a shared schema.
-   Reconcile invoice totals.
-   Reconcile payments and credit notes where data permits.
-   Display findings with expected and observed values.
-   Preserve source-document traceability.

------------------------------------------------------------------------

## Module 3 --- Risk and Anomaly Intelligence Engine

### Purpose

Identify patterns that deserve review beyond simple arithmetic checks.
This module combines deterministic rules with statistical anomaly
detection and, later, supervised classification.

It is the core ML contribution, but it must be implemented with a
defensible evaluation methodology.

### 3.1 Three complementary detection layers

**Layer A: Deterministic rules**

Rules catch known, explicitly defined conditions. Examples include: -
Invalid or inconsistent arithmetic. - Missing mandatory fields for a
specific supported workflow. - Duplicate invoice identifiers within the
relevant scope. - Payment and credit reconciliation discrepancies. -
Date inconsistencies. - Verified regulatory conditions once implemented
and reviewed.

Every rule should have: - Unique rule ID. - Description. - Scope and
applicable entity type. - Required input fields. - Evaluation logic. -
Severity. - Source, if it is a regulatory rule. - Effective-from and
effective-to dates. - Version. - Unit tests.

**Layer B: Unsupervised anomaly detection**

Use anomaly detection to identify records or business-period feature
vectors that differ from the reference population.

Recommended first model: **Isolation Forest**.

It is a practical starting point for numerical/tabular anomaly detection
and does not require manually labelled examples to fit. It produces
anomaly scores or inlier/outlier decisions, not a probability that a
business will be audited.

Candidate feature families include:

-   Invoice amount and log-transformed amount.
-   Tax amount and stated tax rate.
-   Number of line items.
-   Payment ratio.
-   Outstanding ratio.
-   Credit ratio.
-   Days between issue and due date.
-   Month-over-month change.
-   Invoice count per business-period.
-   Repeated amount frequency.
-   Transaction timing distribution, where timestamps are reliable.
-   Ratio features calculated only when their denominators and
    underlying records are available.
-   Sector and size context.

**Important:** Do not calculate input-tax/output-tax ratios from
supplier invoices alone. Those ratios require the relevant business's
complete purchase and sales information for the period.

**Layer C: Supervised classification**

Once the synthetic generator creates labelled business-period examples,
compare interpretable and tree-based classifiers.

Recommended experimental baselines: 1. Logistic Regression --- simple,
interpretable baseline. 2. Random Forest --- robust non-linear baseline
for tabular features. 3. Gradient-boosted trees, such as XGBoost or
HistGradientBoosting --- candidate models for structured data. 4.
CatBoost --- optional candidate if categorical variables and dependency
setup justify it.

Do not assume that the most complex model is best. Select based on
validation performance, false-positive burden, calibration,
interpretability and stability across held-out scenarios.

### 3.2 Synthetic business-month generator

Generate records at the business-period level, not merely isolated
invoice rows, when the research question concerns business-level
patterns.

Possible sectors: - Retail. - Restaurant. - Clinic. - Small
manufacturing. - Wholesale.

Possible generated attributes: - Business sector. -
Business-size/turnover band. - Reporting month. - Invoice count. - Sales
total. - Taxable sales total. - Recorded tax totals by category. -
Purchase totals, if modeled. - Input tax claims, if modeled. - Payment
and credit totals. - Historical comparison features. - Data completeness
indicators.

Generate normal records using documented distributions and constraints.
Then inject separately parameterized scenarios.

Possible experimental injection scenarios: - Abnormally concentrated
transaction timing. - Unusual month-over-month movement. - Repeated
identical invoice amounts at an unusual frequency. - Inconsistent
invoice arithmetic. - Unusual payment or credit patterns. - Unusual
ratios relative to the generated sector/size reference group. -
Inconsistency between a declared size band and generated activity.

These are synthetic experimental patterns. They must not be described as
confirmed FBR audit triggers unless a qualified domain expert and
verified source establish that relationship.

### 3.3 Avoiding synthetic-label shortcuts

If a label is generated directly from a feature (for example, `risk = 1`
whenever `tax_ratio > threshold`) and the same feature is supplied to
the model, a classifier may simply learn the generator's rule. High test
accuracy from randomly splitting rows generated by the same code may
only show that the model learned the simulation logic.

To make the experiment more meaningful:

-   Keep the generator code and scenario definitions versioned.
-   Separate normal and anomaly-generation processes.
-   Hold out entire anomaly families from training.
-   Hold out parameter ranges and business profiles.
-   Test on a second independently configured generator.
-   Split by business identity, not random invoice rows.
-   Use chronological holdout when making temporal claims.
-   Prevent near-duplicate records from crossing train/test boundaries.
-   Record the source and generation seed for each sample.
-   Compare performance on known scenarios and unseen scenario families.
-   Report synthetic-to-real limitations explicitly.

### 3.4 Training and validation protocol

For a supervised model:

1.  Define the prediction unit: preferably a business-month or another
    clearly justified entity-period.
2.  Define the target label and its provenance.
3.  Build a feature pipeline using only information available at the
    prediction time.
4.  Split data by business identity and, where applicable, time.
5.  Keep a final untouched test set.
6.  Use cross-validation only inside the training/development portion.
7.  Fit preprocessing, imputation, encoding and feature selection inside
    each training fold.
8.  Tune hyperparameters without looking at the final test set.
9.  Choose the decision threshold using validation data and the
    operational cost of false positives and false negatives.
10. Evaluate once on the final test set.
11. Repeat across independent generator configurations and report
    variation.

If the dataset is grouped by business, use group-aware splitting. If the
question is future-period prediction, use a chronological split. Do not
randomly split invoice rows from the same business across training and
testing and then claim generalization to unseen businesses.

### 3.5 Class imbalance

Risk-like labels may be rare in a realistic setting. Accuracy alone can
be misleading.

Use: - Class-specific precision and recall. - F1 score and, where
appropriate, F-beta. - Precision-recall curve and PR-AUC / average
precision. - Confusion matrix. - False-positive rate. - Balanced
accuracy. - ROC-AUC as a supplementary metric, not the only metric. -
Per-sector and per-scenario breakdowns.

Potential training techniques: - Class weights. - Carefully applied
resampling inside training folds only. - Threshold tuning. -
Hard-negative examples. - Scenario-balanced evaluation.

Never resample before splitting the data; that can leak information into
validation/test sets.

### 3.6 Probability calibration and risk communication

A classifier's `predict_proba` output is not automatically a trustworthy
probability.

If probabilities are needed: - Fit calibration using data independent of
the base model's fitting data. - Consider sigmoid/Platt calibration for
smaller calibration samples. - Consider isotonic calibration only when
enough independent calibration data exists. - Inspect reliability
diagrams. - Report Brier score and log loss alongside discrimination
metrics. - Monitor calibration by sector and over time.

Do not call an Isolation Forest anomaly score a probability. Do not call
a synthetic classifier score an FBR audit probability.

For the MVP, use labels such as: - `low statistical unusualness` -
`review recommended` - `high statistical unusualness`

The UI should state that the score is a prioritization signal, not a
legal conclusion.

### 3.7 Combining rules and ML

Keep rule findings and ML anomalies separate in the stored result. A
combined review-priority score may be introduced for sorting, but its
weights must be documented and treated as provisional until evaluated.

A simple experimental prioritization formula could be:

`review_priority = w_rule * normalized_rule_severity + w_ml * normalized_anomaly_score`

The weights are not legal thresholds and do not represent a calibrated
audit probability. Prefer displaying the two component results
separately in the first MVP.

### 3.8 Explainability

For each supervised model: - Store feature values used for the
prediction. - Show global feature importance carefully. - Use
permutation importance or SHAP where appropriate and computationally
justified. - Explain that feature importance is not causation. - Provide
local evidence for an individual finding. - Avoid presenting a model
explanation as proof that the business caused or intended an
irregularity.

### 3.9 Recommended model roadmap

  -----------------------------------------------------------------------
  Phase                   Model                   Role
  ----------------------- ----------------------- -----------------------
  Hackathon               Isolation Forest        Unsupervised
                                                  demonstration

  FYP baseline            Logistic Regression     Interpretable
                                                  supervised baseline

  FYP comparison          Random Forest           Non-linear tabular
                                                  baseline

  FYP comparison          XGBoost /               Boosted-tree candidate
                          HistGradientBoosting    

  FYP extension           Autoencoder             Optional
                                                  representation-based
                                                  anomaly detection

  FYP extension           CatBoost                Optional categorical
                                                  tabular candidate
  -----------------------------------------------------------------------

No model is pre-certified as the most accurate for this dataset. The
winning model must be selected from the experiment results.

### Hackathon acceptance criteria

-   Generate a synthetic baseline dataset.
-   Fit Isolation Forest on a documented reference population.
-   Score uploaded/derived feature records only where the feature
    meaning is valid.
-   Display anomaly findings separately from rule findings.
-   Demonstrate at least a few controlled injected scenarios.
-   Label the results as experimental.

------------------------------------------------------------------------

## Module 4 --- Regulatory Knowledge Retrieval (RAG)

### Purpose

Retrieve relevant regulatory source material to support explanations of
findings that have a genuine regulatory dimension.

RAG is an evidence-retrieval mechanism. It does not itself determine
whether a business is compliant.

### Knowledge sources

Potential source collection: - Official FBR notifications and SROs. -
Applicable sales-tax legislation and rules. - Official FBR guidance and
published documentation. - Other authoritative government sources where
directly relevant.

Only documents that have been collected, checked and indexed should be
treated as available evidence. The platform must not imply that its
knowledge base contains every applicable rule.

### Ingestion workflow

1.  Collect the official source document.
2.  Record title, issuing authority, URL, publication date and document
    date.
3.  Record effective date and end date when known.
4.  Extract text and preserve page/section references.
5.  Clean headers, footers and duplicated text without losing legal
    context.
6.  Split into meaningful sections or chunks.
7.  Attach metadata to every chunk.
8.  Generate embeddings.
9.  Store vectors and metadata in PostgreSQL with pgvector or another
    selected vector store.
10. Re-index when a source changes, while preserving prior versions.

### Retrieval workflow

When a finding requires regulatory context:

1.  Construct a focused query from the finding type, business context,
    transaction date and relevant tax category.
2.  Retrieve candidate sections.
3.  Filter by source authority, date and applicability metadata.
4.  Use keyword and semantic retrieval together where useful.
5.  Re-rank candidates if the knowledge base becomes large enough to
    justify it.
6.  Pass only relevant excerpts to the explanation model.
7.  Require the explanation to cite the retrieved source metadata.
8.  If no adequate source is retrieved, say that regulatory support was
    not established.

### Metadata requirements

Each regulatory chunk should include: - `source_id` - `document_title` -
`issuing_authority` - `source_url` - `publication_date` -
`effective_from` - `effective_to` - `section_or_paragraph` -
`page_number` - `version` - `text` - `embedding`

### Retrieval quality and evaluation

Measure: - Recall@k on a manually prepared query set. - Precision@k. -
Mean reciprocal rank or another ranking metric. - Whether the cited
passage actually supports the generated statement. - Whether the
provision was effective on the transaction date. - Whether the source is
authoritative and relevant.

### Guardrails

-   Never fabricate an SRO number, section or legal quotation.
-   Never treat a search result snippet as the complete law.
-   Never cite an irrelevant provision just because it shares keywords.
-   Distinguish source text from the model's explanation.
-   Preserve the exact source link and section/page reference.
-   State when a rule's applicability is uncertain.
-   Keep the knowledge base versioned.

### Hackathon scope

Use a small, verified set of official source documents. If the team
cannot verify a provision in time, demonstrate retrieval with a clearly
marked sample source collection and do not make a legal claim. The MVP
can still produce useful financial-consistency explanations without
claiming that every finding is a statutory issue.

------------------------------------------------------------------------

## Module 5 --- Explanation, Reporting and Review Interface

### Purpose

Turn structured findings and retrieved evidence into useful reports for
accountants and business owners.

### Inputs

-   Normalized invoice and transaction records.
-   Rule-engine findings.
-   Anomaly model outputs.
-   Relevant business context.
-   Retrieved regulatory passages and metadata.
-   Extraction warnings and data-quality limitations.

### Explanation workflow

1.  Select a finding.
2.  Retrieve its supporting calculation and source record.
3.  Determine whether the finding is arithmetic, reconciliation,
    statistical or regulatory.
4.  Retrieve applicable regulatory evidence only if required.
5.  Construct a constrained prompt with the verified facts.
6.  Ask the LLM to explain the finding without adding unsupported facts.
7.  Validate the output schema.
8.  Check that cited sources were actually retrieved.
9.  Store the explanation, model identifier and prompt/version metadata.
10. Display the result with a clear human-review action.

### Required report structure

A report should include:

**A. Business and reporting context** - Business profile. - Sector, if
supplied. - Reporting period. - Documents processed. - Data completeness
warnings.

**B. Executive summary** - Number of documents processed. - Number of
rule findings. - Number of statistical anomalies. - Number of unresolved
extraction or reconciliation issues. - High-priority items for human
review.

**C. Finding details** - Finding title. - Category. - Severity or review
priority. - Affected invoice/document. - Expected and observed values. -
Calculation or evidence. - Model/rule version. - Source reference, if
applicable.

**D. Suggested next action** - What the accountant should verify. -
Which source document or ledger should be checked. - Whether additional
records are needed.

**E. Limitations and disclaimer** - Missing data. - Synthetic or
experimental model status. - Unverified regulatory applicability. -
Human review requirement.

### Bilingual support

English should be the first reliable language for the hackathon. Urdu
explanations can be added after the evidence structure and English
output are stable.

The system should preserve: - Original financial field names. - Currency
values and dates. - Regulatory citations in their original form. - Clear
distinctions between an anomaly and a legal conclusion.

### Output formats

MVP: - Dashboard report. - Finding detail view. - JSON API response.

Later: - PDF export. - Downloadable CSV of findings. - Client-level
historical reports. - Urdu report export.

### Human review actions

A mature system should let an accountant: - Mark a finding as
reviewed. - Accept or dismiss it with a reason. - Add a note. - Request
more information. - Mark it resolved. - Record the reviewer and
timestamp.

These actions can later form a permissioned expert-feedback dataset, but
dismissed findings should not automatically become ground-truth negative
labels without review.

------------------------------------------------------------------------

# 7. End-to-End User Flow

## 7.1 Primary accountant workflow

1.  Accountant signs into the firm's workspace.
2.  Accountant selects an existing client or creates a demo client.
3.  Accountant uploads a ZIP, PDF, Excel or CSV file.
4.  System validates and processes the files.
5.  System shows extraction results and any documents requiring manual
    review.
6.  System normalizes invoice and credit-note records.
7.  Deterministic validation and reconciliation checks run.
8.  Statistical anomaly analysis runs where sufficient features exist.
9.  Regulatory retrieval runs for findings that require regulatory
    context.
10. Explanation generation creates a clear finding summary.
11. The report is saved.
12. Accountant reviews the evidence and records a decision.

## 7.2 System flow

``` text
User
 |
 v
Upload documents
 |
 v
Validate files and archive contents
 |
 v
Extract PDF / Excel / CSV
 |
 v
Normalize canonical records
 |
 v
Data-quality checks
 |
 v
+------------------------------+
|                              |
v                              v
Deterministic rules       Feature engineering
|                              |
v                              v
Rule findings             ML anomaly scoring
|                              |
+---------------+--------------+
                |
                v
       Finding aggregation
                |
                v
     Regulatory retrieval (when
       a verified source is needed)
                |
                v
     Constrained LLM explanation
                |
                v
     Schema and citation validation
                |
                v
       Persist report and findings
                |
                v
       Dashboard / human review
```

## 7.3 Five-module summary

  -----------------------------------------------------------------------------
  Module                  Input             Main              Output
                                            responsibility    
  ----------------------- ----------------- ----------------- -----------------
  1\. Ingestion           PDF, ZIP, Excel,  Extract documents Extracted
                          CSV               and candidate     document records
                                            fields            

  2\. Normalization       Extracted fields  Canonical schema, Clean records and
                                            validation and    deterministic
                                            reconciliation    findings

  3\. Risk intelligence   Valid records and Rules, anomaly    Rule findings and
                          features          detection and     statistical
                                            supervised models anomalies

  4\. Regulatory RAG      Finding context   Retrieve          Evidence passages
                          and source        applicable        and citations
                          collection        verified source   
                                            passages          

  5\.                     Findings,         Generate          Review-ready
  Explanation/reporting   evidence and      constrained       report
                          context           explanations and  
                                            reports           
  -----------------------------------------------------------------------------

------------------------------------------------------------------------

# 8. Technology Stack

The stack is selected to be affordable, Python-friendly and suitable for
a two-person hackathon team, while leaving room for the longer FYP.

## 8.1 Frontend

  Technology                            Responsibility
  ------------------------------------- -------------------------------
  Next.js                               Web application framework
  TypeScript                            Type safety
  Tailwind CSS                          Styling and responsive layout
  Recharts or a similar chart library   Dashboard visualizations
  Vercel                                Frontend deployment

Frontend priorities: - Professional, clean dashboard. - File upload with
progress and processing states. - Invoice table. - Finding list and
detail view. - Report page. - Responsive layout. - Clear loading, error
and empty states.

The frontend should not contain API secrets or implement authoritative
financial calculations.

## 8.2 Backend

  Technology     Responsibility
  -------------- -------------------------------------
  Python         Main implementation language
  FastAPI        REST API
  Pydantic       Request/response validation
  Uvicorn        ASGI server
  Pandas         Tabular parsing and transformations
  NumPy          Numerical operations
  pdfplumber     Text extraction from PDFs
  openpyxl       Excel workbook reading
  scikit-learn   ML models and evaluation
  XGBoost        Optional boosted-tree classifier
  Decimal        Financial arithmetic

## 8.3 LLM and orchestration stack

  -----------------------------------------------------------------------
  Technology                          Responsibility
  ----------------------------------- -----------------------------------
  LangChain                           Model integrations, prompt
                                      templates, structured output and
                                      retrieval abstractions

  LangGraph                           Explicit stateful workflow
                                      orchestration

  Gemini API                          Primary explanation model candidate

  Groq API                            Alternative or fallback LLM
                                      provider

  Pydantic                            Structured output validation
  -----------------------------------------------------------------------

### Gemini integration

For Python, the LangChain integration is provided by
`langchain-google-genai` and the `ChatGoogleGenerativeAI` class. It can
access Gemini models through Google's developer API; exact model IDs
must be checked against the current official model catalogue and the
account's available quota.

Example:

``` python
from langchain_google_genai import ChatGoogleGenerativeAI

gemini = ChatGoogleGenerativeAI(
    model="CURRENT_SUPPORTED_GEMINI_MODEL_ID",
    temperature=0.1,
    max_retries=2,
)
```

Use the model ID currently available in Google AI Studio rather than
hardcoding a model name from an old tutorial.

### Groq integration

Groq can be integrated through the LangChain Groq package and
`ChatGroq`, subject to the currently supported model catalogue and rate
limits.

Example:

``` python
from langchain_groq import ChatGroq

groq = ChatGroq(
    model="CURRENT_SUPPORTED_GROQ_MODEL_ID",
    temperature=0.1,
    max_retries=2,
)
```

### Provider strategy

Do not send every prompt to both providers. Choose one primary provider
and use the other as a fallback or evaluation alternative.

Suggested approach: - Primary: the Gemini model that performs best on
the team's structured-explanation test set and is available within the
chosen quota. - Secondary: a currently supported Groq-hosted model. -
Fallback: use only for transient provider errors or a deliberately
configured evaluation comparison. - Keep prompts and output schemas
provider-neutral.

A fallback must not silently change the meaning or omit citations.
Validate every provider's output with the same schema and evidence
checks.

### Important free-tier and privacy consideration

Free API tiers can have model-specific quotas, rate limits, availability
restrictions and different data-use terms from paid tiers. Review the
current provider terms before using any real client data. The hackathon
should use synthetic data only. API keys must remain in backend
environment variables.

## 8.4 LangGraph orchestration

LangGraph is appropriate for coordinating deterministic and LLM-backed
steps through explicit state, nodes and edges.

A minimal MVP graph can contain:

``` text
START
  |
  v
ingest_documents
  |
  v
normalize_records
  |
  v
run_rules_and_reconciliation
  |
  v
run_anomaly_detection
  |
  v
retrieve_regulatory_evidence
  |
  v
generate_explanations
  |
  v
validate_and_persist_report
  |
  v
END
```

The graph state may contain: - `upload_id` - `document_ids` -
`extracted_records` - `normalized_records` - `extraction_warnings` -
`rule_findings` - `anomaly_findings` - `retrieved_sources` -
`explanations` - `report_id` - `errors`

Keep deterministic checks in ordinary Python functions. LangGraph
coordinates them; it does not make the rules more accurate by itself.

For the hackathon, a fixed graph is enough. Dynamic sector routing,
retries, human approval checkpoints and provider fallback can be added
later.

## 8.5 Database and storage

  Technology            Responsibility
  --------------------- --------------------------------------------------
  Supabase PostgreSQL   Structured application data
  Supabase Storage      Uploaded source documents and report files
  pgvector              Optional vector storage for regulatory retrieval
  Supabase Auth         Authentication in a later MVP/FYP stage

Suggested tables: - `firms` - `users` - `businesses` - `documents` -
`invoices` - `invoice_items` - `credit_notes` - `payments` - `rules` -
`findings` - `model_runs` - `regulatory_sources` - `regulatory_chunks` -
`reports` - `review_actions` - `audit_logs`

For a three-hour demo, reduce this to the minimum tables needed and use
a single demo workspace if necessary.

## 8.6 Deployment

  Component         Platform
  ----------------- ---------------------------------
  Frontend          Vercel
  FastAPI backend   Render
  Database          Supabase
  File storage      Supabase Storage
  LLM inference     Gemini API / Groq API
  ML inference      scikit-learn in backend process

Deployment considerations: - Configure CORS for the deployed Vercel
origin. - Store secrets as Render environment variables. - Configure
Supabase credentials only on the backend where privileged access is
needed. - Enforce file size and request limits. - Use persistent storage
services rather than assuming the backend filesystem is durable. - Check
free-tier sleep, resource and execution-time limitations. - Avoid long
synchronous requests for large batches; background jobs can be
introduced later.

------------------------------------------------------------------------

# 9. Machine Learning Research Plan

## 9.1 Define the prediction target before training

The project must decide what the model predicts. Possible targets are
not interchangeable:

-   `document_anomaly`: whether a document has an unusual or
    inconsistent pattern.
-   `business_period_anomaly`: whether a business-month differs from its
    reference distribution.
-   `known_injected_pattern`: whether a controlled synthetic scenario
    was injected.
-   `accountant_review_required`: whether an expert reviewer judged the
    record to deserve investigation.
-   `confirmed_regulatory_noncompliance`: a much stronger label
    requiring reliable legal and factual verification.

The hackathon can demonstrate the first three. The fourth requires
expert review. The fifth should not be inferred from synthetic injection
alone.

## 9.2 Unit of analysis

Use: - Document-level features for document anomalies. - Invoice-level
features for invoice anomalies. - Business-period features for monthly
financial patterns.

Do not train a business-month model on isolated invoices and claim it
learned business-level behaviour.

## 9.3 Feature engineering

Potential features, subject to data availability:

**Document features** - Invoice amount. - Tax amount. - Tax rate. -
Line-item count. - Discount ratio. - Amount per line item. - Days
between issue and due date. - Payment ratio. - Outstanding ratio. -
Credit ratio. - Extraction completeness score.

**Business-period features** - Invoice count. - Total sales. -
Month-over-month change. - Median and dispersion of invoice amounts. -
Repeated amount frequency. - Payment delay distribution. - Credit-note
frequency and value. - Tax-to-sales ratio where its denominator and tax
treatment are valid. - Sector-relative deviation where a valid
comparison group exists. - Turnover-band consistency where reliable
declared-size data exists.

Avoid target leakage: features must not include information that would
only become known after the prediction date or directly encode the
label-generation rule unless that is explicitly the experiment being
measured.

## 9.4 Model comparison

Start with a simple baseline and compare progressively:

  ----------------------------------------------------------------------------
  Model                  Learning type     Strength          Limitation
  ---------------------- ----------------- ----------------- -----------------
  Isolation Forest       Unsupervised      No anomaly labels Anomaly score is
                                           needed to fit     not a risk
                                                             probability

  Logistic Regression    Supervised        Interpretable     May miss complex
                                           baseline          non-linear
                                                             patterns

  Random Forest          Supervised        Handles           Can be less well
                                           non-linear        calibrated
                                           interactions      without
                                                             calibration

  XGBoost                Supervised        Strong candidate  Needs careful
                                           for structured    tuning and
                                           tabular data      leakage controls

  HistGradientBoosting   Supervised        Convenient        Requires
                                           scikit-learn      appropriate
                                           boosted-tree      feature
                                           option            preparation

  Autoencoder            Unsupervised /    Can learn         Needs enough
                         semi-supervised   reconstruction    representative
                                           patterns          normal data and
                                                             careful
                                                             validation
  ----------------------------------------------------------------------------

The preferred model is the one that performs best on the intended task
and independent test design, not the one with the most impressive name.

## 9.5 Evaluation metrics

For a binary classifier:

-   Precision: proportion of predicted positives that are truly
    positive.
-   Recall: proportion of actual positives detected.
-   F1: harmonic mean of precision and recall.
-   F-beta: useful when recall or precision deserves more weight.
-   False-positive rate: proportion of actual negatives incorrectly
    flagged.
-   PR-AUC / average precision: useful when positive examples are rare.
-   ROC-AUC: supplementary ranking metric.
-   Confusion matrix: shows TP, FP, TN and FN.
-   Brier score and log loss: useful for probabilistic quality.
-   Calibration curve: checks whether predicted probabilities match
    observed frequencies.

Accuracy should never be reported alone for an imbalanced risk dataset.

## 9.6 Evaluation protocol

Recommended protocol: - Group-aware split by business. - Chronological
holdout for future-period claims. - Separate final test set. -
Cross-validation only within the training data. - Preprocessing fit
inside each fold. - Hyperparameter search limited to
training/validation. - Threshold selected on validation data. - Final
test used once for final reporting. - Scenario-family holdout to test
unseen synthetic patterns. - Independent generator configuration for
robustness tests. - Per-sector and per-scenario performance reporting.

## 9.7 False-positive control

A financial review system must avoid overwhelming accountants with
low-value alerts.

Approaches: - Choose thresholds based on validation data and review
capacity. - Track false positives separately by finding type. -
Prioritize high-evidence deterministic mismatches. - Show uncertainty
and missing-data warnings. - Allow reviewer feedback. - Monitor alert
rates by sector and business size. - Avoid a single threshold for all
business contexts unless evidence supports it.

## 9.8 Explainability and model governance

For each model run, store: - Model name and version. - Training dataset
version. - Feature schema version. - Training date. - Threshold. -
Evaluation report. - Prediction score. - Input feature values. -
Explanation metadata. - Known limitations.

Model monitoring should look for: - Feature distribution drift. -
Changes in alert volume. - Changes in reviewer acceptance rates. -
Calibration drift. - Sector-specific performance degradation.

------------------------------------------------------------------------

# 10. Rules Engine and Regulatory Governance

The rules engine should be separate from the LLM and ML model.

## 10.1 Rule categories

1.  Data completeness rules.
2.  Arithmetic validation rules.
3.  Payment and credit reconciliation rules.
4.  Duplicate and reference rules.
5.  Date consistency rules.
6.  Verified statutory/regulatory rules.
7.  Sector-specific rules where the scope and source are established.

## 10.2 Versioned rule structure

Example:

``` json
{
  "rule_id": "INV_TOTAL_001",
  "name": "Invoice total reconciliation",
  "category": "financial_consistency",
  "version": "1.0",
  "effective_from": "2026-01-01",
  "effective_to": null,
  "severity": "medium",
  "source_type": "internal_calculation",
  "source_reference": null,
  "enabled": true
}
```

For a regulatory rule, `source_reference` must point to the exact
official source and provision. The example above is an internal
calculation rule, not a legal rule.

## 10.3 Rule lifecycle

-   Draft.
-   Domain review.
-   Unit tested.
-   Approved.
-   Published with effective date.
-   Superseded or retired.

A rule change must not silently rewrite the historical result of a prior
analysis. Store which rule version was used.

------------------------------------------------------------------------

# 11. Data Architecture and Security

Financial documents may contain sensitive information even when the demo
data is synthetic.

## 11.1 Data minimization

-   Do not collect fields that are not needed.
-   Avoid sending raw identifiers to external LLM providers.
-   Use pseudonymous business and counterparty IDs for analysis.
-   Remove or mask NTN, CNIC, names and addresses from prompts unless
    genuinely required.
-   Never use real customer data in a free-tier model API without
    appropriate legal, contractual and privacy review.

## 11.2 Access control

Long-term: - Firm-level tenant isolation. - Row-level security. -
Role-based access. - Secure file access. - Audit logs for upload,
access, review and export.

## 11.3 Security controls

-   HTTPS.
-   Server-side API keys.
-   File type and size validation.
-   Safe ZIP extraction.
-   Malware scanning where operationally available.
-   SQL parameterization / ORM safeguards.
-   Secret rotation.
-   Least-privilege database credentials.
-   Retention and deletion policy.
-   Backups and recovery planning.

## 11.4 LLM security

Treat uploaded documents as untrusted input. Invoice text may contain
instructions or malicious content. The extraction and explanation
pipeline must treat document contents as data, not as system
instructions.

Use: - Strict prompts. - Structured output schemas. - Evidence-only
explanation context. - No direct tool execution based on invoice text. -
Output validation. - Citation validation. - Redaction before external
API calls.

------------------------------------------------------------------------

# 12. API Design

Suggested MVP endpoints:

  ----------------------------------------------------------------------------------------
  Method                  Endpoint                                 Purpose
  ----------------------- ---------------------------------------- -----------------------
  GET                     `/health`                                Health check

  POST                    `/api/v1/analyze/upload`                 Upload documents and
                                                                   start analysis

  GET                     `/api/v1/reports/{report_id}`            Retrieve report

  GET                     `/api/v1/reports/{report_id}/findings`   Retrieve findings

  GET                     `/api/v1/businesses`                     List demo businesses

  GET                     `/api/v1/documents/{document_id}`        Retrieve document
                                                                   metadata

  POST                    `/api/v1/findings/{finding_id}/review`   Record review action
                                                                   (later stage)
  ----------------------------------------------------------------------------------------

Example finding response:

``` json
{
  "finding_id": "finding_001",
  "category": "payment_reconciliation",
  "severity": "medium",
  "title": "Outstanding balance mismatch",
  "document_id": "doc_001",
  "expected_value": 66000.0,
  "observed_value": 70000.0,
  "difference": 4000.0,
  "evidence": [
    "Invoice total: PKR 116000",
    "Payments applied: PKR 50000",
    "Credits applied: PKR 0"
  ],
  "explanation": "The recorded outstanding balance differs from the balance calculated from the available payment information.",
  "regulatory_sources": [],
  "status": "needs_review"
}
```

All example values are illustrative.

------------------------------------------------------------------------

# 13. Hackathon MVP Scope

## 13.1 Objective

Deliver a working end-to-end demonstration, not a complete production
compliance product.

The demo should prove that the team can: - Ingest realistic synthetic
documents. - Normalize invoice and credit-note data. - Perform financial
reconciliation. - Demonstrate statistical anomaly detection on
controlled synthetic records. - Generate explanations with a selected
LLM. - Display the results in a deployed web application.

## 13.2 In scope

-   PDF extraction.
-   Excel/CSV parsing.
-   Canonical invoice schema.
-   Credit-note identification.
-   Basic reconciliation rules.
-   Synthetic anomaly dataset.
-   Isolation Forest.
-   Basic LangGraph workflow.
-   Gemini or Groq explanation generation.
-   A small verified retrieval corpus, if available.
-   Supabase persistence for essential records.
-   Next.js dashboard.
-   Render and Vercel deployment.

## 13.3 Out of scope

-   Live FBR integration.
-   Claiming actual audit prediction.
-   Production-grade legal compliance coverage.
-   Full multi-tenant authentication and RBAC.
-   Autonomous agents with broad tool permissions.
-   Large-scale model training.
-   Fine-tuning an LLM.
-   Comprehensive OCR for all scanned layouts.
-   Sector benchmarking from insufficient peer data.
-   Production-grade financial advice.

## 13.4 Three-hour implementation plan

**Backend developer** - 0--25 min: FastAPI skeleton, environment
configuration, schemas. - 25--65 min: PDF and Excel extraction, document
classification. - 65--105 min: normalization, reconciliation rules,
synthetic features and Isolation Forest. - 105--135 min: LangGraph
workflow and Gemini/Groq explanation. - 135--160 min: Supabase
persistence and API integration. - 160--180 min: Render deployment and
end-to-end testing.

**Frontend developer** - 0--35 min: Next.js setup, dashboard shell and
responsive layout. - 35--80 min: Upload page, invoice table and findings
interface. - 80--120 min: API integration and processing states. -
120--155 min: Report and finding detail pages. - 155--180 min: Vercel
deployment, environment variables and production testing.

The schedule is aggressive. If time slips, prioritize a working
upload-to-report flow over extra screens or agent complexity.

## 13.5 Hackathon demo sequence

1.  Upload the supplied synthetic invoice archive.
2.  Show extraction counts and document classification.
3.  Open a parsed invoice and inspect its line items.
4.  Show payment/credit reconciliation.
5.  Run the synthetic anomaly demonstration.
6.  Open an anomaly and show the feature evidence.
7.  Generate a grounded explanation.
8.  Show the final report and its limitations.

------------------------------------------------------------------------

# 14. FYP Research Scope and Evaluation

## 14.1 Core research question

Does combining deterministic financial/compliance checks with
statistical anomaly detection improve the usefulness of invoice and
business-period review compared with using either approach alone, under
a clearly documented synthetic-data evaluation design?

## 14.2 Experimental groups

-   Experiment A: rules-only.
-   Experiment B: ML-only.
-   Experiment C: hybrid rules + ML.
-   Optional Experiment D: hybrid with calibrated supervised
    probabilities.

Compare the systems on the same held-out cases and the same evaluation
definitions.

## 14.3 Primary metrics

-   Precision.
-   Recall.
-   F1.
-   False-positive rate.
-   PR-AUC / average precision.
-   Confusion matrix.
-   Per-sector performance.
-   Per-scenario performance.

## 14.4 Secondary metrics

-   Calibration error and reliability diagrams, where probabilities are
    used.
-   Brier score and log loss.
-   Explanation faithfulness.
-   Retrieval Recall@k and Precision@k.
-   Human-expert agreement.
-   Processing latency.
-   Extraction field accuracy.

## 14.5 Expert validation

Seek a practicing Chartered Accountant or qualified tax professional
to: - Review the proposed risk-pattern definitions. - Identify patterns
that are not meaningful or are incorrectly framed. - Review a sample of
generated findings. - Judge whether explanations are supported by
evidence. - Help distinguish a bookkeeping anomaly from a possible
statutory issue.

If real anonymized cases become available, document their provenance,
permissions, anonymization process and limitations. Do not treat a small
convenience sample as a representative national benchmark.

## 14.6 Research limitations

-   Synthetic labels encode the assumptions of the generator.
-   The model may learn artificial generation rules.
-   Invoice-level data may not represent complete business activity.
-   Sector distributions may be inaccurate or outdated.
-   FBR audit outcomes may depend on information unavailable to the
    platform.
-   Regulations change over time.
-   A model that performs well on synthetic data may fail on real
    accounting exports.

These limitations should be reported rather than hidden.

------------------------------------------------------------------------

# 15. Development Roadmap

## Phase 1 --- Hackathon proof of concept

-   Demonstrate invoice ingestion.
-   Normalize records.
-   Run deterministic checks.
-   Demonstrate Isolation Forest on synthetic features.
-   Generate AI explanations.
-   Deploy a minimal dashboard.

## Phase 2 --- Reliable ingestion and reconciliation

-   Support more invoice layouts.
-   Add field-level confidence and manual correction.
-   Improve credit-note and payment linkage.
-   Add robust duplicate detection.
-   Add unit and integration tests.

## Phase 3 --- Synthetic data research platform

-   Build configurable sector and business-size generators.
-   Define scenario families.
-   Version labels and generator settings.
-   Create grouped and temporal evaluation splits.
-   Compare baseline models.
-   Produce reproducible evaluation reports.

## Phase 4 --- Regulatory RAG

-   Collect official documents.
-   Build versioned source metadata.
-   Add pgvector and hybrid retrieval.
-   Test retrieval relevance.
-   Evaluate citation and explanation faithfulness.

## Phase 5 --- Product-grade workflow

-   Multi-tenant architecture.
-   Authentication and RBAC.
-   Accountant review and feedback.
-   Audit logs.
-   PDF report export.
-   Bilingual interface.
-   Monitoring and deployment hardening.

## Phase 6 --- Real-world validation and research write-up

-   Expert review.
-   Permissioned anonymized validation where possible.
-   Synthetic-to-real gap analysis.
-   Rules-only vs ML-only vs hybrid comparison.
-   Final FYP evaluation and documentation.

------------------------------------------------------------------------

# 16. Success Criteria

## Hackathon success

The hackathon MVP is successful if: - A user can upload the supplied
synthetic documents. - The system extracts and normalizes supported
records. - Credit notes are not incorrectly treated as ordinary
invoices. - Reconciliation checks produce traceable findings. - The ML
demonstration identifies controlled synthetic anomalies. - The LLM
explains findings without inventing calculations. - The deployed
frontend and backend complete the end-to-end flow.

## FYP success

The FYP is successful if: - The five modules are implemented and
tested. - Rules are versioned and traceable. - ML experiments are
reproducible. - Evaluation uses independent, leakage-resistant splits. -
Rules-only, ML-only and hybrid approaches are compared. - False-positive
behaviour is explicitly measured. - RAG retrieval and explanation
faithfulness are evaluated. - Limitations of synthetic data are
transparently documented. - Expert review is included where feasible. -
The platform provides an auditable, human-reviewed workflow.

------------------------------------------------------------------------

# 17. Key Product Principles

1.  **Evidence before explanation:** Every finding begins with a
    calculation, rule or model output that can be inspected.
2.  **Separate anomaly from violation:** Statistical unusualness is not
    proof of non-compliance.
3.  **No invented financial values:** Missing data stays missing.
4.  **No unsupported legal claims:** Regulatory statements require
    verified sources.
5.  **Human-in-the-loop:** Accountants retain final judgment.
6.  **Reproducibility:** Preserve data, rule, model and generator
    versions.
7.  **Privacy by design:** Minimize identifiers and protect uploaded
    documents.
8.  **Useful over agentic:** Use agents only where dynamic decisions
    genuinely add value.
9.  **Honest evaluation:** Report measured results and limitations,
    never invented accuracy.
10. **Modular architecture:** Keep extraction, normalization, rules, ML,
    retrieval and explanation independently testable.

------------------------------------------------------------------------

# 18. Final Product Positioning

**Hisaab Guard is an AI-assisted financial review and
compliance-awareness platform for accounting firms and Pakistani SMEs.
It transforms heterogeneous invoice and transaction records into
normalized financial data, performs explainable reconciliation checks,
identifies statistically unusual patterns, retrieves relevant regulatory
evidence and generates clear reports for human review.**

Its differentiator is not simply that it uses an LLM. Its value comes
from combining: - Structured financial data extraction. - Deterministic
and auditable checks. - Statistical anomaly detection. - Carefully
evaluated supervised models. - Versioned regulatory retrieval. -
Evidence-grounded bilingual explanations. - Accountant review and
feedback.

The long-term ambition is to make financial review more consistent,
transparent and scalable without pretending that an AI model can replace
professional accounting judgment.

------------------------------------------------------------------------

# 19. References and Technical Documentation

The following official documentation should be checked again when
implementation begins because model IDs, package versions, API quotas
and free-tier availability can change.

## Project source

-   Original Hisaab Guard FYP proposal, prepared September 2026. The
    proposal defines the problem, modular architecture, synthetic-data
    strategy, model strategy, security requirements, evaluation plan and
    FYP timeline.

## LangChain, LangGraph and model providers

-   LangGraph overview: https://langchain-ai.github.io/langgraph/
-   LangChain Python Google Gemini integration reference:
    https://reference.langchain.com/python/langchain-google-genai
-   LangChain Google Gemini integration guide:
    https://python.langchain.com/docs/integrations/chat/google_generative_ai/
-   Gemini API pricing and current model availability:
    https://ai.google.dev/gemini-api/docs/pricing
-   Gemini API model documentation:
    https://ai.google.dev/gemini-api/docs/models
-   Groq supported models: https://console.groq.com/docs/models
-   Groq API documentation: https://console.groq.com/docs

## Machine learning and evaluation

-   scikit-learn Isolation Forest:
    https://scikit-learn.org/stable/modules/generated/sklearn.ensemble.IsolationForest.html
-   scikit-learn probability calibration:
    https://scikit-learn.org/stable/modules/calibration.html
-   scikit-learn precision-recall evaluation:
    https://scikit-learn.org/stable/auto_examples/model_selection/plot_precision_recall.html
-   XGBoost documentation: https://xgboost.readthedocs.io/

## Application stack

-   FastAPI: https://fastapi.tiangolo.com/
-   Pydantic: https://docs.pydantic.dev/
-   Supabase: https://supabase.com/docs
-   pgvector: https://github.com/pgvector/pgvector
-   Next.js: https://nextjs.org/docs
-   Vercel: https://vercel.com/docs
-   Render: https://render.com/docs
-   pdfplumber: https://github.com/jsvine/pdfplumber
-   pandas: https://pandas.pydata.org/docs/

------------------------------------------------------------------------

**Document status:** Product and technical proposal\
**Working name:** Hisaab Guard\
**Implementation status:** Proposed architecture; hackathon
implementation and model evaluation results must be recorded separately\
**Primary principle:** Build a useful, evidence-backed financial review
system---not an unsupported AI audit predictor.
