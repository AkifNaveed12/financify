---
version: 1
slug: "apps-web-app-page-tsx"
primary_target: "apps/web/app/page.tsx"
related_targets: ["apps/web/app/sample-report/page.tsx"]
---

# Landing page (/) and public sample report (/sample-report)

Scope: Persuade. Audience: partners and accountants at Pakistani accounting / tax firms deciding whether this is worth trying. Action: Try a sample report (public, no sign-up); secondary: Sign up free. Proof: only the real product on the synthetic demo workbook, labelled synthetic. No customers, logos, testimonials or accuracy claims exist.

## Direction contract

THESIS: The page is the client's own sales ledger, already reviewed. It refuses the category default of a claim headline over a screenshot and three feature cards: the proof is rows and margin notes, not adjectives.

OWN-WORLD: DESIGN.md unchanged. Neutral-50 ground, white ledger sheet with hairline line borders, row numbers and figures in IBM Plex Mono tabular, Inter for prose. Margin notes are the voice: amber (warning) notes for caught items, teal notes for confirmations, a thin leader line from note to row. Excel-like sheet tabs switch sheets. Brand-600 only on the primary action. No gradients, glass or icon tiles.

STORY: The visitor sees real rows, sees row 25 caught with the exact PKR 500, sees row 11's repeated price correctly left alone and row 14's input-tax spike, sees what could not be checked, understands the boundaries (not FBR, no fraud verdicts, AI never adds numbers), then opens the full sample report or signs up.

FIRST VIEWPORT: Masthead strip: wordmark left; Sign in and the primary "Try a sample report" button right. Below, a one-line headline at display scale, left, "Every flag points to its row.", one sentence under it. The ledger starts inside the fold: Sales invoices sheet, rows 21-27 (DEMO-02), row 25 tinted amber, its margin note in a right gutter joined by a leader line; tabs above the sheet for Sales invoices / Monthly input tax / Not checked.

FORM: Annotated ledger, list position 4 of 7; seed:afa03aa31b0a6f41. Signature interaction: hovering or focusing a margin note highlights its row and the row highlights its note; tabs switch sheets in place. Motion: one load moment, the leader line draws from note to row (ease-out, skipped under reduced motion).

FINISH: unreviewed and undocumented is unfinished; this build ends with the finish review, the verdict, DESIGN.md, and every shipping raster carrying its provenance
