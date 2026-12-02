import type { ChangeUnit } from '@/lib/market/instruments';

export interface DailyBar {
  date: string; // ISO date YYYY-MM-DD
  close: number;
}

export interface MarketMetrics {
  latestPrice: number | null;
  change1d: number | null; // % for pct instruments (e.g. 1.25 = +1.25%), bps for rates (e.g. 6.5 = +6.5 bps)
  zscore1y: number | null;
  lookbackDays: number;
  isOutlier: boolean;
  asOf: string | null;
}

const OUTLIER_THRESHOLD = 2.0;
const TRADING_DAYS_1Y = 252;

/**
 * Computes 1-day change (% or bps) and 1-year trailing z-score of daily moves.
 * Input bars should be sorted ascending by date (oldest -> newest).
 */
export function computeMarketMetrics(
  rawBars: DailyBar[],
  changeUnit: ChangeUnit,
  options?: { isTnxScaledBy10?: boolean }
): MarketMetrics {
  const validBars = rawBars
    .filter((b) => Number.isFinite(b.close) && b.close !== 0)
    .sort((a, b) => a.date.localeCompare(b.date));

  if (validBars.length === 0) {
    return {
      latestPrice: null,
      change1d: null,
      zscore1y: null,
      lookbackDays: 0,
      isOutlier: false,
      asOf: null,
    };
  }

  // Yahoo Finance ^TNX reports 10Y yield as percentage * 10 (e.g. 42.5 -> 4.25%)
  const normalize = (v: number): number => {
    if (options?.isTnxScaledBy10 && v > 20) {
      return v / 10;
    }
    return v;
  };

  const closes = validBars.map((b) => normalize(b.close));
  const latestPrice = round(closes[closes.length - 1]!, 4);
  const asOf = validBars[validBars.length - 1]!.date;

  if (closes.length < 2) {
    return {
      latestPrice,
      change1d: null,
      zscore1y: null,
      lookbackDays: closes.length,
      isOutlier: false,
      asOf,
    };
  }

  // Compute daily move series
  const moves: number[] = [];
  for (let i = 1; i < closes.length; i++) {
    const prev = closes[i - 1]!;
    const curr = closes[i]!;
    if (changeUnit === 'bps') {
      // Yield in percentage points -> basis points (* 100)
      moves.push((curr - prev) * 100);
    } else {
      moves.push(((curr - prev) / prev) * 100);
    }
  }

  const windowMoves = moves.slice(-TRADING_DAYS_1Y);
  const latestMove = windowMoves[windowMoves.length - 1]!;

  if (windowMoves.length < 20) {
    return {
      latestPrice,
      change1d: round(latestMove, 2),
      zscore1y: null,
      lookbackDays: windowMoves.length,
      isOutlier: false,
      asOf,
    };
  }

  const mean = windowMoves.reduce((sum, x) => sum + x, 0) / windowMoves.length;
  const variance =
    windowMoves.reduce((sum, x) => sum + (x - mean) ** 2, 0) / (windowMoves.length - 1);
  const stdDev = Math.sqrt(variance);

  if (!Number.isFinite(stdDev) || stdDev === 0) {
    return {
      latestPrice,
      change1d: round(latestMove, 2),
      zscore1y: 0,
      lookbackDays: windowMoves.length,
      isOutlier: false,
      asOf,
    };
  }

  const zscore = (latestMove - mean) / stdDev;
  return {
    latestPrice,
    change1d: round(latestMove, 2),
    zscore1y: round(zscore, 2),
    lookbackDays: windowMoves.length,
    isOutlier: Math.abs(zscore) >= OUTLIER_THRESHOLD,
    asOf,
  };
}

function round(value: number, decimals: number): number {
  const factor = 10 ** decimals;
  return Math.round(value * factor) / factor;
}
