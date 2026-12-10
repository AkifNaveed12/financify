# Financeify — Product UI/UX & Frontend Design System

**Document:** `design.md`  
**Design system version:** 1.0.0  
**Product context:** Financeify — financial review, invoice intelligence and accountant workflow interface  
**Engineering context:** Hisaab Guard system architecture  
**Status:** Proposed design specification for implementation  
**Frontend:** Next.js App Router, TypeScript, Tailwind CSS  
**Charting:** Recharts or an equivalent React charting library  
**Design approach:** Enterprise fintech operations console / financial review workspace  
**Primary font:** Inter  
**Numeric font:** IBM Plex Mono (tabular figures for financial values and identifiers)  
**Design owner:** Frontend team, with API and domain semantics reviewed by backend owner

---

# 0. Purpose and design direction

This document defines the shared visual language, interaction patterns, component standards, design tokens, page layouts and frontend implementation rules for Financeify.

The objective is not to make a generic SaaS dashboard with a few charts and cards. Financeify is a financial review workspace used by accountants, analysts and business owners to inspect documents, reconcile financial records, investigate findings and prepare reports. The interface must communicate accuracy, calmness, traceability and professional trust.

The UI should feel like a serious B2B financial operations product: dense enough for professional work, but never visually crowded; modern without decorative effects; data-rich without becoming spreadsheet-like everywhere.

## 0.1 Product naming assumption

This document uses **Financeify** as the user-facing product/brand name. The existing engineering specifications refer to the platform as **Hisaab Guard**. The implementation team should confirm whether Financeify is the final product name, a client-facing brand, or a separate product before changing repository names, API identifiers, database names or deployment resources.

The design tokens and UI patterns are independent of that naming decision.

## 0.2 Design principles

1. **Evidence over decoration.** Every chart, metric, status and finding must represent real backend data or an explicitly designed empty state.
2. **Financial clarity.** Currency, dates, signs, decimal precision and totals must be easy to inspect.
3. **Trust through restraint.** Use neutral surfaces, clear typography and controlled accent colors. Avoid gradients, glassmorphism, neon colors and decorative motion.
4. **Progressive disclosure.** Show the most important result first; expose calculations, source references and technical metadata when the user needs them.
5. **Operational consistency.** The same status, severity, table, filter and review patterns must behave consistently across pages.
6. **Human judgment remains central.** Findings are review prompts, not automatic verdicts. UI language must not imply fraud or legal non-compliance from an anomaly.
7. **Accessible by default.** Color is never the only carrier of meaning. Keyboard navigation, focus visibility and readable contrast are mandatory.
8. **Responsive, not merely shrinkable.** Dense desktop tables must become usable mobile list/detail patterns rather than tiny compressed tables.
9. **Real states only.** Loading, empty, partial, failed and completed states must be distinct. Never invent counts, progress percentages, sample findings or financial totals.
10. **Reusable, not over-abstracted.** Shared components should encode repeated product patterns, not hide page-specific semantics behind dozens of props.

## 0.3 Design goals

- A professional financial dashboard that supports daily review work.
- A consistent navigation model across firms and their client businesses.
- Fast access to upload, invoices, findings and reports.
- Highly legible financial tables and detail views.
- Clear distinction between data-quality, reconciliation, statistical anomaly and regulatory findings.
- Evidence-first finding details with source-document traceability.
- Reusable components that can be maintained by a small frontend team.
- A coherent design system that can be implemented using Tailwind and React components.

## 0.4 What the interface must never imply

Financeify must not visually suggest that:

- It is an official FBR portal or government-certified system.
- A statistical anomaly proves fraud.
- A deterministic mismatch automatically establishes a statutory violation.
- The platform predicts whether a business will be audited.
- An LLM explanation is a professional legal or accounting determination.
- An incomplete upload represents a complete business ledger.
- An empty chart means zero activity when data is unavailable.
- A model score is a probability unless it is genuinely calibrated and the API explicitly defines it as such.

Use precise labels such as **Needs review**, **Unusual pattern**, **Reconciliation mismatch**, **Source not verified** and **Insufficient data**.

---

# 1. Recommended product template

## 1.1 Selected template: Enterprise Financial Review Workspace

Use a **B2B fintech operations console** pattern with an accounting review workflow. Do not copy the look of a consumer banking app, crypto exchange, generic CRM, or marketing analytics dashboard.

The interface should combine:

- A persistent left navigation rail/sidebar.
- A compact top application bar.
- A firm/business context selector.
- A clear page title and contextual actions.
- A restrained content grid.
- Data tables as first-class components.
- Right-side detail panels or dedicated detail pages for evidence.
- A consistent review queue.
- A dashboard focused on workload and review status, not vanity metrics.

## 1.2 Why this template fits

Financeify users need to:

- Move between multiple managed businesses.
- Upload heterogeneous financial documents.
- Check whether records were extracted successfully.
- Review invoices, payments and credit notes.
- Prioritize findings and inspect their evidence.
- Understand which results are deterministic versus statistical.
- Export or share a review report.
- Record professional review decisions.

A conventional dashboard full of KPI cards and decorative charts is not enough. The primary interaction is **reviewing records and resolving exceptions**, so tables, filters, evidence panels and workflow states should receive more design attention than charts.

## 1.3 Visual character

| Attribute | Direction |
|---|---|
| Overall tone | Professional, calm, precise, trustworthy |
| Density | Medium-dense desktop workspace |
| Surface style | Flat white and very light neutral surfaces |
| Borders | Subtle neutral borders; avoid heavy outlines |
| Corners | Consistent modest rounding |
| Shadows | Minimal, reserved for overlays and elevated surfaces |
| Primary accent | Deep professional blue |
| Secondary accent | Restrained teal |
| Typography | Inter for interface; tabular numeric treatment for money |
| Charts | Simple, labeled, low-ink visualizations |
| Motion | Short, purposeful transitions only |
| Iconography | Consistent Lucide-style outline icons |
| Decoration | No gradients, no glassmorphism, no ornamental blobs |

## 1.4 Design references by pattern, not imitation

Use familiar enterprise-product patterns:

- Accounting software: dense tables, clear financial formatting, reconciliation workflows.
- Enterprise operations software: navigation hierarchy, filters, status visibility and audit trails.
- Modern fintech: restrained color, strong typography and careful number presentation.
- Data products: clear chart axes, source context and honest empty states.

Do not reproduce another product's proprietary visual identity or screen layout pixel-for-pixel.

---

# 2. Design foundations

## 2.1 Grid and application frame

Desktop application frame:

```text
┌──────────────────────────────────────────────────────────────────────┐
│ Sidebar │ Top bar: workspace / business / search / help / profile    │
│         ├────────────────────────────────────────────────────────────┤
│         │ Breadcrumbs                                                │
│         │ Page title + description + primary action                  │
│         │                                                            │
│         │ Main content                                               │
│         │                                                            │
│         │ Tables / cards / charts / detail panels                    │
│         │                                                            │
└──────────────────────────────────────────────────────────────────────┘
```

Recommended desktop measurements:

- Sidebar expanded: `248px`.
- Sidebar collapsed: `72px`.
- Topbar height: `64px`.
- Main content max width: `1440px` for dashboard-style pages.
- Main content horizontal padding: `32px` on wide desktop.
- Main content vertical spacing: `24px` to `32px`.
- Content grid: 12 columns on wide screens.
- Standard gap: `24px`.
- Dense table content may use the full available width.

