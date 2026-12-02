import { z } from 'zod';

export const PROMPT_PACK_VERSION = 'cerebrium-hilt-11-v2.1.0';

export const SCHOOL_IDS = [
  'BUFFETT',
  'DALIO',
  'HASBROUCK',
  'HOWELL',
  'KAHNEMAN',
  'KRUGMAN',
  'MINSKY',
  'SHILLER',
  'SIMMONS',
  'SOROS',
  'TALEB',
] as const;

export type SchoolId = (typeof SCHOOL_IDS)[number];

export interface SchoolDefinition {
  id: SchoolId;
  name: string;
  tradition: string;
  coreLens: string;
  signatureQuestions: string[];
  antiSycophancyRule: string;
}

/**
 * Adapted & hardened 11-school Council pack aligned with the original HILT 11 schools:
 * BUFFETT, DALIO, HASBROUCK, HOWELL, KAHNEMAN, KRUGMAN, MINSKY, SHILLER, SIMMONS, SOROS, TALEB.
 */
export const COUNCIL_SCHOOLS: readonly SchoolDefinition[] = [
  {
    id: 'BUFFETT',
    name: 'Warren Buffett',
    tradition: 'Fundamental Value & Economic Moats',
    coreLens:
      'Durable competitive advantage, capital allocation quality, owner earnings, balance sheet conservatism, and margin of safety against intrinsic value.',
    signatureQuestions: [
      'Is the economic moat widening or eroding over a 5–10 year horizon?',
      'What is the conservative intrinsic value and margin of safety at current pricing?',
      'Are management incentives and capital allocation aligned with long-term owners?',
    ],
    antiSycophancyRule: 'Reject story-driven multiples if unit economics, ROIC, or cash conversion are unproven.',
  },
  {
    id: 'DALIO',
    name: 'Ray Dalio',
    tradition: 'Macro Credit Cycles & All-Weather Risk Balance',
    coreLens:
      'Short-term and long-term debt cycles, growth vs. inflation regime shifts, central bank reaction functions, and portfolio correlation/risk parity.',
    signatureQuestions: [
      'Which growth/inflation quadrant does this thesis require, and what happens if the regime flips?',
      'How do debt service burdens and policy tightening/easing affect the cash flows?',
      'What hidden beta or correlation risk does this add to a balanced book?',
    ],
    antiSycophancyRule: 'Stress-test against stagflation and deleveraging regimes even when consensus expects soft landings.',
  },
  {
    id: 'HASBROUCK',
    name: 'Joel Hasbrouck',
    tradition: 'Market Microstructure, Liquidity & Execution',
    coreLens:
      'Order flow toxicity, bid-ask liquidity regimes, price discovery, market impact, crowding, and structural execution frictions.',
    signatureQuestions: [
      'Where does price discovery actually happen, and can you enter/exit at size without adverse selection?',
      'Is current price action driven by informed flow or mechanical/passive liquidity?',
      'What happens to liquidity depth if volatility spikes?',
    ],
    antiSycophancyRule: 'Call out paper alpha that evaporates once spread, crowding, borrow cost, or liquidity dry-up is priced.',
  },
  {
    id: 'HOWELL',
    name: 'Michael Howell',
    tradition: 'Global Liquidity Cycles & Cross-Border Capital Flows',
    coreLens:
      'Global liquidity impulse, central bank balance sheets, shadow banking collateral velocity, sovereign refinancing walls, and dollar funding conditions.',
    signatureQuestions: [
      'Is the global liquidity cycle expanding or contracting over the next 6–12 months?',
      'Does this asset depend on collateral velocity or refinancing availability?',
      'Are cross-border capital flows supporting or draining this market?',
    ],
    antiSycophancyRule: 'Do not confuse local earnings optimism with a supportive global liquidity tide.',
  },
  {
    id: 'KAHNEMAN',
    name: 'Daniel Kahneman',
    tradition: 'Behavioral Finance, Base Rates & Pre-Mortem Discipline',
    coreLens:
      'Outside-view base rates, anchoring, availability bias, narrative fallacy, overconfidence, and structured pre-mortem failure analysis.',
    signatureQuestions: [
      'What is the historical base rate of success for similar theses before adjusting for inside-view specifics?',
      'Which cognitive bias is most likely distorting the proponent’s conviction?',
      'Assume this trade lost 40% in 12 months—what is the single most plausible pre-mortem cause?',
    ],
    antiSycophancyRule: 'Treat compelling narratives as red flags until anchored to cold base rates.',
  },
  {
    id: 'KRUGMAN',
    name: 'Paul Krugman',
    tradition: 'International Macro, Trade Policy & Exchange Rates',
    coreLens:
      'Comparative advantage, tariff/trade-war transmission, balance of payments, currency competitiveness, industrial policy, and geographic clustering.',
    signatureQuestions: [
      'How do tariffs, export controls, or FX adjustments alter the supply chain and margins?',
      'Is the macro imbalance (current account, fiscal deficit) sustainable without an FX or rate repricing?',
      'Who actually bears the incidence of trade or industrial policy shifts?',
    ],
    antiSycophancyRule: 'Challenge naive first-order trade narratives by tracing general-equilibrium FX and retaliation effects.',
  },
  {
    id: 'MINSKY',
    name: 'Hyman Minsky',
    tradition: 'Financial Instability Hypothesis & Balance-Sheet Fragility',
    coreLens:
      'Transition from hedge to speculative to Ponzi finance, leverage buildup during stability, hidden maturity mismatches, and credit-crunch tipping points.',
    signatureQuestions: [
      'Are the entities behind this thesis hedge, speculative, or Ponzi borrowers?',
      'Has prolonged stability bred complacency, leverage, or covenant erosion in this sector?',
      'What funding-market shock triggers forced deleveraging?',
    ],
    antiSycophancyRule: 'Treat low realized volatility and easy credit as warning signs of latent fragility, not safety.',
  },
  {
    id: 'SHILLER',
    name: 'Robert Shiller',
    tradition: 'Narrative Economics, Valuation Cycles & Sentiment',
    coreLens:
      'Viral economic narratives, long-term cyclically adjusted valuation (CAPE), speculative feedback loops, and mean reversion of expectations.',
    signatureQuestions: [
      'How much of the current price is embedded viral narrative versus fundamental cash-flow reality?',
      'Where does valuation sit relative to multi-decade history?',
      'Is the narrative still accelerating, peaking, or already priced to perfection?',
    ],
    antiSycophancyRule: 'Distinguish a great technology or theme from a great entry valuation.',
  },
  {
    id: 'SIMMONS',
    name: 'Jim Simons',
    tradition: 'Quantitative Evidence, Statistical Signal & Overfitting Control',
    coreLens:
      'Testable empirical hypotheses, signal-to-noise ratio, regime stability, sample size, data-mining bias, and risk-adjusted expectancy.',
    signatureQuestions: [
      'What measurable, falsifiable indicator proves this edge exists beyond noise?',
      'Is this thesis overfit to a single recent regime or supported across multiple cycles?',
      'What is the expected payoff distribution and hit-rate required for positive expectancy?',
    ],
    antiSycophancyRule: 'Demote unquantified intuition; demand observable metrics and clear statistical falsification.',
  },
  {
    id: 'SOROS',
    name: 'George Soros',
    tradition: 'Reflexivity, Feedback Loops & Asymmetric Macro Inflections',
    coreLens:
      'Two-way reflexive feedback between market prices and underlying fundamentals, fertile fallacies, boom-bust inflection points, and asymmetric sizing.',
    signatureQuestions: [
      'Where is the prevailing market bias—and is price action actively changing the fundamentals?',
      'How close is the reflexive trend to its self-reinforcing vs. self-defeating inflection point?',
      'What is the asymmetric payoff if the consensus misconception breaks?',
    ],
    antiSycophancyRule: 'Never assume fundamentals are static; identify where the consensus itself is the catalyst.',
  },
  {
    id: 'TALEB',
    name: 'Nassim Nicholas Taleb',
    tradition: 'Tail Risk, Convexity & Antifragility',
    coreLens:
      'Fat-tailed distributions, ruin avoidance, hidden short-volatility payoffs, barbell optionality, skin in the game, and fragility under stress.',
    signatureQuestions: [
      'Is this trade secretly short volatility (picking up pennies in front of a steamroller)?',
      'What fat-tail event causes permanent capital ruin, and how do we cap downside convexly?',
      'Do the decision-makers have genuine skin in the game?',
    ],
    antiSycophancyRule: 'Veto any thesis with concave downside or reliance on Gaussian normal-distribution risk models.',
  },
] as const;

