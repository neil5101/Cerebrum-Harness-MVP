# 03: Today — Core Macro Calendar (US, EU, JP, IN)

**What to build:** Build the Core Macro Calendar section on the **Today** tab showing upcoming and recently released macro indicators for the US, EU, Japan, and India (release time, region, event name, importance, actual, consensus, prior), populated via CSV/JSON calendar upload (stored in Supabase Storage) or an LSEG calendar API adapter, with region and timeframe filters.

**Blocked by:** 01: Repo Scaffold, Firebase Username Auth & 3-Tab Shell

**Status:** ready-for-agent

- [ ] Uploading a downloaded macro calendar file (CSV or JSON) validates rows, archives the raw file in Supabase Storage, and upserts normalized `macro_events` into Supabase Postgres.
- [ ] Malformed rows or unsupported regions are rejected with clear validation feedback (verified by parser unit tests).
- [ ] The **Today** tab renders macro releases with region filters (`All`, `US`, `EU`, `JP`, `IN`) and timeframe toggles (`Today`, `This Week`).
- [ ] An LSEG calendar adapter seam conforms to the same normalized event contract so LSEG API syncs populate the same table without UI changes.