Do not force every page into a narrow centered container. Invoice and findings tables need horizontal room.

## 2.2 Responsive breakpoints

Use these as the design-system breakpoints. Tailwind's defaults can be retained if the team adopts them consistently; these values are the intended design behavior.

| Token | Width | Layout behavior |
|---|---:|---|
| `xs` | `360px` | Small mobile baseline |
| `sm` | `640px` | Larger phone / compact layout |
| `md` | `768px` | Tablet layout |
| `lg` | `1024px` | Compact desktop; sidebar may collapse |
| `xl` | `1280px` | Standard desktop workspace |
| `2xl` | `1536px` | Wide desktop; content max width applies |

Responsive rules:

- Below `768px`, replace the persistent sidebar with a drawer or mobile navigation.
- Below `640px`, stack metric cards and page actions; keep one clear primary action.
- Tables should switch to compact row cards or a deliberate horizontally scrollable table with pinned key columns.
- Filters should move into a filter drawer or popover; do not squeeze all controls into one row.
- Finding detail should become a single-column evidence-first page.
- Charts must retain readable labels; do not render tiny legends or unreadable axis text.
- Avoid hover-only interactions on touch screens.

---

# 3. Color system

## 3.1 Color strategy

Use a neutral-first palette with one strong primary action color and a restrained teal accent.

- **Primary blue** communicates action, navigation and selected states.
- **Teal** is a supporting accent for selected positive or informational contexts, not a universal success color.
- **Neutral slate** carries most of the UI.
- **Semantic colors** communicate success, warning, danger and information.
- **White/light surfaces** keep financial tables readable.

Do not use color as a substitute for labels or icons. Every semantic status must include text.

## 3.2 Brand palette

| Token | Hex | Usage |
|---|---|---|
| `brand-950` | `#10213A` | Deep brand/nav emphasis |
| `brand-900` | `#142C4E` | Strong brand surface, dark navigation detail |
| `brand-800` | `#193B66` | Hover/dark brand |
| `brand-700` | `#1D4F91` | Strong interactive blue |
| `brand-600` | `#245FB3` | Primary action |
| `brand-500` | `#3478D4` | Focused accent / chart series |
| `brand-100` | `#EAF2FC` | Selected backgrounds |
| `brand-50` | `#F4F8FE` | Very light brand surface |

Primary button default: `brand-600`.  
Primary button hover: `brand-700`.  
Primary button pressed: `brand-800`.  
Selected navigation background: `brand-50`, with text/icon `brand-700`.

## 3.3 Teal accent palette

| Token | Hex | Usage |
|---|---|---|
| `teal-800` | `#115E59` | Dark teal text |
| `teal-700` | `#0F766E` | Accent / selected data series |
| `teal-600` | `#0D9488` | Secondary accent |
| `teal-100` | `#CCFBF1` | Soft teal surface |
| `teal-50` | `#F0FDFA` | Very light teal surface |

Use teal sparingly for secondary emphasis, positive trends or selected chart series. Do not make every button teal.

## 3.4 Neutral palette

| Token | Hex | Usage |
|---|---|---|
| `neutral-950` | `#101828` | Main text |
| `neutral-900` | `#1D2939` | Strong text |
| `neutral-800` | `#344054` | Secondary heading |
| `neutral-700` | `#475467` | Body text |
| `neutral-600` | `#667085` | Secondary text |
| `neutral-500` | `#98A2B3` | Muted text / icons |
| `neutral-400` | `#BFC6D0` | Disabled borders |
| `neutral-300` | `#D0D5DD` | Default borders |
| `neutral-200` | `#EAECF0` | Dividers |
| `neutral-100` | `#F2F4F7` | Subtle surface |
| `neutral-50` | `#F8FAFC` | App background |
| `white` | `#FFFFFF` | Cards and primary surfaces |

Use `neutral-950` or `neutral-900` for primary text. Do not use `neutral-400` for normal body copy.

## 3.5 Semantic status palettes

### Success

| Token | Hex | Usage |
|---|---|---|
| `success-800` | `#166534` | Strong success text |
| `success-700` | `#15803D` | Success icon/text |
| `success-100` | `#DCFCE7` | Success badge background |
| `success-50` | `#F0FDF4` | Success subtle surface |

Examples: Completed, reconciled, reviewed, resolved.

### Warning

| Token | Hex | Usage |
|---|---|---|
| `warning-900` | `#78350F` | Strong warning text |
| `warning-800` | `#92400E` | Warning text |
| `warning-600` | `#D97706` | Warning icon |
| `warning-100` | `#FEF3C7` | Warning badge background |
| `warning-50` | `#FFFBEB` | Warning subtle surface |

Examples: Needs review, partial extraction, missing information, pending.

### Danger

| Token | Hex | Usage |
|---|---|---|
| `danger-900` | `#7F1D1D` | Strong danger text |
| `danger-800` | `#991B1B` | Danger text |
| `danger-700` | `#B42318` | Destructive action / error |
| `danger-100` | `#FEE4E2` | Error badge background |
| `danger-50` | `#FEF3F2` | Error subtle surface |

Examples: Failed processing, invalid file, destructive action, confirmed system error.

Do not use red to label every anomaly. An anomaly is not automatically a dangerous or illegal event.

### Information

| Token | Hex | Usage |
|---|---|---|
| `info-800` | `#1E40AF` | Informational text |
| `info-700` | `#1D4ED8` | Info icon |
| `info-100` | `#DBEAFE` | Info badge background |
| `info-50` | `#EFF6FF` | Info subtle surface |

Examples: Processing, queued, informational notice, source context.

## 3.6 Semantic finding colors

Use finding category and severity as separate dimensions.

| Finding category | Visual treatment |
|---|---|
| Data quality / arithmetic | Neutral or info blue |
| Reconciliation | Blue or amber based on review state |
| Statistical anomaly | Amber/orange; never automatically red |
| Regulatory evidence | Neutral/blue with source-verification label |
| Failed processing | Red |
| Resolved/reviewed | Green |

Severity must be a separate label from finding category. If severity levels are used, their definitions must be agreed with the backend/domain owner and exposed by the API. Do not invent a severity mapping in the frontend.

## 3.7 Surface and border tokens

| Token | Value | Usage |
|---|---|---|
| `surface-app` | `#F8FAFC` | Main app background |
| `surface-card` | `#FFFFFF` | Cards, tables, panels |
| `surface-subtle` | `#F2F4F7` | Secondary panels |
| `surface-selected` | `#F4F8FE` | Selected row/navigation |
| `surface-overlay` | `#FFFFFF` | Popovers/dialogs |
| `border-default` | `#EAECF0` | Card/table borders |
| `border-strong` | `#D0D5DD` | Input borders |
| `border-focus` | `#245FB3` | Focus ring |

## 3.8 Color usage ratios

As a visual guideline, not a rigid calculation:

- 75–85% neutral surfaces and text.
- 10–15% brand and selected states.
- 5–10% semantic colors and chart accents.

If a screen appears colorful before its data is loaded, it is probably over-designed.

## 3.9 Dark mode

Do not implement dark mode as a first milestone. Build and validate the light theme first because financial tables and reports are the primary working surface.

If dark mode is introduced later, create a separate semantic token mapping. Do not invert hex colors mechanically.

---

# 4. Typography system

## 4.1 Font family

### Primary: Inter

Use Inter for:

