# Financeify web

Next.js frontend for the Financeify financial review workspace. It talks only to the public FastAPI API (`/health`, `/ready`, `/api/v1/*`). The full design and the build plan are in [FRONTEND_DESIGN.md](./FRONTEND_DESIGN.md).

## Run locally

```bash
cp .env.example .env.local   # set NEXT_PUBLIC_API_BASE_URL to the FastAPI origin
npm install
npm run dev                  # http://localhost:3000
```

If the API isn't running, every screen shows a clear "Can't reach the API" state. No screen ever shows sample data.

## Scripts

| Script | Purpose |
|---|---|
| `npm run dev` | Development server |
| `npm run build` | Production build |
| `npm run typecheck` | `tsc --noEmit` |
| `npm run lint` | ESLint |
| `npm test` | Vitest unit tests |
| `npm run api:types` | Generate `lib/api/generated/schema.ts` from `../../packages/contracts/openapi.json` |

## Rules this code follows

- Money arrives as decimal strings and is formatted from the string (`lib/format/money.ts`). The frontend never does money arithmetic.
- A missing value renders as "—" (announced as "Not available"). It is never shown as zero.
- Backend enum values become labels in one place only: `lib/status.ts`.
- `lib/api/contract.ts` holds provisional types transcribed from `api-specification.md`. They will be replaced by generated OpenAPI types once the backend publishes its schema.
- No secrets belong in `NEXT_PUBLIC_*` variables. The frontend never uses the Supabase service-role key and never calls an LLM provider.
