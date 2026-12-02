# 09: Vercel Deployment Hardening & E2E Smoke Suite

**What to build:** Finalize the `cerebrium` repository for Vercel production deployment: startup environment validation, Vercel + Inngest production configuration, Playwright end-to-end smoke coverage across Login → Today → Monitor → Council, and a concise setup/operations runbook for provisioning Firebase usernames, loading macro calendars, and handing off to Pankhil.

**Blocked by:** 02: Today — 14-Instrument Market Pulse & 1Y Z-Score, 03: Today — Core Macro Calendar (US, EU, JP, IN), 04: Today — Exa Curated Developments & Headline Spotlight, 06: Monitor — Durable Cadence Engine, Findings & Council Handoff, 08: Council — Open Debate, Chair Synthesis & Session History

**Status:** ready-for-agent

- [ ] App fails fast with clear error messages if required env vars (`GEMINI_API_KEY`, `GEMINI_MODEL`, `EXA_API_KEY`, `SUPABASE_*`, `FIREBASE_*`, `INNGEST_*`) are missing.
- [ ] Playwright E2E smoke test passes across sign-in, Today (markets + macro + curated spotlight/topics), Monitor (create/edit/run/delete), and Council (submit + 11 schools + synthesis).
- [ ] Production build (`next build`) and full unit + integration test suites pass cleanly with zero TypeScript or lint errors.
- [ ] README documents Vercel deploy steps, Inngest webhook setup, Firebase username provisioning, and how to swap in LSEG or a future Python worker against the Supabase schema.