- Navigation.
- Page titles.
- Body text.
- Labels.
- Buttons.
- Tables.
- Form fields.
- Empty states.
- Explanations.

Inter is selected for its legibility, neutral professional character and strong UI usage.

### Numeric: IBM Plex Mono

Use IBM Plex Mono selectively for:

- Invoice numbers.
- Transaction references.
- Account-like identifiers.
- Monetary figures in dense financial tables where alignment matters.
- Model/run IDs and technical metadata.

Do not use monospace for all body text. It is a numeric/identifier aid, not the main interface font.

### Font loading

Use `next/font` where possible to avoid layout shifts and external runtime font dependency. Self-host or use the approved font package and subset weights to reduce payload.

## 4.2 Font weights

| Token | Weight | Usage |
|---|---:|---|
| `regular` | 400 | Body copy, descriptions |
| `medium` | 500 | Labels, navigation, table headers |
| `semibold` | 600 | Page titles, card titles, buttons |
| `bold` | 700 | Rare emphasis only |

Avoid using 700 weight everywhere. Use hierarchy, size and spacing before adding heavier weights.

## 4.3 Type scale

Use a controlled scale. Values are font size / line height.

| Token | Size | Line height | Weight | Usage |
|---|---:|---:|---:|---|
| `display-lg` | 36px | 44px | 600 | Rare marketing/intro screen |
| `display-md` | 32px | 40px | 600 | Large report headline only |
| `h1` | 28px | 36px | 600 | Main page title |
| `h2` | 22px | 30px | 600 | Major section heading |
| `h3` | 18px | 26px | 600 | Card or panel title |
| `h4` | 16px | 24px | 600 | Subsection title |
| `body-lg` | 16px | 24px | 400 | Intro/body emphasis |
| `body` | 14px | 22px | 400 | Default interface body |
| `body-medium` | 14px | 20px | 500 | Navigation, row emphasis |
| `label` | 13px | 18px | 500 | Form labels and metadata |
| `caption` | 12px | 16px | 400 | Secondary metadata |
| `overline` | 11px | 16px | 600 | Small uppercase section label; use sparingly |
| `button` | 14px | 20px | 600 | Buttons |
| `table` | 13px | 20px | 400 | Dense data table |

Do not make all page titles 36–40px. Enterprise workspace screens should use compact titles to preserve working space.

## 4.4 Text hierarchy

- Page title: `h1`, `neutral-950`.
- Page description: `body`, `neutral-600`.
- Section title: `h2` or `h3`, `neutral-900`.
- Card title: `h3` or `h4`.
- Table header: `label`, `neutral-600`, medium.
- Table primary value: `body-medium`, `neutral-900`.
- Table secondary value: `caption`, `neutral-600`.
- Helper text: `caption`, `neutral-600`.
- Error text: `label`, `danger-800`.
- Disabled text: `neutral-500`, with non-color disabled treatment.

## 4.5 Financial number typography

Financial numbers require deliberate alignment and formatting.

Rules:

1. Use tabular numerals (`font-variant-numeric: tabular-nums`).
2. Right-align amounts in tables.
3. Keep currency code or symbol consistently positioned.
4. Use consistent decimal precision per currency/field semantics.
5. Do not round values differently across summary and detail views.
6. Negative values must be clearly distinguishable using a minus sign or accounting parentheses consistently.
7. Do not rely on color alone to identify negative values.
8. Avoid truncating totals.
9. Use monospace only when it improves scanning; otherwise Inter with tabular figures is acceptable.
10. Never calculate authoritative totals in the frontend.

Suggested financial display:

```text
PKR 125,450.00
PKR -8,200.00
USD 1,240.50
```

The backend returns money as decimal strings. The frontend may format values for display using a tested formatting utility, but must not alter the underlying value.

## 4.6 Line length

- Main explanatory copy: approximately 60–85 characters per line where practical.
- Table cells: may be shorter; use truncation with accessible full-value access.
- Legal/regulatory source excerpts: readable line length and visible citation metadata.
- Avoid full-width paragraphs on wide monitors.

---

# 5. Spacing, sizing and layout tokens

## 5.1 Base spacing scale

Use a 4px base unit.

| Token | Value | Typical usage |
|---|---:|---|
| `space-0` | 0px | Reset |
| `space-1` | 4px | Icon/text micro-gap |
| `space-2` | 8px | Tight inline spacing |
| `space-3` | 12px | Compact control spacing |
| `space-4` | 16px | Standard component padding |
| `space-5` | 20px | Form/card grouping |
| `space-6` | 24px | Standard section gap |
| `space-8` | 32px | Page section spacing |
| `space-10` | 40px | Large separation |
| `space-12` | 48px | Major layout spacing |
| `space-16` | 64px | Large section separation |
| `space-20` | 80px | Rare large layout separation |

Avoid arbitrary values such as 13px, 27px and 37px unless there is a documented visual reason.

## 5.2 Component sizing

| Element | Standard size | Compact size |
|---|---:|---:|
| Primary button height | 40px | 36px |
| Large CTA button | 44px | — |
| Icon button | 36px | 32px |
| Text input | 40px | 36px |
| Select | 40px | 36px |
| Search input | 40px | 36px |
| Checkbox | 16px | 16px |
| Radio | 16px | 16px |
| Table row | 52px | 44px |
| Table header | 40px | 36px |
| Badge | 22–24px | 20px |
| Avatar | 32px | 24px |
| Sidebar item | 40px | 36px |
| Topbar | 64px | 56px |

Touch targets should be at least 44×44px where possible, especially on mobile. Compact desktop controls must not become too small on touch devices.

## 5.3 Border radius

| Token | Value | Usage |
|---|---:|---|
| `radius-xs` | 4px | Small tags / compact controls |
| `radius-sm` | 6px | Inputs, buttons, badges |
| `radius-md` | 8px | Cards, menus |
| `radius-lg` | 12px | Larger panels and dialogs |
| `radius-xl` | 16px | Rare prominent surfaces |
| `radius-full` | 9999px | Avatars and pill indicators |

Use 8px as the default card radius and 6px for controls. Avoid excessive pill-shaped UI.

## 5.4 Shadows

| Token | Usage |
|---|---|
| `shadow-none` | Tables, standard cards |
| `shadow-xs` | Very subtle hover elevation |
| `shadow-sm` | Dropdowns, menus |
| `shadow-md` | Dialogs and floating panels |
| `shadow-lg` | Avoid except for modal layering if needed |

The base UI should rely on borders and surface contrast, not shadows.

## 5.5 Z-index scale

| Token | Value | Usage |
|---|---:|---|
| `z-base` | 0 | Normal content |
| `z-sticky` | 10 | Sticky table headers / topbar |
| `z-dropdown` | 20 | Menus and popovers |
| `z-drawer` | 30 | Mobile sidebar and side panels |
| `z-modal` | 40 | Dialogs |
| `z-toast` | 50 | Toast notifications |
| `z-tooltip` | 60 | Tooltips |

Keep the scale centralized; do not invent random z-index values per component.

---

# 6. Iconography and illustration

## 6.1 Icon system

Use Lucide-style outline icons consistently.

Recommended icons:

