# Cerebrium UI/UX Design System — *Markets Meets Renaissance*

> **Aesthetic Thesis:** Financial terminals are loud, crowded, and anxious. Classical Renaissance treatises (Pacioli's *De divina proportione*, Da Vinci's geometric studies, Venetian ledger typography) are calm, proportional, and enduring. **Cerebrium** fuses the precision of an institutional trading desk with the restraint of Renaissance sacred geometry.

---

## 1. Visual Foundations

### Color Architecture — *Obsidian Slate & Florentine Brass*
Rather than harsh neon-on-black or generic SaaS blue, Cerebrium uses warm architectural darks, hairline borders, and muted metallic/mineral accents:

| Token | Hex | Role |
|---|---|---|
| `--bg-canvas` | `#0B0C0E` | Deep obsidian parchment background |
| `--bg-surface` | `#121418` | Elevated ledger card surface |
| `--bg-inset` | `#0E1014` | Recessed inputs, quote tiles, code/data wells |
| `--border-hairline` | `#23262E` | 1px architectural rule (like fine copperplate engraving) |
| `--border-accent` | `#3A352A` | Subtle antique-brass border for active/spotlight elements |
| `--text-primary` | `#F2EFE9` | Warm ivory ink (reduces glare vs. pure `#FFFFFF`) |
| `--text-secondary` | `#9E9A90` | Stone grey labels and secondary prose |
| `--text-muted` | `#69665F` | Timestamps, provider tags, axis captions |
| `--brass-primary` | `#C9A86A` | Florentine brass — active states, geometric strokes, spotlight |
| `--brass-subtle` | `rgba(201, 168, 106, 0.12)` | Soft gilded highlight fill |
| `--verdigris-up` | `#4FA886` | Mineral green for positive market moves & bullish stances |
| `--crimson-down` | `#C85A5A` | Venetian red for negative moves & bearish stances |
| `--amber-outlier` | `#D99B38` | Highlight for $|z| \ge 2.0\sigma$ statistical tail moves |

### Typography — *Classical Editorial meets Quantitative Precision*
- **Display / Headings / Council Verdicts:** Classical high-contrast serif (`Cormorant Garamond` / `Georgia` fallback) — gives the Today Spotlight, section titles, and Chair Synthesis the authority of an institutional research monograph.
- **UI Prose & Body:** Clean humanist sans (`Inter` / system sans) for effortless long-form scanning in Monitor findings and School memos.
- **Market Numbers, Z-Scores, Timestamps:** Monospace with strict `tabular-nums` (`JetBrains Mono` / `ui-monospace`) so every column of prices, bps, and $\sigma$ scores aligns vertically to the pixel.

### Geometric Grammar — *Simplistic Sacred Geometry*
Every decorative element is functional, built from **1px hairline SVG primitives** (circles, inscribed polygons, golden-ratio arcs, compass ticks):
- **Corner Registration Marks:** Minimal 6px L-shaped hairline ticks on high-importance cards (Headline Spotlight, Chair Synthesis).
- **Zero visual noise:** No glowing drop-shadows, no loud gradients, no cluttered badges. Hierarchy comes from **proportion (1 : 1.618)**, **hairline dividers**, and **typographic contrast**.

---

## 2. Bespoke Geometric Loading Screens

Instead of generic spinning circles or grey skeleton bars, each of the three tabs has its own **meaningful, simplistic geometric SVG loader** rendered in 1px Florentine Brass (`#C9A86A`):

### A. Market Pulse / LSEG Stream Loader — *The Astrolabe Pulse*
- **Geometry:** Two concentric circles (outer ring with 14 fine tick marks representing the 14 instruments; inner ring slowly rotating with a single brass meridian line).
- **Motion:** Calm 8-second orbital rotation; ticks illuminate sequentially as live quotes arrive from LSEG / Yahoo.
- **Label:** Monospace caption beneath: `CALIBRATING 14 MARKET INSTRUMENTS · COMPUTING 252D Z-SCORES`.

### B. HILT Monitor Loader — *The Compass Sweep*
- **Geometry:** A minimal square inscribed inside a circle (Vitruvian frame) with a quiet radar/compass line sweeping 360° across the four cardinal points.
- **Motion:** Smooth 3.5-second sweep while Exa retrieves fresh sources and Gemini computes the delta against the prior run.
- **Label:** `SCANNING EXA SOURCES · COMPUTING DELTA AGAINST PRIOR BASELINE`.

