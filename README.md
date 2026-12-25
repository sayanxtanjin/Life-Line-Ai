# LifeLine AI (লাইফলাইন এআই)

**Every Second Matters. Every Signal Saves a Life.**

LifeLine AI is an AI-powered emergency reporting, incident intelligence, intelligent multi-station routing, and emergency response coordination platform built with Next.js (App Router), TypeScript, Tailwind CSS, Supabase (PostgreSQL, Auth, Storage, Realtime), Google Gemini (`@google/genai`), Recharts, and Leaflet + OpenStreetMap.

---

## Key Capabilities

- **Multimodal Citizen Emergency Reporting**: Text (Bangla & English), validated JPEG/PNG/WebP image uploads, browser Web Speech voice transcription with editable transcript, consented GPS + interactive Leaflet map location picker, and idempotency protection.
- **Preliminary Gemini AI Engine**: Structured JSON extraction validated by Zod (`category`, `severity` preserving `UNKNOWN`, `summary`, `reported_facts`, `reported_risks`, `recommended_actions`, `missing_information`, `requires_human_review: true`). Never fabricates facts or replaces human verification.
- **Intelligent Multi-Station Routing Engine**: Evaluates priority-ordered backend routing rules against verified, active service stations and coverage radii. Simultaneously routes one incident to multiple stations (e.g. `FIRE` -> Fire Service + Healthcare simultaneously; `ROAD_ACCIDENT` -> Healthcare + conditional Fire Service on entrapment/fuel/fire hazards).
- **Independent Station Dashboards & Combined Status**: Each station receives its own isolated route record, acknowledges independently, adds review notes, requests info, or completes review. Combined incident progress (`AWAITING_MULTI_STATION_REVIEW`, `MULTI_STATION_REVIEW_STARTED`, `PARTIAL_STATION_REVIEW_COMPLETED`, `REQUIRED_STATION_REVIEWS_COMPLETED`, `RESOLVED`) is computed deterministically.
- **Main Admin Command Center & Live Map**: 8 live KPIs, incident verification, duplicate candidate review, manual routing queue for unmapped/location-uncertain incidents, failed delivery retry, responder assignment, audit logs, Recharts analytics, and CSV/PDF export.
- **5 Strict Roles**: `citizen`, `main_admin`, `station_admin`, `station_staff`, `responder`.
- **Dark, Light & System Themes + Bangla/English i18n**: Zero-flash theme initialization with `Inter` and `Noto Sans Bengali`.

---

## Folder Structure

- `src/app/` — Public, Auth, Citizen, Admin (`/admin/*`), Station (`/station/*`), Responder (`/responder/*`) App Router pages + API route handlers (`src/app/api/*`).
- `src/components/` — Layout (`AppShell`, `PublicChrome`), `providers/AppProviders`, `maps/`, `charts/`, `settings/`, `ui/`.
- `src/lib/` — `auth/`, `permissions/rbac.ts`, `db/` (Supabase + local demo store repository), `gemini/analyze.ts`, `routing/engine.ts`, `duplicate-detection/`, `notifications/`, `validation/schemas.ts`.
- `supabase/migrations/` — `0001_shurokkha_schema.sql`, `0002_rls_policies.sql`, `0003_seed_demo.sql`.
- `tests/` — Vitest unit/integration tests (`tests/unit/`) and Playwright E2E acceptance suite (`tests/e2e/acceptance.spec.ts`).

---

## Local Installation & Running

1. Install dependencies:
   ```bash
   npm install
   ```
2. Copy `.env.example` to `.env.local` and configure variables:
   ```bash
   cp .env.example .env.local
   ```
