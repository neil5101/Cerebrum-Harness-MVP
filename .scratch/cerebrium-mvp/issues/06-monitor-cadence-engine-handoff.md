# 06: Monitor — Durable Cadence Engine, Findings & Council Handoff

**What to build:** Wire the durable background execution engine (Inngest) for HILT Monitors: a 15-minute scheduler picks up due active monitors with an idempotency lock, runs Exa web research + Gemini Flash delta-vs-prior-run synthesis, stores timestamped cited findings in Supabase, supports an on-demand "Run Now" button, and provides a one-click **"Send to Council"** action that passes the finding and its source citations into the Council tab.

**Blocked by:** 05: Monitor — HILT Monitor CRUD & Structured Plan

**Status:** ready-for-agent

- [ ] Scheduled cadence ticks execute due active monitors via durable jobs with idempotency locking so concurrent ticks never duplicate a run.
- [ ] Paused or deleted monitors are skipped safely even if a job was previously queued.
- [ ] Each Monitor run queries Exa for new developments since `last_run_at`, synthesizes a delta summary vs. the previous run via Gemini Flash, persists verified clickable citations, and advances `next_run_at`.
- [ ] Clicking "Run Now" triggers an immediate durable run and updates the Monitor's status and findings timeline cleanly in the UI without serverless timeouts.
- [ ] Clicking "Send to Council" on any finding opens the **Council** tab pre-populated with that finding and its source citations attached as evidence (verified by integration test).
