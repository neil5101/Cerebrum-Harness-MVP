# Cerebrium MVP Specification (Pankhil Edition)

> **Status:** Draft for approval (generated via `to-spec` workflow)  
> **Target Repo:** New standalone GitHub repository `cerebrium`  
> **Hosting & Core Stack:** Next.js (App Router, TypeScript) on Vercel · Firebase Auth · Supabase (Postgres + Storage) · Inngest (Durable Jobs & Cron) · Gemini Flash (`GEMINI_MODEL`) · Exa API · Market Data Provider (`yahoo-finance2` + LSEG adapter seam)

---

## Architecture Decision & Expansion Path

**Selected Approach: Option A — Single Next.js App on Vercel + Durable Background Jobs (Inngest) + Supabase-as-Contract Seam**

| Criterion | Why Option A Wins for MVP & Future Expansion |
|---|---|
| **Demo Speed (Now)** | Single repo, single Vercel deployment, zero extra servers to provision or keep awake. |
| **Reliability (Fixes Prior Prototype)** | Durable per-step jobs eliminate Vercel serverless timeouts and the early stream-handling crashes seen in the earlier Cerebreum prototype. Each of the 11 Council schools and each Monitor check persists state to Supabase and retries independently. |
| **Storage (No S3 Needed)** | Supabase Postgres stores all structured data; Supabase Storage handles uploaded macro calendars and optional research files. Zero AWS/S3 overhead. |
| **Job Expansion Path (Later)** | Because **Supabase Postgres is the data contract**, you can later add a Python FastAPI / `lseg-data` / quant analytics worker (Option B's `/worker`) writing directly to the exact same tables without rewriting the Next.js frontend, Firebase Auth, or UI. |

---

## Problem Statement

An investment professional (Pankhil) needs a single, calm, reliable daily research workstation that brings together three workflows currently scattered across terminals, news feeds, and broken local prototypes:

1. **Morning market & macro situational awareness** — knowing not just what moved today, but *how unusual* the move is (1-year z-score), what core US/EU/JP/IN macro releases are on deck, and which curated global headlines actually matter to markets.
2. **Ongoing thesis surveillance** — tracking specific topics, companies, or macro themes automatically on a chosen cadence without manually re-searching every day.
3. **Structured multi-perspective thesis stress-testing** — subjecting an investment thesis, idea, and question to 11 distinct schools of investment thought so blind spots, counter-arguments, and concrete improvements surface before capital is committed.

---

## Solution

**Cerebrium** is a 3-tab web application gated by **Firebase Auth** (username/password provisioned by the admin) and backed by **Supabase**:

1. **Today Tab**
   - **Global Market Pulse (14 instruments):** SPX, NDQ, RUS, STOXX, KOSPI, SENSEX, Hang Seng, CSI 300, Nikkei, 10Y US Gov Yield, 2Y US Treasury, Gold, Silver, and Oil — displaying latest level, **1D change** (% for indices/commodities, bps for yields), and **1Y z-score** of the daily move.
   - **Core Macro Calendar (US, EU, JP, IN):** Scheduled & released macro prints loaded from uploaded calendar files or the LSEG API adapter, filterable by region and importance.
   - **Curated Developments (Exa + Gemini Flash):** Styled in the clean editorial layout of `Kaos-v2-mono`, featuring **1 Headline Spotlight** (top breaking market story) plus configurable curated topic lanes — starting with AI, Politics, War & Foreign Policy, Oil, Macro Outlook (Central Bank Statements), Trade Agreements, and Earnings / Core Business Leaders' Statements, and extensible so additional topics can be added cleanly. Every item carries a verified, clickable source link and timestamp.
2. **Monitor Tab (HILT Monitor)**
   - Users create, edit, pause/resume, and delete personalized **Monitors** with a structured monitoring plan and cadence (`hourly`, `6h`, `daily`, `weekly`).
   - Scheduled durable jobs run Exa web research + Gemini Flash synthesis at each monitor's cadence, record timestamped findings with verified citations and deltas vs. the prior check, and let the user **send any finding straight into Council** with evidence attached.
3. **Council Tab (11 Schools of Thought)**
   - Users submit a **Thesis**, **Idea**, and **Question** (optionally attaching Monitor findings).
   - All **11 investment schools of thought** evaluate independently in parallel, then engage in a structured **Open Debate / Cross-Examination** round, followed by a **Chair Synthesis** delivering a clear verdict, conviction breakdown, key risks, falsification triggers, and concrete thesis improvements — all powered by Gemini Flash with strict schema validation and per-step persistence.

---

## User Stories

### Authentication & Workspace
1. As an invited user, I want to sign in with my assigned **username and password** via Firebase Auth, so that my monitors and council sessions remain private.
2. As an unauthenticated visitor, I want all application routes and API endpoints to block access and redirect me to login, so that no market/research data or API quota is exposed publicly.
3. As a signed-in user, I want to switch seamlessly between the **Today**, **Monitor**, and **Council** tabs in a persistent top navigation bar, so that my research workflow feels unified.

### Today Tab — Market Pulse
4. As an investor, I want to view the latest level, 1-day change, and 1-year z-score for all 14 core instruments (SPX, NDQ, RUS, STOXX, KOSPI, SENSEX, Hang Seng, CSI 300, Nikkei, 10Y US Gov Yield, 2Y US Treasury, Gold, Silver, Oil) on a single scannable grid, so that I can spot statistically unusual moves in seconds.
5. As an investor, I want yields (10Y US, 2Y US) formatted in percentage yield with 1D change in basis points (bps) and equities/commodities formatted with percentage 1D change, so that the units match market convention.
6. As an investor, I want moves with $|z| \ge 2.0$ visually highlighted as statistical outliers, so that tail moves immediately stand out.
7. As an investor, I want to see the data timestamp, source provider (`Yahoo` / `LSEG`), and a clear stale/closed badge if a regional market is closed or a ticker fetch fell back to the last cached snapshot, so that I never mistake stale data for live prices.
8. As an investor, I want a manual "Refresh Markets" trigger (rate-limited) in addition to the scheduled daily refresh, so that I can pull fresh numbers intraday when needed.

### Today Tab — Macro Calendar (US, EU, JP, IN)
9. As an investor, I want to see upcoming and recently released core macro indicators for the US, EU, Japan, and India (event name, region, release time, actual, consensus, prior, importance), so that I know what macro catalysts can move markets today and this week.
10. As an admin/user, I want to upload a downloaded macro calendar file (CSV/JSON) or trigger an LSEG calendar sync to update the macro calendar in Supabase, so that the calendar stays accurate even without a live LSEG desktop session.
11. As an investor, I want to filter the macro calendar by region (US, EU, JP, IN) and timeframe (Today / This Week), so that I can focus on the releases I care about.

### Today Tab — Curated Headlines (Exa + Gemini Flash)
12. As an investor, I want a prominent **Headline Spotlight** card at the top of the news section highlighting the single most important breaking finance/macro story with a concise impact brief and direct clickable link, so that I never miss the day's lead catalyst.
13. As an investor, I want curated news organized into configurable topic lanes (starting with AI, Politics, War & Foreign Policy, Oil, Macro Outlook / Central Bank Statements, Trade Agreements, and Earnings & Business Leaders' Statements, with room to add more topics over time), modeled after `Kaos-v2-mono`'s *Curated Developments*, so that I can scan each macro vector cleanly.
14. As an investor, I want every headline card to display its publisher domain, publish time, concise takeaway, and an accessible external link directly to the Exa-verified source URL, so that I can read the primary source in one click.
15. As an investor, I want duplicate stories across wire services collapsed into a single curated development with multiple source links when applicable, so that the feed has high signal and zero repetition.

### Monitor Tab (HILT Monitor)
16. As an investor, I want to create a new Monitor by specifying a title, what I want to watch (thesis/topic/entities), the monitoring plan/questions, and an update cadence (`hourly`, `6h`, `daily`, `weekly`), so that Cerebrium tracks my themes automatically.
17. As an investor, I want to view all of my active and paused Monitors with their last run time, next scheduled run, and latest delta summary, so that I can see what changed since I last checked.
18. As an investor, I want to edit a Monitor's plan, query focus, or cadence at any time, so that my surveillance evolves with my thesis.
19. As an investor, I want to pause, resume, or delete a Monitor (with confirmation), so that I stay in control of noise and API usage.
20. As an investor, I want to trigger an immediate "Run Now" check on any Monitor and watch its status update cleanly, so that I can verify a new monitor immediately without waiting for the next cadence tick.
21. As an investor, I want every Monitor update to show what is *new* compared to the previous run along with clickable Exa source citations and dates, so that I can verify every claim.
22. As an investor, I want a one-click **"Send to Council"** action on any Monitor finding that pre-populates the Council form with that finding and its source citations attached as evidence, so that surveillance flows directly into deep thesis debate.

### Council Tab (11 Schools of Thought)
23. As an investor, I want to enter a **Thesis**, an **Idea**, and a specific **Question** (plus optional attached Monitor evidence) and launch a Council session, so that my thinking is rigorously stress-tested.
24. As an investor, I want all **11 schools of thought** to evaluate my submission independently according to their distinct investment philosophies, producing readable, structured, non-generic memos (stance, core argument, key evidence/gaps, biggest risk, what would change their mind).
25. As an investor, I want the 11 schools to conduct an **Open Debate / Cross-Examination** round where schools directly respond to opposing viewpoints from Round 1, so that real tensions surface rather than 11 isolated essays.
26. As an investor, I want a **Chair Synthesis & Improvements** summary at the top of the completed Council run showing the overall conviction distribution, strongest bull & bear points, concrete thesis improvements, and explicit falsification triggers, so that I walk away with actionable next steps.
27. As an investor, I want to see live per-school progress (pending / running / completed / failed) while the Council runs, and be able to retry any single failed school without restarting the entire 11-school session, so that transient API errors never waste a run.
28. As an investor, I want all past Council sessions saved in my history so I can reopen, compare, and export them later.

---

## Implementation Decisions

### 1. Authentication & Authorization Boundary
- **Firebase Auth (Username + Password):** Users sign in with a short **username** (e.g., `pankhil`) and password. The login flow deterministically maps `username` → `<username>@cerebrium.local` for Firebase Email/Password Auth, avoiding any custom auth server while keeping the login UX strictly username-based.
- Every Next.js API route verifies the Firebase ID token via **Firebase Admin SDK** in a single shared auth helper (`requireUser`), extracting `firebaseUid`.
- All Supabase queries execute server-side using the Supabase Service Role client scoped strictly by `user_id = firebaseUid` (keeping Firebase Auth and Supabase completely decoupled and secure).

### 2. Core Data Model (Supabase Postgres + Storage)
- `users`: `firebase_uid` (PK), `username` (unique), `display_name`, `role` (`admin` | `user`), `created_at`.
- `market_snapshots`: `id`, `symbol`, `display_name`, `asset_class` (`equity_index` | `rates` | `commodity`), `price`, `change_1d`, `change_unit` (`pct` | `bps`), `zscore_1y`, `lookback_days`, `provider` (`yahoo` | `lseg`), `as_of`, `fetched_at`.
- `macro_events`: `id`, `region` (`US` | `EU` | `JP` | `IN`), `event_name`, `release_at`, `importance` (`high` | `medium` | `low`), `actual`, `consensus`, `prior`, `source` (`upload` | `lseg`), `updated_at`.
- `curated_briefs` & `curated_headlines`: daily run metadata + structured cards (`is_spotlight`, `category`, `title`, `summary`, `market_impact`, `source_url`, `source_domain`, `published_at`, `related_links` JSONB).
- `monitors` & `monitor_runs`: per-user monitor definitions (`title`, `topic`, `plan_json`, `cadence`, `status`, `next_run_at`, `locked_at`) and immutable run history (`status`, `delta_summary`, `findings_json`, `citations_json`, `error`, `ran_at`).
- `council_runs` & `council_steps`: per-user Council sessions (`thesis`, `idea`, `question`, `attached_evidence_json`, `status`, `prompt_pack_version`, `model_id`, `synthesis_json`) and per-step records (`step_key` for each of the 11 schools + `debate` + `chair_synthesis`, `status`, `output_json`, `error`, `attempts`).
- **Supabase Storage (`uploads` bucket):** stores uploaded macro calendar CSV/JSON files and optional future research attachments.

### 3. Market Data & Z-Score Computation Seam
- Define a single `MarketDataProvider` interface returning 1Y daily close history + latest quote for each of the 14 instruments:
  - Indices: `SPX` (`^GSPC`), `NDQ` (`^NDX`), `RUS` (`^RUT`), `STOXX` (`^STOXX50E`), `KOSPI` (`^KS11`), `SENSEX` (`^BSESN`), `HSI` (`^HSI`), `CSI300` (`000300.SS`), `N225` (`^N225`).
  - Rates: `US10Y` (`^TNX`), `US2Y` (`2YY=F` with fallback adapter to FRED `DGS2` / LSEG `US2YT=RR`, since Yahoo Finance's 2Y cash yield symbol is unreliable).
  - Commodities: `GOLD` (`GC=F`), `SILVER` (`SI=F`), `OIL` (`CL=F` WTI, configurable for Brent `BZ=F`).
- **1Y Z-Score formula:** Compute daily log/simple returns (for indices/commodities) or daily bps changes (for yields) over the trailing 252 trading days; compute $z = \frac{x_t - \mu}{\sigma}$ with NaN/zero-variance guards.
- Default adapter uses `yahoo-finance2` (Node-native on Vercel); LSEG adapter implements the exact same interface so switching or blending providers requires zero UI or formula changes.

### 4. Exa News Curation & Link Integrity Contract
- Curated topics are driven by a configurable topic registry (not a hardcoded count), initialized with AI, Politics, War & Foreign Policy, Oil, Macro Outlook / Central Bank Statements, Trade Agreements, and Earnings & Business Leaders' Statements, so new topics can be added or edited without schema or UI rewrites.
- Scheduled daily job (plus manual refresh) queries Exa across the active configured topics + breaking macro/markets query over a 24-hour window.
- Gemini Flash receives numbered Exa results with exact `url`, `title`, `publishedDate`, and `text` snippets and outputs **strictly validated JSON** referencing Exa result IDs (never raw URLs generated by the LLM). The server hydrates the canonical Exa URLs back onto each card—guaranteeing **100% accessible, non-hallucinated links**.

### 5. HILT Monitor Engine (Hardened)
- Inngest scheduled cron ticks every 15 minutes, queries `monitors` where `status = 'active'` and `next_run_at <= now()`, acquires an idempotent lock (`locked_at`), and fans out one durable job per due monitor.
- Each job fetches fresh Exa results scoped to the monitor's plan + time window since `last_run_at`, compares against the previous run's findings via Gemini Flash to produce a **delta-focused update**, persists `monitor_runs`, and advances `next_run_at`.
- Edit/Delete/Pause operations immediately cancel or skip queued ticks via status/version checks.

### 6. Council Engine (11 Schools of Thought on Gemini Flash, Hardened)
- **Versioned Prompt Pack:** All 11 schools of thought, their analytical frameworks, anti-sycophancy rules, and structured output schemas live in a versioned, readable prompt pack (adapted & cleaned up from the original HILT archive).
- **3-Stage Durable Pipeline (Inngest):**
  1. **Round 1 — Independent Evaluation (11 parallel steps):** Each school runs as its own durable step with strict JSON schema output (`stance`, `conviction_1_to_5`, `core_thesis_assessment`, `key_evidence`, `blind_spots`, `falsification_trigger`). Because each step is persisted immediately, a failure in 1 school never kills the other 10 and is individually retryable.
  2. **Round 2 — Open Debate / Cross-Examination:** Takes Round 1 stances and clusters the sharpest disagreements; generates direct school-to-school rebuttals and concessions so the council genuinely debates rather than repeating itself.
  3. **Round 3 — Chair Synthesis & Improvements:** Produces the executive verdict, school vote tally, steelmanned bull/bear cases, concrete thesis rewrites/improvements, and a verification checklist.
- **Model Configuration:** Uses `GEMINI_MODEL` env var (defaulting to the verified live Flash model ID for your key, e.g., `gemini-3.8-flash` / `gemini-3.7-flash` / `gemini-3.6-flash`) via the official `@google/genai` SDK with structured JSON output mode.

---

## Testing Decisions

Tests will exercise **external behavior at the highest practical seams** rather than internal implementation details:

1. **Pure Domain Seams (Unit Tests — Vitest):**
   - **Z-Score & Market Normalizer:** Verify 1D % change, 1D bps change (rates), 1Y z-score math, outlier flagging ($|z| \ge 2$), and graceful handling of missing/short series or zero variance.
   - **Macro Calendar Parser:** Verify CSV/JSON ingestion, US/EU/JP/IN region filtering, and malformed-row rejection.
   - **Exa Citation Hydrator:** Verify that LLM outputs referencing Exa IDs always resolve to exact Exa URLs and reject fabricated/invalid references.
   - **Monitor Cadence Scheduler:** Verify `next_run_at` calculation for `hourly`/`6h`/`daily`/`weekly`, pause/resume transitions, and idempotency lock behavior.
2. **API & Workflow Seams (Integration Tests with Mocked External Providers):**
   - **Auth Guard Seam:** Unauthenticated requests to `/api/*` return `401`; authenticated requests for User A cannot read/edit/delete User B's monitors or council runs (`404`/`403`).
   - **Council Pipeline Seam:** Mock Gemini responses to verify all 11 schools persist independently, a simulated failure in 1 school marks only that step retryable while the other 10 succeed, and retrying that step allows Round 2 + Chair Synthesis to complete.
   - **Monitor → Council Handoff Seam:** Verify a Monitor run's findings and citations attach intact when launching a Council run.
3. **End-to-End Smoke Seam (Playwright):**
   - Sign in → verify Today grid + Macro calendar + Curated Spotlight/lanes render with clickable links → create/edit/run/delete a Monitor → run a Council session and verify all 11 schools + synthesis render cleanly.

---

## Out of Scope (MVP)

- User self-registration / public sign-up / billing / team multi-tenancy (admin provisions Firebase accounts for Pankhil & initial users).
- Real-time tick-by-tick WebSocket streaming prices (daily + on-demand refresh is sufficient for MVP).
- Automated trade execution or portfolio accounting (can be added later when expanding).
- Email/Slack/WhatsApp push notifications for Monitor alerts (in-app updates first; easy to attach to the Inngest Monitor job later).
- Custom Python quant backtesting engine (reserved for the Phase 2 `/worker` expansion on the same Supabase database).

---

## Further Notes

- **Security:** All API keys (`GEMINI_API_KEY`, `EXA_API_KEY`, `SUPABASE_SERVICE_ROLE_KEY`, `FIREBASE_ADMIN_*`, `LSEG_*`) live strictly in `.env.local` and Vercel Environment Variables—never committed to Git.
- **Original 11 Schools Prompt Pack:** If you want us to port the exact 11 school definitions from your local `Cerebreum` repo's `hilt-86e5f6c` archive rather than authoring a fresh institutional 11-school pack, we can import that single folder into the new `cerebrium` repo during Ticket 07.