3. Run in **Demo Mode** (works out of the box without external keys, using persistent local store `.data/shurokkha-db.json` and clearly labeled `DEMO` accounts/stations):
   ```bash
   npm run dev
   ```
   Open [http://localhost:3000](http://localhost:3000).

---

## Supabase Configuration (Production / Hosted PostgreSQL)

1. Create a Supabase project.
2. Run the SQL migrations in order via the Supabase SQL Editor or CLI:
   - `supabase/migrations/0001_shurokkha_schema.sql`
   - `supabase/migrations/0002_rls_policies.sql`
   - (Optional for demo/staging only) `supabase/migrations/0003_seed_demo.sql`
3. Set in `.env.local`:
   - `NEXT_PUBLIC_SUPABASE_URL`
   - `NEXT_PUBLIC_SUPABASE_ANON_KEY`
   - `SUPABASE_SERVICE_ROLE_KEY`
   - `NEXT_PUBLIC_DEMO_MODE=false`

## Google Gemini Configuration

1. Obtain a Gemini API key from Google AI Studio.
2. Set `GEMINI_API_KEY=...` in `.env.local` (server-side only; never prefix with `NEXT_PUBLIC_`).
3. Optional: set `GEMINI_MODEL=gemini-2.5-flash`.

---

## Station Registration & Routing Rules

- **Registering Stations**: Sign in as `main_admin` -> `/admin/stations` -> **Register Station** -> verify & activate (`VERIFIED` + `ACTIVE`). Only verified, active stations receive operationally routed incidents.
- **Configuring Routing Rules**: Navigate to `/admin/routing-rules` to add or toggle category-to-station rules, conditional hazard keywords, and priorities.

---

## API Overview

- `POST /api/auth/register`, `POST /api/auth/login`, `POST /api/auth/logout`, `GET /api/auth/me`, `POST /api/auth/forgot-password`, `POST /api/auth/reset-password`
- `GET/POST /api/incidents`, `GET/PATCH /api/incidents/[id]`, `POST /api/incidents/[id]/verify`, `POST /api/incidents/[id]/route`, `POST /api/incidents/[id]/assign`
- `POST /api/ai/analyze`, `POST /api/ai/retry`
- `POST /api/uploads`, `GET /api/uploads/[id]`
- `GET /api/stations`, `POST /api/station/routes/[id]/acknowledge`, `POST /api/station/routes/[id]/review`, `POST /api/station/routes/[id]/notes`, `POST /api/station/routes/[id]/complete`, `GET/POST/DELETE /api/station/staff`
- `POST /api/admin/stations`, `GET/PATCH /api/admin/stations/[id]`, `POST /api/admin/stations/[id]/verify`, `GET/POST /api/admin/routing-rules`, `PATCH /api/admin/routing-rules/[id]`, `GET /api/admin/routing`, `POST /api/admin/routing/[id]/retry`, `GET/PATCH /api/admin/users`, `GET /api/admin/audit-logs`, `POST /api/admin/duplicates/[id]`, `POST /api/admin/demo/reset`
- `GET /api/responder/assignments`, `GET/PATCH /api/responder/assignments/[id]`
- `GET/POST /api/notifications`, `PATCH /api/notifications/[id]`, `GET /api/analytics`

---

## Known Limitations & External Integration Requirements

- **External Emergency Agencies**: Internal station inbox delivery works natively without external credentials. Real external webhooks, transactional emails (`EMAIL_PROVIDER_API_KEY`), or SMS dispatch require valid organizational agreements and provider credentials.
- **Voice Input**: Relies on browser `SpeechRecognition` / `webkitSpeechRecognition`; unsupported browsers automatically fall back to manual text entry.
- **Live Gemini AI**: Requires `GEMINI_API_KEY`. When unset, real requests report `FAILED` with retry/manual review, unless Demo Mode simulation is explicitly selected.

---

## Testing & Verification

```bash
npm run typecheck
npm run lint
npm test
npm run test:e2e
```

## Deployment (Vercel)

1. Push repository to GitHub/GitLab and import into Vercel.
2. Add environment variables (`NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_ANON_KEY`, `SUPABASE_SERVICE_ROLE_KEY`, `GEMINI_API_KEY`, `NEXT_PUBLIC_DEMO_MODE=false`, `AUTH_SESSION_SECRET`).
3. Deploy — Next.js App Router API routes and UI deploy directly to Vercel with Supabase hosted infrastructure.