| Meaning | Icon concept |
|---|---|
| Overview | Layout dashboard |
| Businesses | Building 2 |
| Documents | Files |
| Upload | Upload |
| Invoices | Receipt text |
| Payments | Wallet |
| Findings | Scan/search alert |
| Reports | File chart / file text |
| Settings | Settings |
| Search | Search |
| Filter | Sliders horizontal |
| Calendar | Calendar |
| Download | Download |
| External source | External link |
| Review | Clipboard check |
| Warning | Triangle alert |
| Information | Info |
| Success | Circle check |
| Error | Circle alert |
| More actions | Ellipsis |

Use a consistent 16px or 18px icon size for most controls. Navigation icons may be 18px or 20px. Do not mix filled emoji icons with outline icons in the application chrome.

## 6.2 Icon rules

- Icons support labels; they do not replace labels for critical actions.
- Icon-only buttons require accessible names and tooltips.
- Use the same icon for the same concept everywhere.
- Do not use decorative icons inside every card.
- Avoid emoji in production dashboard UI.
- Do not use an icon whose meaning implies a stronger status than the data supports.

## 6.3 Illustration

Use illustrations only for onboarding or empty states where they improve comprehension. Prefer simple line illustrations or neutral geometric shapes. Do not use stock photos of people, coins, piles of cash or generic AI brains in the dashboard.

---

# 7. Core application shell

## 7.1 Sidebar

Recommended navigation:

```text
FINANCEIFY
────────────────────────
Workspace / Firm selector

WORKSPACE
  Overview
  Businesses
  Documents

FINANCIAL REVIEW
  Invoices
  Findings
  Reports

ADMINISTRATION
  Team & access       (when enabled)
  Settings

────────────────────────
Help & support
User profile
```

Navigation must reflect the actual enabled product capabilities. Do not show disabled future features as if they are functional.

## 7.2 Sidebar behavior

- Expanded width: `248px`.
- Collapsed width: `72px`.
- Active route uses a light brand surface and stronger text/icon.
- Group headings use small uppercase or compact medium text, not oversized labels.
- Collapsed state uses tooltips.
- Mobile uses a drawer.
- Preserve keyboard focus and logical tab order.
- The sidebar should not scroll independently unless navigation becomes longer than the viewport.

## 7.3 Top application bar

Contains:

- Breadcrumb or current context.
- Current business/workspace selector when relevant.
- Search (only if search capability exists).
- Notifications (only if notification functionality exists).
- Help/support entry.
- User profile menu.

Do not display a fake notification count or nonfunctional search bar.

## 7.4 Business context selector

Accounting firms manage multiple businesses. The selected business context must be obvious.

Display:

- Business name.
- Optional business reference.
- Current firm/workspace context.
- A clear dropdown interaction.

Changing business context must reset or refetch all business-scoped data. Never leave stale findings from the previous business visible after switching context.

## 7.5 Page header pattern

Every main page should follow:

1. Breadcrumb (where hierarchy exists).
2. Page title.
3. Short description.
4. Contextual primary action.
5. Optional secondary actions.
6. Main content.

Example:

```text
Businesses / Demo Trading Company

Invoices
Review and reconcile invoices for this business.

[Date range] [Status] [Export] [Upload invoice]
```

Use one visually dominant primary action per page. Secondary actions should be outline, ghost or text buttons.

---

# 8. Page-level design specifications

The pages below align with the existing product and planning documents: Overview, Businesses, Upload, Documents, Invoices, Findings and Reports. Do not add pages that imply capabilities not implemented by the backend.

## 8.1 Overview dashboard

### Purpose

Help an accountant understand current review workload and quickly navigate to the next useful action.

### Recommended layout

```text
┌─────────────────────────────────────────────────────────────────────┐
│ Overview                                      [Business selector]    │
│ Your financial review workspace                                     │
├─────────────────────────────────────────────────────────────────────┤
│ [Documents] [Invoices] [Open findings] [Analyses completed]          │
├──────────────────────────────────────┬──────────────────────────────┤
│ Review activity / period trend       │ Findings by category         │
│                                      │                              │
├──────────────────────────────────────┴──────────────────────────────┤
│ Recent analyses / processing activity                               │
├─────────────────────────────────────────────────────────────────────┤
│ Findings requiring review                                           │
└─────────────────────────────────────────────────────────────────────┘
```

### Metric cards

Use a small set of useful metrics. Potential fields, only when the API supports them:

- Documents processed in selected period.
- Invoices reviewed or available.
- Open findings requiring review.
- Analyses completed.

Do not show “tax saved”, “fraud prevented”, “audit risk reduced” or other unsupported value claims.

Each metric card should include:

- Label.
- Value.
- Optional comparison only if the API returns a valid comparison period.
- Optional small description.
- Link to the relevant detail page.

If data is unavailable, display an empty/unknown state—not `0` unless zero is the true value.

### Charts

Recommended chart patterns:

- Activity over time: line chart only when time-series data exists.
- Findings by category: horizontal bar chart.
- Analysis status: compact stacked bar or simple status breakdown.

Chart rules:

- Always show a title and time range.
- Include units and axis labels where useful.
- Use neutral grid lines.
- Avoid 3D, gradients and donut charts with too many categories.
- Avoid dual axes unless absolutely necessary.
- Do not use red/green alone to communicate values.
- Provide a textual summary or accessible table alternative.
- If no data exists, show a designed empty state.

### Dashboard lower sections

- Recent analyses: business, date, status, documents and findings count.
- Open findings: category, business, reference, date and review state.
- Recent uploads: file, type, uploaded date and processing status.

These sections should link to full filtered views.

## 8.2 Businesses page

### Purpose

Let a firm manage the businesses it reviews.

### Table columns

- Business name.
- Sector (only if known).
- Currency (only if known).
- Document count (if API provides it).
- Last analysis (if API provides it).
- Updated date.
- Actions.

### Interactions

- Search by business name/reference.
- Create business.
- Open business workspace.
- Edit permitted business metadata.
- Filter by supported fields.

Do not infer a business sector or turnover from invoice content.

### Business detail

Use a tabbed or sectioned workspace:

- Overview.
- Documents.
- Invoices.
- Findings.
- Reports.

Only render tabs with supported data/API functionality.

## 8.3 Upload documents page

### Purpose

Make upload safe, understandable and recoverable.

### Layout

- Page title and accepted formats.
- Drag-and-drop upload zone.
- Browse files action.
- Upload queue with file-level status.
- Business selector if not already in context.
- Submit/start analysis action according to the API lifecycle.
- Clear size/type constraints from backend metadata.

### Upload states

- Idle.
- Drag active.
- File selected.
- Validating.
- Uploading.
- Uploaded.
- Queued for processing.
- Processing.
- Completed.
- Completed with warnings.
- Failed.
- Unsupported file.
- File too large.

Do not show fake percentage progress. Show a progress bar only when actual bytes transferred or actual task progress is known.

### File row

Display:

- Filename.
- File type.
- Size.
- Upload status.
- Processing status.
- Safe error message if failed.
- Retry/remove action where supported.

### Safety copy

Explain that the platform accepts supported financial documents and that extraction results may require review. Avoid promising that every file will be parsed perfectly.

## 8.4 Documents page

### Table columns

- File name.
- Document type.
- Business.
- Uploaded by (when available).
- Upload date.
- Processing status.
- Extraction status.
- Related analysis.
- Actions.

### Document detail

Show:

- Document metadata.
- Source file preview/download (authorized).
- Extraction status and warnings.
- Extracted candidate fields, clearly identified as extracted values.
- Links to normalized records created from the document.
- Analysis history/provenance when available.

