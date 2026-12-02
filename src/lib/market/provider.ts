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
  const res = await fetch(url, { cache: 'no-store' });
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

/**
 * Direct Yahoo Finance v8 Chart JSON fetch (no crumb/cookie handshake required,
 * reliable on Vercel serverless IPs, with query1 -> query2 mirror fallback).
 */
async function fetchYahooV8Chart(yahooSymbol: string): Promise<DailyBar[]> {
  const hosts = ['query1.finance.yahoo.com', 'query2.finance.yahoo.com'];
  let lastErr: Error | null = null;

  for (const host of hosts) {
    try {
      const url = `https://${host}/v8/finance/chart/${encodeURIComponent(
        yahooSymbol
      )}?range=1y&interval=1d&includePrePost=false`;

      const res = await fetch(url, {
        cache: 'no-store',
        headers: {
          'User-Agent':
            'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36',
          Accept: 'application/json',
        },
      });

      if (!res.ok) {
        lastErr = new Error(`Yahoo ${host} returned ${res.status}`);
        continue;
      }

      const json = (await res.json()) as {
        chart?: {
          result?: Array<{
            meta?: { regularMarketPrice?: number; regularMarketTime?: number };
            timestamp?: number[];
            indicators?: {
              quote?: Array<{ close?: Array<number | null> }>;
            };
          }>;
        };
      };

      const series = json.chart?.result?.[0];
      const timestamps = series?.timestamp ?? [];
      const closes = series?.indicators?.quote?.[0]?.close ?? [];
      const bars: DailyBar[] = [];

      for (let i = 0; i < timestamps.length; i++) {
        const ts = timestamps[i];
        const close = closes[i];
        if (typeof ts === 'number' && typeof close === 'number' && Number.isFinite(close)) {
          bars.push({
            date: new Date(ts * 1000).toISOString().slice(0, 10),
            close,
          });
        }
      }

      // Overlay live intraday regularMarketPrice if fresher than the last daily bar
      const livePrice = series?.meta?.regularMarketPrice;
      const liveTime = series?.meta?.regularMarketTime;
      if (typeof livePrice === 'number' && Number.isFinite(livePrice) && typeof liveTime === 'number') {
        const liveDate = new Date(liveTime * 1000).toISOString().slice(0, 10);
        const last = bars[bars.length - 1];
        if (last && last.date === liveDate) {
          bars[bars.length - 1] = { date: liveDate, close: livePrice };
        } else {
          bars.push({ date: liveDate, close: livePrice });
        }
      }

      if (bars.length > 0) return bars;
    } catch (err) {
      lastErr = err instanceof Error ? err : new Error(String(err));
    }
  }

  throw lastErr ?? new Error(`Yahoo v8 chart returned no data for ${yahooSymbol}`);
}

const yahooProvider: MarketDataProvider = {
  name: 'yahoo',
  async fetchDailyHistory(instrument, days) {
    try {
      return await fetchYahooV8Chart(instrument.yahooSymbol);
    } catch {
      // Secondary fallback via yahoo-finance2 library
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
    }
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
