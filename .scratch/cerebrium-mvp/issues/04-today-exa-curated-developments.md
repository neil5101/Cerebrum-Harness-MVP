# 04: Today — Exa Curated Developments & Headline Spotlight

**What to build:** Build the Curated Developments news section on the **Today** tab (styled after `Kaos-v2-mono`) featuring **1 Headline Spotlight** for the day's top breaking finance story plus configurable, extensible topic lanes (initialized with AI, Politics, War & Foreign Policy, Oil, Macro Outlook / Central Bank Statements, Trade Agreements, and Earnings & Core Business Leaders' Statements). Fetch stories via Exa API, synthesize and deduplicate via Gemini Flash (`GEMINI_MODEL`), and guarantee 100% accessible, non-hallucinated source links via strict Exa ID-to-URL hydration.

**Blocked by:** 01: Repo Scaffold, Firebase Username Auth & 3-Tab Shell

**Status:** ready-for-agent

- [ ] Curated topics are driven by a configurable topic registry (no hardcoded lane count) so additional topics can be added without schema or UI rewrites.
- [ ] Scheduled daily curation and manual refresh fetch fresh 24-hour articles from Exa across active topics + breaking markets, synthesize structured cards via Gemini Flash, and persist them in Supabase.
- [ ] Every displayed card (Headline Spotlight and topic cards) hydrates its URL strictly from verified Exa result IDs; unit tests confirm invalid/fabricated references are rejected.
- [ ] Duplicate wire stories collapse into a single development card with clickable primary and related source links, publisher domain, and publish timestamp.
- [ ] Clicking any headline or source link opens the original article reliably in a new tab.