Do not present low-confidence extracted values as verified canonical facts.

## 8.5 Invoices page

### Table columns

- Invoice number.
- Supplier.
- Customer.
- Invoice date.
- Due date.
- Subtotal.
- Tax.
- Total.
- Currency.
- Payment/outstanding status.
- Source document.

Column visibility may be configurable, but the default view should prioritize reference, date, counterparty, total and status.

### Table behavior

- Right-align monetary columns.
- Use tabular numbers.
- Keep invoice references left-aligned.
- Use consistent date formatting.
- Support server-side pagination and filtering for large datasets.
- Keep filter state in URL query parameters where appropriate.
- Provide column sorting only when the API supports the corresponding sort semantics.
- Avoid client-side sorting of only the currently loaded page when users expect global sorting.

### Invoice detail

Suggested sections:

1. Invoice summary.
2. Parties and references.
3. Line items.
4. Tax and totals.
5. Payments and allocations.
6. Credit notes and adjustments.
7. Source document and extraction provenance.
8. Related findings.

Show raw and normalized values separately when both are useful.

## 8.6 Findings page

### Purpose

This is a core product workspace. It should be designed as a professional exception-review queue, not a generic alert feed.

### Finding categories

Keep the categories visually and semantically distinct:

1. Data-quality and arithmetic.
2. Accounting and reconciliation.
3. Statistical anomalies.
4. Regulatory findings supported by verified applicable sources.

### Table columns

- Finding title.
- Category.
- Business / record reference.
- Review priority or severity (only if defined by backend).
- Detection source (rule / ML / regulatory evidence).
- Date detected.
- Review status.
- Action.

### Filters

- Business.
- Finding category.
- Review status.
- Detection source.
- Date range.
- Severity/priority only if defined by API.

### Finding detail layout

Use a two-column desktop layout where appropriate:

```text
┌───────────────────────────────────────────────────────────────────┐
│ Finding title / category / review status                           │
├────────────────────────────────────┬──────────────────────────────┤
│ Explanation and evidence           │ Review panel                 │
│                                    │                               │
│ What was observed                  │ Status                       │
│ Why it matters                     │ Reviewer action               │
│ Expected vs observed               │ Comment                       │
│ Calculation details                │ [Accept] [Dismiss] [Resolve]  │
│ Source document                    │                               │
│ Regulatory references if verified  │                               │
└────────────────────────────────────┴──────────────────────────────┘
```

### Finding detail rules

- Always show the finding category.
- Show the detection source.
- Show evidence values and source references.
- Clearly distinguish system explanation from accountant comment.
- Explain uncertainty and limitations.
- Do not show “fraud detected”.
- Do not display an anomaly score as a probability.
- If regulatory retrieval was not performed or was insufficient, state that clearly.
- Review actions must be recorded by the backend; frontend must not locally pretend that the action was saved.

## 8.7 Reports page

### Purpose

Allow users to inspect and export evidence-linked analysis results.

### Report list columns

- Report name/reference.
- Business.
- Analysis period.
- Generated date.
- Number of findings.
- Report status.
- Generated by.
- Actions.

Only show fields the API actually provides.

### Report detail

- Report overview.
- Analysis scope and document coverage.
- Findings grouped by category.
- Evidence/source references.
- Limitations and warnings.
- Model/rule/pipeline metadata where relevant.
- Review status summary.
- Export/download action.

Reports must clearly disclose incomplete data coverage. A report based on selected invoices must not imply that it represents the entire business ledger.

## 8.8 Settings and administration

Future/role-gated capabilities may include:

- Firm profile.
- User and role management.
- Business access.
- Notification preferences.
- Data retention settings.
- Rule/model configuration, if exposed through an approved administrative workflow.

Do not expose internal provider secrets or model configuration to ordinary users.

---

# 9. Reusable component system

Build reusable components around repeated product behavior. Avoid a single giant component with many unrelated flags.

## 9.1 Component layers

### Layer A — Primitives

- `Button`
- `IconButton`
- `Input`
- `Textarea`
- `Select`
- `Checkbox`
- `Radio`
- `Switch`
- `Badge`
- `Avatar`
- `Tooltip`
- `Separator`
- `Skeleton`
- `Spinner`
- `Popover`
- `Dialog`
- `DropdownMenu`
- `Tabs`

### Layer B — Application components

- `AppSidebar`
- `AppTopbar`
- `PageHeader`
- `Breadcrumbs`
- `BusinessSwitcher`
- `MetricCard`
- `DataTable`
- `TableToolbar`
- `FilterBar`
- `DateRangeFilter`
- `Pagination`
- `EmptyState`
- `ErrorState`
- `LoadingState`
- `StatusBadge`
- `CurrencyAmount`
- `DateTimeDisplay`
- `FileDropzone`
- `FileQueueItem`
- `ProcessingTimeline`
- `FindingCategoryBadge`
- `ReviewStatusBadge`
- `EvidenceCard`
- `SourceReference`
- `AuditTimeline`
- `ReportSummary`

### Layer C — Feature components

- `DashboardOverview`
- `BusinessTable`
- `InvoiceTable`
- `InvoiceSummary`
- `InvoiceLineItemsTable`
- `FindingsQueue`
- `FindingDetail`
- `FindingEvidencePanel`
- `ReviewActionPanel`
- `ReportList`
- `ReportViewer`
- `UploadWorkflow`

Feature components compose application components; they should not redefine global tokens.

## 9.2 Component API philosophy

- Prefer clear, semantic props.
- Avoid boolean prop explosion.
- Use variants for genuine design variants.
- Keep business-specific data formatting in domain-aware display components.
- Do not pass raw API objects through every visual component.
- Use explicit view models/adapters where API response shape differs from UI needs.
- Do not duplicate API contract types manually.

Example component responsibilities:

| Component | Owns | Does not own |
|---|---|---|
| `Button` | Visual state, size, disabled/loading appearance | API request logic |
| `StatusBadge` | Consistent status presentation | Status transition rules |
| `CurrencyAmount` | Formatting a provided decimal value | Financial calculation |
| `DataTable` | Table layout, selection and accessible structure | Server filtering semantics |
| `FindingsQueue` | Finding-specific columns and filters | Rule evaluation |
| `EvidenceCard` | Evidence presentation and source links | Evidence generation |
| `FileDropzone` | File selection and client validation hints | Server-side file security |
| `MetricCard` | Metric label/value/context | Inventing or calculating metric data |

## 9.3 Buttons

### Variants

| Variant | Use |
|---|---|
| Primary | Main action: Upload, Create business, Generate report |
| Secondary | Supporting action: Cancel, Back, Edit |
| Outline | Lower emphasis action |
| Ghost | Toolbar/navigation action |
| Destructive | Delete or irreversible action |
| Link | Inline navigation/action |

### Sizes

| Size | Height | Horizontal padding |
|---|---:|---:|
| `sm` | 32px | 12px |
| `md` | 40px | 16px |
| `lg` | 44px | 18px |
| `icon` | 36px | 0px |

### States

| State | Behavior |
|---|---|
| Default | Standard variant surface |
| Hover | Slight color/background change |
| Focus-visible | Visible 2px focus ring with offset |
| Active/pressed | Darker/pressed surface |
| Disabled | Reduced emphasis; no pointer interaction |
| Loading | Spinner and stable width; prevent duplicate submission |
| Success | Use a separate confirmation/toast, not a permanent green button unless the action is genuinely a toggle |

