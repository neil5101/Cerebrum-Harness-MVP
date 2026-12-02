# 07: Council — 11-School Prompt Pack & Parallel Round 1 Engine

**What to build:** Build the **Council** tab submission flow (**Thesis**, **Idea**, **Question**, plus optional attached Monitor evidence) and the durable Round 1 execution engine where all **11 distinct schools of thought** evaluate the submission in parallel on Gemini Flash (`GEMINI_MODEL`) using a versioned, schema-validated prompt pack, persisting each school's output independently to Supabase with per-school retry and live progress UI.

**Blocked by:** 01: Repo Scaffold, Firebase Username Auth & 3-Tab Shell

**Status:** ready-for-agent

- [ ] Versioned 11-school prompt pack defines distinct analytical frameworks, anti-sycophancy rules, and strict Zod/Gemini JSON output schemas (`stance`, `conviction_1_to_5`, `core_thesis_assessment`, `key_evidence`, `blind_spots`, `falsification_trigger`).
- [ ] Submitting a Thesis, Idea, and Question creates a persisted `council_runs` record and dispatches 11 independent durable steps (one per school).
- [ ] Live UI displays per-school status (`pending`, `running`, `completed`, `failed`) and renders completed school memos cleanly as they finish.
- [ ] If a single school fails (e.g., transient model/network error), the other 10 schools still complete and the user can retry only the failed school without restarting the session (verified by mocked pipeline integration test).
- [ ] Model ID is read from `GEMINI_MODEL` environment variable so switching Flash versions requires zero code changes.
