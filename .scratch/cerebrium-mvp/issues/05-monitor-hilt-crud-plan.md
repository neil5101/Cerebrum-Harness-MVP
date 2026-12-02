# 05: Monitor — HILT Monitor CRUD & Structured Plan

**What to build:** Build the **Monitor** tab management experience modeled on HILT: allow each authenticated user to create, view, edit, pause/resume, and delete personalized Monitors with a structured monitoring plan (topic/thesis, target entities/tickers, research questions) and selectable update cadence (`hourly`, `6h`, `daily`, `weekly`), persisted in Supabase and isolated per user.

**Blocked by:** 01: Repo Scaffold, Firebase Username Auth & 3-Tab Shell

**Status:** ready-for-agent

- [ ] Users can create a Monitor with title, topic/thesis, structured plan questions/entities, and cadence (`hourly`, `6h`, `daily`, `weekly`), immediately setting its initial `next_run_at`.
- [ ] Users can edit any field of an existing Monitor (including changing cadence, which recalculates `next_run_at`) and pause or resume it.
- [ ] Users can delete a Monitor (with confirmation), removing it and its scheduled eligibility cleanly.
- [ ] Monitor list displays status, cadence, last run timestamp, next scheduled run, and latest summary preview.
- [ ] Integration tests verify per-user ownership isolation and unit tests verify cadence `next_run_at` transitions across all four cadences and pause/resume states.