Button rules:

- One primary button per major content region where possible.
- Destructive actions require confirmation when consequential.
- Loading buttons must prevent duplicate submissions.
- Do not use a button for navigation when a link is semantically correct.
- Do not hide labels on critical actions at small widths without an accessible name.

## 9.4 Inputs

Input anatomy:

- Label.
- Required indicator where applicable.
- Input control.
- Optional helper text.
- Error message.
- Optional leading/trailing icon.

States:

- Default.
- Hover.
- Focus.
- Filled.
- Disabled.
- Read-only.
- Invalid.
- Success only when meaningful and not overused.

Rules:

- Labels remain visible; do not rely only on placeholders.
- Error text explains how to fix the issue.
- Preserve entered values after validation errors.
- Use input modes appropriate to the data.
- Monetary inputs must not silently round or change values.
- Server validation remains authoritative.

## 9.5 Badges and status labels

Use semantic variants:

- `neutral`
- `info`
- `success`
- `warning`
- `danger`

Badge anatomy:

- Optional small icon.
- Short text.
- Soft semantic background.
- Compact height.

Do not encode complex statuses through color alone. Use labels such as:

- Queued
- Processing
- Completed
- Completed with warnings
- Failed
- Needs review
- Reviewed
- Dismissed
- Resolved
- Source verified
- Applicability unclear

Only use statuses that exist in the API/domain model.

## 9.6 Metric cards

An enterprise metric card should be restrained:

```text
Label
Value
Optional period/comparison context
Optional link
```

Do not add decorative icons to every metric card. Use a clear value, concise label and supporting context. The value must be sourced from the API.

## 9.7 Data table

This is one of the most important reusable components.

Requirements:

- Semantic table markup.
- Column definitions with explicit alignment and formatting.
- Right-aligned numeric columns.
- Sticky header only when it improves long-list usability.
- Row hover and selected states.
- Keyboard-accessible row actions.
- Server-side pagination for large datasets.
- Sort controls only for supported fields.
- Empty state and loading skeleton.
- Error state with retry.
- Responsive behavior.
- Optional column visibility.
- Accessible labels for icon-only controls.

Do not build every table as a separate bespoke implementation. Create a reusable table foundation and feature-specific column definitions.

## 9.8 Empty, loading and error states

### Empty state

Should contain:

- A relevant icon or minimal illustration.
- A clear title.
- A short explanation.
- A contextual action if one exists.

Examples:

- “No invoices yet” → “Upload an invoice or financial export to begin.”
- “No findings for these filters” → “Try changing the filters or date range.”
- “No reports generated” → “Complete an analysis to create a report.”

Differentiate a genuinely empty result from a failed API request.

### Loading state

- Use skeletons for stable page structures.
- Use a spinner for short actions.
- Show named processing stages when available.
- Do not invent percentages.
- Avoid replacing the entire screen with a spinner if partial content can remain visible.

### Error state

- Explain what failed in plain language.
- Provide retry where safe.
- Preserve user-entered data.
- Avoid exposing stack traces or internal infrastructure.
- Use a stable error code for telemetry, not in the primary user-facing sentence.

## 9.9 Dialogs and drawers

Use dialogs for:

- Confirming destructive actions.
- Small focused forms.
- Short confirmation tasks.

Use drawers/side panels for:

- Filters.
- Quick record preview.
- Finding context where a full page is not necessary.

Use a full page for complex invoice or finding details. Do not squeeze a complete financial review into a narrow modal.

---

# 10. Data visualization standards

## 10.1 Chart philosophy

Charts should answer a specific question. They are not decoration.

Recommended chart types:

| Question | Chart |
|---|---|
| How did activity change over time? | Line chart |
| Which finding categories occur most often? | Horizontal bar chart |
| What is the current processing status distribution? | Stacked bar or compact list |
| How do monthly totals compare? | Bar chart |
| What are the underlying exact values? | Table |

Avoid pie/donut charts when there are many categories or when exact comparison matters.

## 10.2 Chart palette

Use a small stable series palette:

| Series | Color |
|---|---|
| Primary series | `brand-600` |
| Secondary series | `teal-700` |
| Neutral series | `neutral-500` |
| Warning series | `warning-600` |
| Danger series | `danger-700` |
| Supporting series | `#7C8DA6` |

Do not assign semantic meaning to a series unless the data meaning supports it.

## 10.3 Chart layout

- Title at top-left.
- Optional subtitle/time period below title.
- Legend only when multiple series require it.
- Axis labels readable at desktop and mobile sizes.
- Neutral grid lines.
- Tooltip includes exact formatted value and date/category.
- Use consistent currency formatting.
- Avoid excessive animation.
- Respect reduced-motion settings.
- Provide a table or text summary for important values.

## 10.4 No-data behavior

When the API returns no chart data:

- Show an empty chart state.
- Explain why the chart is empty if known.
- Do not render placeholder bars or random trend lines.
- Do not display zero if the data is missing or unavailable.

---

# 11. Interaction and motion

## 11.1 Motion principles

Motion should clarify state changes, not entertain.

Suggested durations:

| Token | Duration | Use |
|---|---:|---|
| `duration-fast` | 100ms | Hover/focus transitions |
| `duration-base` | 160ms | Dropdown and button transitions |
| `duration-panel` | 220ms | Drawer and panel transitions |
| `duration-slow` | 280ms | Rare larger transitions |

Use ease-out for entrances and ease-in for exits. Avoid spring/bounce motion in financial workflows.

## 11.2 Allowed motion

- Button background transitions.
- Sidebar collapse/expand.
- Dropdown/popover open/close.
- Drawer slide.
- Skeleton shimmer only if subtle and motion preferences allow.
- Small status transition feedback.
- Chart entrance only when it does not delay comprehension.

## 11.3 Reduced motion

Respect `prefers-reduced-motion`. Disable nonessential transitions and chart animations when the user requests reduced motion.

## 11.4 Toast notifications

Use toasts for short-lived confirmations:

- Upload accepted.
- Review action saved.
- Report generated.
- Changes saved.

Use persistent inline messages for errors that require user attention. Do not show a toast for every background processing stage.

---

# 12. Accessibility requirements

Target WCAG 2.2 AA as the implementation standard.

Required practices:

- Text contrast should meet AA thresholds.
- Interactive control boundaries and focus indicators must be visible.
- All functionality must be keyboard accessible.
- Focus order must follow the visual/logical order.
- Dialogs must trap focus appropriately and return focus on close.
- Inputs require programmatic labels.
- Errors must be associated with their inputs.
- Tables need semantic headers.
- Icon-only buttons need accessible names.
- Status must not be communicated through color alone.
- Charts require a text/table alternative for meaningful data.
- Touch targets should be comfortably usable.
- Do not disable browser zoom.
- Avoid flashing or fast animation.
- Ensure focus is not hidden behind sticky headers or drawers.

Contrast should be checked with an automated tool and manually reviewed for actual text sizes and states. Do not assume a palette is accessible merely because it looks readable.

---

# 13. Frontend implementation architecture

## 13.1 Recommended stack

| Technology | Role |
|---|---|
| Next.js App Router | Routing, layouts and rendering |
| TypeScript | Type safety |
| Tailwind CSS | Utility styling and responsive design |
| CSS variables | Semantic design tokens |
| React | Component system |
| Recharts | Dashboard charts, if selected |
| React Hook Form | Form state, if useful |
| Zod | Client-side form validation where aligned with API |
| TanStack Query or equivalent | Server-state fetching/cache, if selected |
| Lucide icons | Consistent outline iconography |
| Generated OpenAPI TypeScript types | API contract consumption |

