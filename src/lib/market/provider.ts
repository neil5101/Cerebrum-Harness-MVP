import yahooFinance from 'yahoo-finance2';
import { CORE_INSTRUMENTS, type InstrumentDefinition } from '@/lib/market/instruments';
import { computeMarketMetrics, type DailyBar } from '@/lib/market/zscore';
import {
  fetchLsegDailyHistory,
  fetchLsegLiveQuotes,
  isLsegConfigured,
} from '@/lib/market/lseg';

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

const lsegProvider: MarketDataProvider = {
  name: 'lseg',
  async fetchDailyHistory(instrument, days) {
    return fetchLsegDailyHistory(instrument, Math.min(days, 300));
  },
};

export function getActiveMarketProvider(): MarketDataProvider {
  if (isLsegConfigured()) {
    return lsegProvider;
  }
  return yahooProvider;
}

export async function fetchAllMarketSnapshots(
  provider: MarketDataProvider = getActiveMarketProvider()
): Promise<MarketSnapshotRecord[]> {
  const fetchedAt = new Date().toISOString();

  // If LSEG is configured, also pull live intraday quotes in one batch call
  let liveLsegQuotes = new Map<string, { price: number; asOf: string }>();
  if (provider.name === 'lseg') {
    liveLsegQuotes = await fetchLsegLiveQuotes(CORE_INSTRUMENTS.map((i) => i.lsegRic)).catch(
      () => new Map()
    );
  }

  const results = await Promise.all(
    CORE_INSTRUMENTS.map(async (inst): Promise<MarketSnapshotRecord> => {
      let bars: DailyBar[] = [];
      let usedProvider: MarketSnapshotRecord['provider'] = provider.name;

      try {
        bars = await provider.fetchDailyHistory(inst, 400);
      } catch {
        // Fallback: if LSEG failed for one RIC, try Yahoo; if Yahoo failed for rates, try FRED
        if (provider.name === 'lseg') {
          try {
            bars = await yahooProvider.fetchDailyHistory(inst, 400);
            usedProvider = 'yahoo';
          } catch {
            bars = [];
          }
        }
        if (bars.length === 0 && inst.fredSeriesId) {
          try {
            bars = await fetchFredSeries(inst.fredSeriesId);
            usedProvider = 'fred';
          } catch {
            bars = [];
          }
        }
      }

      // Overlay live intraday LSEG quote onto today's bar if available
      const liveQuote = liveLsegQuotes.get(inst.lsegRic);
      if (liveQuote && bars.length > 0) {
        const todayStr = liveQuote.asOf.slice(0, 10);
        const lastBar = bars[bars.length - 1]!;
        if (lastBar.date === todayStr) {
          bars[bars.length - 1] = { date: todayStr, close: liveQuote.price };
        } else {
          bars.push({ date: todayStr, close: liveQuote.price });
        }
        usedProvider = 'lseg';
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
        as_of: liveQuote?.asOf ?? (metrics.asOf ? `${metrics.asOf}T00:00:00Z` : null),
        fetched_at: fetchedAt,
      };
    })
  );

  return results;
}
