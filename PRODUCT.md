# Product

<!-- impeccable:product-schema 1 -->

## Platform

web

## Users

- **Primary buyer:** accounting and tax-consultancy firms in Pakistan that handle compliance and bookkeeping for several SME clients.
- **Primary daily users:** accountants and bookkeepers in those firms, reviewing a client's invoices, credit notes, payments and sales workbooks before filing or month-end close. They work at a desk, in dense spreadsheets, and need to know exactly which row or page is wrong.
- **Secondary:** SME owners and finance managers reading the report their accountant shares; they need plain language.

## Product Purpose

Financeify reviews a client's sales records (PDF invoices and credit notes, Excel/CSV sales ledgers and input-tax sheets) and produces a written review report: what was read, which deterministic checks ran, which items need review and exactly where (file, sheet, row or page), what could not be checked and why, and what to do next. Success is an accountant finding the real problems in minutes instead of re-adding a workbook by hand, and trusting every figure because it traces to the source.

## Positioning

Rules decide, statistics highlight, AI explains, the accountant judges. Every flag comes from a versioned deterministic check or a clearly labelled statistical signal and points to the source row; the AI only writes summaries of results that already exist, and its output is rejected if it adds a number or a verdict. It is a review assistant for accountants, not an FBR product, not a fraud detector and not an audit predictor.

## Operating Context

- Inputs: text PDFs in the supported invoice layout, ZIPs of them, Excel/CSV workbooks with several sheets and several businesses (e.g. a `business_id` column), monthly input-tax sheets. Scanned PDFs are marked for manual review (no OCR yet).
- Uploads are processed in the background; the user watches real progress and opens the report.
- Firms work per client business; each user's workspace is private (row-level security).

## Capabilities and Constraints

- 13 deterministic checks (ruleset-1.1.0): required fields, line/subtotal/tax/total arithmetic, payments and balances, credit-note linking and limits, duplicates, dates, currency, input-tax spike and input-vs-output tax.
- Statistical anomaly signals (Isolation Forest, trained on synthetic data only; needs at least 5 invoices per business-month).
- Written report (deterministic) plus validated AI summary (Gemini, Groq fallback); review workflow with append-only history.
- Money is exact decimal; missing values stay missing, never zero.
- Not built yet: regulatory citations (RAG), Urdu explanations, report PDF export, OCR, job cancel.
- Brand name shown to users: **Financeify**. "Hisaab Guard" is the internal/project name in docs and the API.

## Brand Commitments

- Name: Financeify.
- Never claim FBR affiliation, fraud detection, audit prediction or legal conclusions.
- Product visual language is recorded in DESIGN.md (calm enterprise financial workspace); the landing page extends it rather than starting a separate marketing look (user decision, 2026-12-10).

## Evidence on Hand

- The real product running on synthetic data: `apps/api/tests/fixtures/synthetic-invoice-demo.xlsx` (3 fictional businesses, planted cases) and `invoice-pdfs/` (30 synthetic PDFs).
- Benchmark: the workbook's own "Test cases" sheet, 5 of 5 expected outcomes with no false positives (automated test).
- **No customers, pilots, testimonials, logos or real-world accuracy figures exist.** Do not invent any. ML metrics are synthetic-only.

## Product Principles

1. Every flag is traceable to a source row or page and a versioned rule.
2. Show what was not checked as prominently as what was.
3. Missing data stays missing; nothing is guessed to make a report look complete.
4. AI explains existing results; it never decides, calculates or cites law it has not been given.
5. The accountant stays in control: findings are review prompts with a recorded decision.

## Accessibility & Inclusion

English first; Urdu planned (mixed-direction text must render correctly). Status is never communicated by colour alone.