### C. 11-School Council Loader — *The Hendecagon (11-Node Council Ring)*
- **Geometry:** A clean geometric circle with **11 evenly spaced vertices** around its circumference (one node per school: `BUFFETT` through `TALEB`) connected by faint hairline chords to a central **Chair** hexagon.
- **Live State Feedback:**
  - `pending` node: hollow hairline circle.
  - `running` node: softly pulsing brass ring.
  - `completed` node: solid filled brass/verdigris/crimson dot (colored by stance!) with a solid hairline spoke drawn to the Chair center.
  - `failed` node: hollow crimson ring (clickable to retry).
  - Once all 11 spokes connect, the inner **Debate Triangle** and **Chair Hexagon** illuminate in sequence.
- **Why it works:** The user watches the 11 schools literally converge in real time — turning a ~15-second multi-agent run into an engaging, transparent visual ritual.

---

## 3. Tab-by-Tab Layout Architecture

### Tab 1: Today (*The Morning Broadsheet*)
1. **Top Strip — Global Market Pulse (14 Instruments):**
   - Clean 7×2 geometric ledger grid (responsive 2/3/7 columns) separated by 1px hairlines.
   - Top-right **Live Stream Pill** (`LIVE · LSEG` or `CACHED · YAHOO` with subtle pulsing dot + manual Refresh).
   - Each tile shows: Symbol + Name, large tabular Price/Yield, 1D Change (`%` or `bps`), and 1Y Z-Score (`+2.41σ` in gilded amber when $|z| \ge 2.0$).
2. **Middle Band — Core Macro Calendar (US, EU, JP, IN):**
   - Crisp ledger table with hairline row dividers, region pill selector (`ALL / US / EU / JP / IN`), `Today / This Week` toggle, and `Upload CSV/JSON` + `Sync LSEG` controls.
3. **Lower Band — Curated Developments (*Kaos Editorial Pattern*):**
   - **1 Headline Spotlight** at top: golden-ratio 2-column split (headline + summary + verified source links on left; concise *Market Impact* callout box on right, framed with subtle brass corner marks).
   - **Extensible Topic Filter Bar** below (`All Topics` + active configured topics).
   - **2-Column Editorial Ledger** of curated developments with crisp typography, publisher domain, timestamp, market impact footer, and direct clickable links.

### Tab 2: Monitor (*The Watchtower*)
- **Header:** Title + `New Monitor` primary brass button.
- **Monitor Cards:** Clean expandable ledger cards showing Title, Active/Paused status dot, Cadence badge (`hourly` / `6h` / `daily` / `weekly`), Last/Next run timestamps, and action icons (`Run Now`, `Pause/Resume`, `Edit`, `Delete`).
- **Findings Panel:** Recessed inset well displaying the **Latest Delta Summary**, cited findings with clickable source pills, and a clean **`Escalate to Council →`** button on every finding.

### Tab 3: Council (*The Deliberation Chamber*)
- **2-Column Asymmetric Split (340px Left Rail + Fluid Right Chamber):**
  - **Left Rail:** Structured submission form (**Thesis**, **Idea / Expression**, **Key Question**, plus attached Monitor evidence chip) above a compact **Session History** list.
  - **Right Chamber (Top to Bottom):**
    1. **Live Hendecagon Progress Ring** (shown while running, collapsible once complete).
    2. **Chair Synthesis Monograph** (Round 3): Classical serif verdict headline, 4-metric conviction ledger (`Bullish / Neutral / Bearish / Avg Conviction`), side-by-side **Steelman Bull vs. Steelman Bear**, and numbered **Concrete Thesis Improvements** + **Falsification Triggers**.
    3. **Open Debate Fault Lines** (Round 2): Clean structured cards pairing Proponents vs. Challengers with resolution status.
    4. **11 Schools Grid** (Round 1): 2-column grid of all 11 schools (`BUFFETT` .. `TALEB`) with stance pill, conviction score, core assessment, suggested improvement, falsification trigger, and one-click per-school **Retry** on any failure.
