# Cerebrium — Investment Research Workstation (MVP)

A 3-tab investment research workstation built with **Next.js (App Router, TypeScript)** on **Vercel**, **Firebase Auth** (username + password), **Supabase** (Postgres + Storage), **Inngest** (durable scheduled jobs & multi-step AI pipelines), **Gemini Flash**, **Exa API**, and a pluggable **Market Data Provider** (`yahoo-finance2` + FRED fallback + LSEG adapter seam).

## Tabs & Capabilities

1. **Today**
   - **Global Market Pulse (14 instruments):** SPX, NDQ, RUS, STOXX, KOSPI, SENSEX, Hang Seng, CSI 300, Nikkei, 10Y US Gov Yield, 2Y US Treasury, Gold, Silver, and Oil — displaying latest level, 1D change (`%` or `bps`), and 1-year daily-move z-score with `|z| >= 2.0` outlier highlighting.
   - **Core Macro Calendar (US, EU, JP, IN):** Filterable by region and timeframe, populated via CSV/JSON upload (archived to Supabase Storage) or LSEG calendar API.
   - **Curated Developments:** 1 **Headline Spotlight** + configurable, extensible topic lanes (no fixed lane count) sourced via Exa API and synthesized by Gemini Flash with strict Exa ID-to-URL citation hydration.
2. **Monitor (HILT Monitor)**
   - Per-user Monitors with structured plans (entities, questions, watch signals) and cadence (`hourly`, `6h`, `daily`, `weekly`).
   - Full CRUD (create, edit, pause/resume, delete), scheduled durable runs with idempotency locking, on-demand **Run Now**, delta-vs-prior-run findings with citations, and one-click **Send to Council**.
3. **Council (11 Schools of Thought)**
   - Thesis + Idea + Question (plus optional attached Monitor evidence) evaluated across all **11 schools** (`BUFFETT`, `DALIO`, `HASBROUCK`, `HOWELL`, `KAHNEMAN`, `KRUGMAN`, `MINSKY`, `SHILLER`, `SIMMONS`, `SOROS`, `TALEB`).
   - Round 1 parallel durable execution with independent per-school retry, Round 2 Open Debate, Round 3 Chair Synthesis & Improvements, and saved session history.

---

## Setup & Deployment

### 1. Supabase
1. Create a Supabase project and run [`supabase/migrations/0001_initial_schema.sql`](./supabase/migrations/0001_initial_schema.sql) in the SQL Editor.
2. Create a private Storage bucket named `uploads` for uploaded macro calendars.

### 2. Firebase Auth (Username + Password)
1. Enable **Email/Password** sign-in in Firebase Console.
2. Provision users as `<username>@cerebrium.local` (e.g. `pankhil@cerebrium.local`). Users simply type `pankhil` + password on the login screen.
3. Generate a Firebase Admin Service Account key for `FIREBASE_PROJECT_ID`, `FIREBASE_CLIENT_EMAIL`, and `FIREBASE_PRIVATE_KEY`.

### 3. Environment Variables
Copy `.env.example` to `.env.local` and fill in your keys (and mirror them in Vercel Project Settings):
- `NEXT_PUBLIC_FIREBASE_*` and `FIREBASE_*`
- `SUPABASE_URL`, `SUPABASE_SERVICE_ROLE_KEY`
- `GEMINI_API_KEY`, `GEMINI_MODEL` (e.g. `gemini-3.8-flash` / `gemini-3.7-flash`)
- `EXA_API_KEY`
- `INNGEST_EVENT_KEY`, `INNGEST_SIGNING_KEY` (for production scheduled cadences & 11-school durable runs)
- Optional: `LSEG_API_BASE_URL`, `LSEG_API_KEY`

### 4. Local Development & Verification
```bash
npm install
npm test
npm run typecheck
npm run build
npm run dev
```

### 5. Future Expansion (Python / LSEG Quant Worker)
Supabase Postgres is the shared contract. When expanding later, add a Python FastAPI or scheduled `lseg-data` worker writing directly to `market_snapshots` and `macro_events` without modifying the Next.js frontend or auth layer.