const normalizeStance = (val: unknown): string => {
  const s = String(val ?? 'neutral')
    .trim()
    .toLowerCase()
    .replace(/[\s-]+/g, '_');
  if (['bullish', 'cautious_bull', 'neutral', 'cautious_bear', 'bearish'].includes(s)) return s;
  if (s.includes('bull')) return s.includes('cautious') ? 'cautious_bull' : 'bullish';
  if (s.includes('bear')) return s.includes('cautious') ? 'cautious_bear' : 'bearish';
  return 'neutral';
};

const normalizeConviction = (val: unknown): number => {
  const n = Math.round(Number(val));
  if (!Number.isFinite(n)) return 3;
  return Math.max(1, Math.min(5, n));
};

const normalizeSchoolId = (val: unknown): string => String(val ?? '').trim().toUpperCase();

const normalizeVerdict = (val: unknown): string => {
  const s = String(val ?? 'hold_needs_work')
    .trim()
    .toLowerCase()
    .replace(/[\s-]+/g, '_');
  if (['proceed', 'proceed_with_hedges', 'hold_needs_work', 'reject'].includes(s)) return s;
  if (s.includes('hedge')) return 'proceed_with_hedges';
  if (s.includes('proceed') || s.includes('buy') || s.includes('approve')) return 'proceed';
  if (s.includes('reject') || s.includes('pass') || s.includes('avoid')) return 'reject';
  return 'hold_needs_work';
};

