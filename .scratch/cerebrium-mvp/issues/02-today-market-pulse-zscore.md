# 02: Today — 14-Instrument Market Pulse & 1Y Z-Score

**What to build:** Build the Global Market Pulse panel on the **Today** tab displaying the latest level, 1-day change (% for indices/commodities, bps for yields), and 1-year daily-move z-score for all 14 instruments (SPX, NDQ, RUS, STOXX, KOSPI, SENSEX, Hang Seng, CSI 300, Nikkei, 10Y US Gov Yield, 2Y US Treasury, Gold, Silver, Oil), backed by a pluggable `MarketDataProvider` (`yahoo-finance2` + 2Y yield fallback + LSEG adapter seam) and cached daily in Supabase with an on-demand refresh trigger.

**Blocked by:** 01: Repo Scaffold, Firebase Username Auth & 3-Tab Shell

**Status:** ready-for-agent

- [ ] All 14 instruments render in a scannable grid on the **Today** tab with latest price/yield, 1D change (`%` or `bps`), and 1Y z-score.
- [ ] Moves with `|z| >= 2.0` are visually highlighted as statistical outliers.
- [ ] Each instrument displays its data timestamp, provider label (`Yahoo` / `LSEG`), and a clear stale/closed badge if a fetch fell back to cached data.
- [ ] Pure domain unit tests verify 1D % change, 1D bps change, 252-day z-score math, outlier flagging, and graceful handling of short series or zero variance.
- [ ] Both the scheduled daily refresh job and the rate-limited manual "Refresh Markets" button persist fresh snapshots into Supabase.