The team should avoid installing multiple libraries that solve the same problem. Select one approach for server state, one component primitive strategy and one chart library.

## 13.2 Suggested frontend structure

```text
apps/web/
├── app/
│   ├── (auth)/
│   ├── (workspace)/
│   │   ├── layout.tsx
│   │   ├── overview/
│   │   ├── businesses/
│   │   ├── documents/
│   │   ├── upload/
│   │   ├── invoices/
│   │   ├── findings/
│   │   └── reports/
│   └── globals.css
│
├── components/
│   ├── ui/
│   ├── layout/
│   ├── data-display/
│   ├── forms/
│   └── feedback/
│
├── features/
│   ├── dashboard/
│   ├── businesses/
│   ├── uploads/
│   ├── documents/
│   ├── invoices/
│   ├── findings/
│   └── reports/
│
├── lib/
│   ├── api/
│   ├── formatters/
│   ├── permissions/
│   ├── query/
│   └── utils/
│
├── hooks/
├── generated/
├── styles/
├── types/
└── tests/
```

## 13.3 Design tokens as CSS variables

Store semantic tokens centrally. Components should consume semantic tokens rather than hardcoding hex values.

Example `globals.css`:

```css
@import "tailwindcss";

:root {
  color-scheme: light;

  --font-sans: "Inter", ui-sans-serif, system-ui, sans-serif;
  --font-mono: "IBM Plex Mono", ui-monospace, monospace;

  --color-brand-950: #10213A;
  --color-brand-900: #142C4E;
  --color-brand-800: #193B66;
  --color-brand-700: #1D4F91;
  --color-brand-600: #245FB3;
  --color-brand-500: #3478D4;
  --color-brand-100: #EAF2FC;
  --color-brand-50: #F4F8FE;

  --color-teal-800: #115E59;
  --color-teal-700: #0F766E;
  --color-teal-600: #0D9488;
  --color-teal-100: #CCFBF1;
  --color-teal-50: #F0FDFA;

  --color-neutral-950: #101828;
  --color-neutral-900: #1D2939;
  --color-neutral-800: #344054;
  --color-neutral-700: #475467;
  --color-neutral-600: #667085;
  --color-neutral-500: #98A2B3;
  --color-neutral-400: #BFC6D0;
  --color-neutral-300: #D0D5DD;
  --color-neutral-200: #EAECF0;
  --color-neutral-100: #F2F4F7;
  --color-neutral-50: #F8FAFC;

  --color-success-800: #166534;
  --color-success-700: #15803D;
  --color-success-100: #DCFCE7;
  --color-success-50: #F0FDF4;

  --color-warning-900: #78350F;
  --color-warning-800: #92400E;
  --color-warning-600: #D97706;
  --color-warning-100: #FEF3C7;
  --color-warning-50: #FFFBEB;

  --color-danger-900: #7F1D1D;
  --color-danger-800: #991B1B;
  --color-danger-700: #B42318;
  --color-danger-100: #FEE4E2;
  --color-danger-50: #FEF3F2;

  --color-info-800: #1E40AF;
  --color-info-700: #1D4ED8;
  --color-info-100: #DBEAFE;
  --color-info-50: #EFF6FF;

  --surface-app: #F8FAFC;
  --surface-card: #FFFFFF;
  --surface-subtle: #F2F4F7;
  --surface-selected: #F4F8FE;

  --border-default: #EAECF0;
  --border-strong: #D0D5DD;
  --border-focus: #245FB3;

  --text-primary: #101828;
  --text-secondary: #475467;
  --text-muted: #667085;
  --text-disabled: #98A2B3;

  --radius-control: 6px;
  --radius-card: 8px;
  --radius-panel: 12px;

  --shadow-menu: 0 4px 12px rgb(16 24 40 / 8%);
  --shadow-dialog: 0 16px 40px rgb(16 24 40 / 16%);
}

html {
  font-family: var(--font-sans);
  background: var(--surface-app);
  color: var(--text-primary);
  font-variant-numeric: tabular-nums;
}

body {
  min-height: 100vh;
}

button,
input,
textarea,
select {
  font: inherit;
}

:focus-visible {
  outline: 2px solid var(--border-focus);
  outline-offset: 2px;
}

.amount,
.numeric {
  font-variant-numeric: tabular-nums;
}

.identifier {
  font-family: var(--font-mono);
  font-variant-numeric: tabular-nums;
}

@media (prefers-reduced-motion: reduce) {
  *,
  *::before,
  *::after {
    scroll-behavior: auto !important;
    animation-duration: 0.01ms !important;
    animation-iteration-count: 1 !important;
    transition-duration: 0.01ms !important;
  }
}
```

This is a starting token map. The frontend team should map the variables to Tailwind theme utilities according to the installed Tailwind version and validate the final rendered contrast.

## 13.4 Tailwind usage rules

- Use semantic token classes for brand, text, surface, border and status.
- Avoid arbitrary hex colors in components.
- Avoid arbitrary spacing values when a token exists.
- Keep responsive classes consistent with the defined breakpoints.
- Do not use gradients or blur effects as a shortcut for visual hierarchy.
- Extract repeated patterns into components.
- Do not create one-off global styles for a single page.

## 13.5 API integration and UI state

Use generated OpenAPI types. The UI must represent backend states rather than inventing its own incompatible state machine.

For long-running analysis:

- `queued`: show queued state.
- `running`: show processing stage if available.
- `completed`: show results.
- `completed_with_warnings`: show results and warnings.
- `failed`: show safe error and retry if permitted.
- `cancelled`: show cancellation only if cancellation exists in the backend contract.

If API data is absent, distinguish:

- No records exist.
- The user has no permission.
- Data is still loading.
- The request failed.
- The feature is not enabled.

---

# 14. Content design and terminology

## 14.1 Voice and tone

Use language that is:

- Clear.
- Neutral.
- Professional.
- Direct.
- Non-alarmist.
- Understandable to accountants and SME owners.

Avoid exaggerated AI language, sales claims and legal certainty.

## 14.2 Preferred terminology

| Prefer | Avoid |
|---|---|
| Finding | Fraud alert |
| Needs review | Dangerous |
| Unusual pattern | Fraud detected |
| Reconciliation mismatch | Tax violation |
| Source evidence | AI proof |
| Extraction warning | Bad invoice |
| Applicability not established | Non-compliant |
| Statistical anomaly | Audit probability |
| Accountant review | AI approval |
| Analysis result | Guaranteed compliance |

## 14.3 Example microcopy

Upload helper:

> Upload supported PDF, Excel or CSV files. Extracted values may require review before they are used in financial analysis.

Statistical anomaly:

> This record is unusual compared with the selected reference population. An unusual pattern does not by itself establish an error or violation.

Regulatory retrieval unavailable:

> No verified regulatory source was available for this finding. Regulatory applicability has not been established.

Partial extraction:

> Some information could not be extracted from this document. Review the highlighted fields against the original file.

No findings:

> No findings were returned for this analysis. This does not guarantee that every transaction is correct or that the uploaded data is complete.

## 14.4 Localization

English is the initial interface language unless product scope changes. Urdu explanations may be introduced as a separate capability.

When adding Urdu:

- Use a font with suitable Urdu glyph coverage.
- Test right-to-left layout.
- Keep identifiers and monetary values directionally stable.
- Use locale-aware formatting deliberately.
- Do not assume every mixed Urdu/English sentence will render correctly with default direction.
- Keep source citations and legal references exact.

---

# 15. Performance and frontend quality

## 15.1 Performance principles

- Keep initial application shell light.
- Lazy-load heavy charts and document preview components.
- Paginate large datasets on the server.
- Avoid loading entire invoice histories into browser memory.
- Debounce search requests.
- Cancel stale requests when filters or business context change.
- Cache read-only data carefully and invalidate after review/update operations.
- Avoid unnecessary rerenders in large tables.
- Use skeletons that match final layout to reduce layout shift.
- Optimize font loading and icon imports.
- Avoid shipping all page-specific code in the initial route bundle.

## 15.2 Frontend quality checks

- TypeScript strict mode.
- ESLint and formatting.
- Component tests for shared primitives.
- Feature tests for upload and review workflows.
- Accessibility checks.
- Visual regression tests for core pages when feasible.
- Responsive checks at mobile, tablet, laptop and wide desktop sizes.
- API contract checks against generated types.
- Error-state and empty-state tests.

## 15.3 Browser support

Target current evergreen versions of Chrome, Edge, Firefox and Safari. Verify file upload, table behavior, date inputs and chart rendering in the supported browser set.

---

# 16. Design implementation roadmap

## Phase 1 — Foundations

- Confirm Financeify/Hisaab Guard product naming.
- Install and configure Inter and IBM Plex Mono.
- Implement color, typography, spacing, radius and shadow tokens.
- Implement button, input, badge, card, table and feedback primitives.
- Implement app shell, sidebar, topbar and page header.
- Add responsive navigation.
- Add focus and reduced-motion behavior.

**Exit condition:** A coherent application shell exists with no page-specific hardcoded design tokens.

## Phase 2 — Core MVP pages

Build in this order:

1. Overview dashboard.
2. Upload workflow.
3. Documents.
4. Invoices list and detail.
5. Findings queue and detail.
6. Reports list and detail.
7. Businesses.

This order aligns with the product's P0 workflow. Do not build future admin functionality before core upload and review flows work.

**Exit condition:** Each page is connected to real API data or displays an honest empty/not-ready state.

## Phase 3 — Reusable data components

- Complete table sorting/filter/pagination behavior.
- Add currency/date formatting components.
- Add evidence and source-reference components.
- Add review action panel.
- Add processing timeline.
- Add report summary components.
- Add responsive table patterns.

**Exit condition:** Feature pages reuse common primitives and preserve consistent interaction behavior.

## Phase 4 — Polish and accessibility

- Run contrast checks.
- Test keyboard navigation.
- Test responsive behavior.
- Validate long identifiers and large amounts.
- Validate error and partial-failure states.
- Add visual regression tests for critical screens.
- Remove decorative or unsupported metrics.

**Exit condition:** Core workflows are usable at desktop and mobile sizes and meet the agreed accessibility bar.

---

# 17. Frontend coding-agent instructions

Add this section to the root project agent instructions or link to this document from `AGENTS.md`.

When implementing frontend features, the agent must:

1. Read `idea.md`, `planning.md`, `architecture.md`, `api specification.md` and this `design.md` as relevant to the task.
2. Respect Teammate A's ownership of `apps/web`.
3. Use the existing design tokens; do not invent a second palette.
4. Use Inter for interface text and the approved numeric style for financial data.
5. Use reusable components before creating a new visual pattern.
6. Keep pages aligned with the selected enterprise financial review workspace.
7. Use generated OpenAPI types.
8. Never invent API fields, metrics, finding counts or analysis states.
9. Never calculate authoritative financial values in the frontend.
10. Preserve the distinction between rule findings, statistical anomalies and regulatory findings.
11. Provide loading, empty, error, partial and success states.
12. Use accessible labels, focus states and keyboard behavior.
13. Respect responsive breakpoints and reduced-motion preferences.
14. Avoid gradients, glassmorphism, neon accents, excessive shadows and decorative chart effects.
15. Do not add a UI control for a backend action that does not exist.
16. Do not use fake charts or sample findings in production routes.
17. Keep business-specific components in their feature directory and primitives in the shared UI directory.
18. Run lint, type checks, tests and responsive checks before reporting completion.

Every frontend task completion report should include:

```text
Task:
- Requested UI behavior.

Files changed:
- Components, pages, styles and tests.

Design system:
- Tokens and reusable components used.
- Any new component and why it is reusable.

API integration:
- Endpoints and generated types used.
- Loading, empty, partial and error states.

Accessibility:
- Labels, keyboard behavior, focus and contrast checks.

Responsive validation:
- Mobile, tablet and desktop behavior.

Tests:
- Commands run and results.

Known limitations:
- Missing backend capabilities or unresolved contract questions.
```

---

# 18. Design system acceptance checklist

## Visual consistency
- [ ] Inter and approved numeric typography are configured.
- [ ] Semantic color tokens are centralized.
- [ ] Spacing uses the 4px scale.
- [ ] Radius and shadow tokens are consistent.
- [ ] Buttons and inputs share predictable dimensions.
- [ ] Tables use consistent density and numeric alignment.
- [ ] No gradients or decorative visual effects have been introduced.

## Product correctness
- [ ] No fabricated dashboard metrics.
- [ ] No fake findings or fake progress.
- [ ] Finding categories remain distinct.
- [ ] Anomaly labels do not imply fraud.
- [ ] Regulatory claims show verified source context.
- [ ] Missing data is not rendered as zero without semantic justification.
- [ ] Reports show scope and limitations.

## Interaction
- [ ] Buttons have default, hover, focus, active, disabled and loading states.
- [ ] Inputs have default, focus, disabled, read-only and invalid states.
- [ ] Tables have loading, empty, error and populated states.
- [ ] Destructive actions have appropriate confirmation.
- [ ] Business switching refreshes business-scoped content.
- [ ] Toasts and inline errors are used appropriately.

## Accessibility and responsiveness
- [ ] Keyboard navigation works.
- [ ] Focus indicators are visible.
- [ ] Controls have accessible names.
- [ ] Status is not color-only.
- [ ] Charts have text/table alternatives.
- [ ] Reduced motion is respected.
- [ ] Mobile navigation works.
- [ ] Tables have a usable mobile strategy.
- [ ] Long amounts and identifiers remain readable.

---

# 19. Final design recommendation

Financeify should look and behave like a **professional financial review workspace**:

- A restrained navy/blue brand with neutral surfaces and a small teal accent.
- Inter as the primary interface font, with tabular numerals and selective IBM Plex Mono for financial references.
- A compact persistent sidebar and top application bar.
- A dashboard focused on real review workload and recent activity.
- Tables and evidence panels as first-class components.
- A findings queue designed for accountant review.
- Reusable buttons, inputs, badges, metric cards, tables, filters, empty states, processing indicators and evidence components.
- Strict distinction between real data, unavailable data, incomplete data and failed processing.
- No gradients, fake analytics, decorative AI visuals or unsupported compliance claims.

The design should make the user feel that they are working in a reliable financial operations product—not a generic AI dashboard.

**The strongest visual system is not the one with the most colors or components. It is the one that makes complex financial information easy to inspect, compare, understand and review without creating false confidence.**