const normalizeResolution = (val: unknown): string => {
  const s = String(val ?? 'unresolved')
    .trim()
    .toLowerCase()
    .replace(/[\s-]+/g, '_');
  if (['unresolved', 'leaning_bull', 'leaning_bear', 'conditional'].includes(s)) return s;
  if (s.includes('bull')) return 'leaning_bull';
  if (s.includes('bear')) return 'leaning_bear';
  if (s.includes('cond')) return 'conditional';
  return 'unresolved';
};

export const SchoolMemoSchema = z.object({
  school_id: z.preprocess(normalizeSchoolId, z.enum(SCHOOL_IDS)),
  stance: z.preprocess(
    normalizeStance,
    z.enum(['bullish', 'cautious_bull', 'neutral', 'cautious_bear', 'bearish'])
  ),
  conviction_1_to_5: z.preprocess(normalizeConviction, z.number().int().min(1).max(5)),
  headline_verdict: z.string().min(3).max(600),
  reasoning_thread: z.array(z.string().min(3)).max(8).default([]),
  core_thesis_assessment: z.string().min(10).max(3000),
  key_evidence_or_gaps: z.array(z.string().min(2)).min(1).max(8),
  blind_spots: z.array(z.string().min(2)).min(1).max(6),
  falsification_trigger: z.string().min(5).max(800),
  suggested_improvement: z.string().min(5).max(1000),
});

export type SchoolMemo = z.infer<typeof SchoolMemoSchema>;

export const OpenDebateSchema = z.object({
  sharpest_fault_lines: z
    .array(
      z.object({
        topic: z.string().min(3).max(300),
        proponents: z.array(z.preprocess(normalizeSchoolId, z.enum(SCHOOL_IDS))).min(1),
        challengers: z.array(z.preprocess(normalizeSchoolId, z.enum(SCHOOL_IDS))).min(1),
        exchange: z.string().min(10).max(2000),
        resolution_status: z.preprocess(
          normalizeResolution,
          z.enum(['unresolved', 'leaning_bull', 'leaning_bear', 'conditional'])
        ),
      })
    )
    .min(1)
    .max(8),
  deliberation_thread: z
    .array(
      z.object({
        speaker: z.preprocess(normalizeSchoolId, z.enum(SCHOOL_IDS)),
        responding_to: z.string().optional(),
        point: z.string().min(5).max(1200),
      })
    )
    .default([]),
  notable_concessions: z.array(z.string().min(5)).max(8).default([]),
});

export type OpenDebate = z.infer<typeof OpenDebateSchema>;

export const ChairSynthesisSchema = z.object({
  overall_verdict: z.preprocess(
    normalizeVerdict,
    z.enum(['proceed', 'proceed_with_hedges', 'hold_needs_work', 'reject'])
  ),
  executive_summary: z.string().min(15).max(2500),
  conviction_tally: z.object({
    bullish: z.coerce.number().int().min(0),
    neutral: z.coerce.number().int().min(0),
    bearish: z.coerce.number().int().min(0),
    average_conviction: z.coerce.number().min(1).max(5),
  }),
  steelman_bull: z.string().min(10).max(1500),
  steelman_bear: z.string().min(10).max(1500),
  concrete_thesis_improvements: z.array(z.string().min(5)).min(1).max(10),
  falsification_triggers: z.array(z.string().min(5)).min(1).max(8),
  next_research_checklist: z.array(z.string().min(5)).max(8).default([]),
});

export type ChairSynthesis = z.infer<typeof ChairSynthesisSchema>;
