# Financeify UI reference library

This folder holds the 14 component bundles that fit the Financeify design system (`design.md`).
They are **reference material**: each one is adapted into `apps/web/components/`, restyled with
Financeify tokens, and never pasted as-is. `apps/web/FRONTEND_DESIGN.md` §7.3 maps every bundle to
the component it becomes and lists the adaptation each one needs.

The original collection had 65 bundles. 51 were removed because they conflict with `design.md`:
decorative motion, WebGL and glass effects (React Bits and Aceternity), marketing heroes and galleries,
a second icon system, or patterns the product does not use (kanban, cart, booking).

| Bundle | Used for |
|---|---|
| `dashboards/data-showcase/data-table-with-search-shadcn-ui` | DataTable foundation (density, column visibility) |
| `dashboards/data-showcase/data-table-shadcn-ui` | Column visibility menu and row actions |
| `dashboards/data-tables/data-table-option-2-shadcn-ui` | Line items and evidence tables |
| `dashboards/data-tables/simple-data-table-shadcn-ui` | Base table styling |
| `dashboards/drawers/scrollable-content-drawer-shadcn-ui` | Mobile filter drawer |
| `forms/login-card-form-shadcn-ui` | Sign-in card |
| `forms/signup-form-shadcn-ui` | Sign-up card |
| `navigation/tabs/simple-tab-shadcn-ui` | Business workspace tabs |
| `navigation/tabs/notification-with-tab-shadcn-ui` | Findings category tabs with counts |
| `reusable/dialog-boxes-or-menu-shadcn-ui` | Scrollable dialog and confirm dialog |
| `reusable/calender/normal-usage-calender-shadcn-ui` | Calendar for the date-range filter |
| `reusable/buttons/shadcn-ui-buttons` | Button variants |
| `reusable/buttons/go-to-settings-shadcn-ui` | Icon plus label ghost button |
| `landing/faqs/faq-shadcn-ui` | Collapsible calculation details |

Rules when adapting a bundle:

- Replace demo data with API data, and use server-side pagination.
- Never compute money with `parseFloat`; use `lib/format/money.ts`.
- Never add client-side totals.
- Licenses for registry components must be verified before production use.
