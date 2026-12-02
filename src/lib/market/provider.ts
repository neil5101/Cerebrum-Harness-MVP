import yahooFinance from 'yahoo-finance2';
import { CORE_INSTRUMENTS, type InstrumentDefinition } from '@/lib/market/instruments';
import { computeMarketMetrics, type DailyBar } from '@/lib/market/zscore';
import { getOptionalEnv } from '@/lib/env';

export interface MarketSnapshotRecord {
  symbol: string;
  display_name: string;
  asset_class: InstrumentDefinition['assetClass'];
  price: number | null;
  change_1d: number | null;
  change_unit: InstrumentDefinition['changeUnit'];
  zscore_1y: number | null;
  lookback_days: number;
  is_outlier: boolean;
  is_stale: boolean;
  provider: 'yahoo' | 'fred' | 'lseg' | 'fallback';
  as_of: string | null;
  fetched_at: string;
}

export interface MarketDataProvider {
  name: 'yahoo' | 'lseg';
  fetchDailyHistory(instrument: InstrumentDefinition, days: number): Promise<DailyBar[]>;
}

/**
 * Default Vercel-native provider using yahoo-finance2 (Node equivalent of yfinance).
 * Falls back to public FRED CSV for 2Y/10Y Treasury yields when Yahoo fails.
 */
async function fetchFredSeries(seriesId: string): Promise<DailyBar[]> {
  const url = `https://fred.stlouisfed.org/graph/fredgraph.csv?id=${encodeURIComponent(seriesId)}`;
  const res = await fetch(url, { next: { revalidate: 3600 } });
  if (!res.ok) throw new Error(`FRED fetch failed (${res.status})`);
  const csv = await res.text();
  const lines = csv.trim().split(/\r?\n/).slice(1);
  const bars: DailyBar[] = [];
  for (const line of lines) {
    const [date, val] = line.split(',');
    if (!date || !val || val === '.') continue;
    const close = Number(val);
    if (Number.isFinite(close)) {
      bars.push({ date: date.trim(), close });
    }
  }
  return bars.slice(-300);
}

const yahooProvider: MarketDataProvider = {
  name: 'yahoo',
  async fetchDailyHistory(instrument, days) {
    const period1 = new Date(Date.now() - days * 24 * 60 * 60 * 1000);
    const result = await yahooFinance.chart(instrument.yahooSymbol, {
      period1,
      interval: '1d',
    });
    const quotes = result.quotes ?? [];
    const bars: DailyBar[] = [];
    for (const q of quotes) {
      if (q.date && typeof q.close === 'number' && Number.isFinite(q.close)) {
        bars.push({
          date: new Date(q.date).toISOString().slice(0, 10),
          close: q.close,
        });
      }
    }
    return bars;
  },
};

/**
 * Pluggable LSEG REST adapter seam. Activated automatically when LSEG_API_BASE_URL + LSEG_API_KEY are set.
 */
const lsegProvider: MarketDataProvider = {
  name: 'lseg',
  async fetchDailyHistory(instrument, days) {
    const baseUrl = getOptionalEnv('LSEG_API_BASE_URL');
    const apiKey = getOptionalEnv('LSEG_API_KEY');
    if (!baseUrl || !apiKey) {
      throw new Error('LSEG API credentials not configured');
    }
    const res = await fetch(
      `${baseUrl.replace(/\/$/, '')}/timeseries?ric=${encodeURIComponent(instrument.lsegRic)}&days=${days}`,
      {
        headers: { Authorization: `Bearer ${apiKey}` },
      }
    );
    if (!res.ok) {
      throw new Error(`LSEG timeseries error (${res.status}) for ${instrument.lsegRic}`);
    }
    const payload = (await res.json()) as { bars?: DailyBar[] };
    return payload.bars ?? [];
  },
};

export function getActiveMarketProvider(): MarketDataProvider {
  if (getOptionalEnv('LSEG_API_BASE_URL') && getOptionalEnv('LSEG_API_KEY')) {
    return lsegProvider;
  }
  return yahooProvider;
}

export async function fetchAllMarketSnapshots(
  provider: MarketDataProvider = getActiveMarketProvider()
): Promise<MarketSnapshotRecord[]> {
  const fetchedAt = new Date().toISOString();

  const results = await Promise.all(
    CORE_INSTRUMENTS.map(async (inst): Promise<MarketSnapshotRecord> => {
      let bars: DailyBar[] = [];
      let usedProvider: MarketSnapshotRecord['provider'] = provider.name;

      try {
        bars = await provider.fetchDailyHistory(inst, 400);
      } catch {
        // Fallback to FRED for US Treasury yields if Yahoo 2YY=F / ^TNX fails
        if (inst.fredSeriesId) {
          try {
            bars = await fetchFredSeries(inst.fredSeriesId);
            usedProvider = 'fred';
          } catch {
            bars = [];
          }
        }
      }

      if (bars.length === 0) {
        return {
          symbol: inst.symbol,
          display_name: inst.displayName,
          asset_class: inst.assetClass,
          price: null,
          change_1d: null,
          change_unit: inst.changeUnit,
          zscore_1y: null,
          lookback_days: 0,
          is_outlier: false,
          is_stale: true,
          provider: 'fallback',
          as_of: null,
          fetched_at: fetchedAt,
        };
      }

      const metrics = computeMarketMetrics(bars, inst.changeUnit, {
        isTnxScaledBy10: inst.yahooSymbol === '^TNX' && usedProvider === 'yahoo',
      });

      const isStale = metrics.asOf
        ? Date.now() - new Date(metrics.asOf).getTime() > 5 * 24 * 60 * 60 * 1000
        : true;

      return {
        symbol: inst.symbol,
        display_name: inst.displayName,
        asset_class: inst.assetClass,
        price: metrics.latestPrice,
        change_1d: metrics.change1d,
        change_unit: inst.changeUnit,
        zscore_1y: metrics.zscore1y,
        lookback_days: metrics.lookbackDays,
        is_outlier: metrics.isOutlier,
        is_stale: isStale,
        provider: usedProvider,
        as_of: metrics.asOf ? `${metrics.asOf}T00:00:00Z` : null,
        fetched_at: fetchedAt,
      };
    })
  );

  return results;
}
