'use client';

import { RefreshCw, AlertTriangle } from 'lucide-react';

export interface MarketSnapshotView {
  symbol: string;
  display_name: string;
  asset_class: 'equity_index' | 'rates' | 'commodity';
  price: number | null;
  change_1d: number | null;
  change_unit: 'pct' | 'bps';
  zscore_1y: number | null;
  lookback_days: number;
  is_outlier: boolean;
  is_stale: boolean;
  provider: string;
  as_of: string | null;
  fetched_at: string | null;
}

function formatPrice(s: MarketSnapshotView): string {
  if (s.price == null) return '—';
  if (s.change_unit === 'bps') return `${s.price.toFixed(2)}%`;
  if (s.price >= 1000) return s.price.toLocaleString('en-US', { maximumFractionDigits: 1 });
  return s.price.toFixed(2);
}

function formatChange(s: MarketSnapshotView): string {
  if (s.change_1d == null) return '—';
  const sign = s.change_1d > 0 ? '+' : '';
  if (s.change_unit === 'bps') return `${sign}${s.change_1d.toFixed(1)} bps`;
  return `${sign}${s.change_1d.toFixed(2)}%`;
}

function formatZScore(z: number | null): string {
  if (z == null) return '—';
  const sign = z > 0 ? '+' : '';
  return `${sign}${z.toFixed(2)}σ`;
}

export function MarketPulseGrid({
  snapshots,
  refreshing,
  onRefresh,
}: {
  snapshots: MarketSnapshotView[];
  refreshing: boolean;
  onRefresh: () => void;
}) {
  const latestFetch = snapshots.find((s) => s.fetched_at)?.fetched_at;

  return (
    <section className="rounded-xl border border-[#232a37] bg-[#11151d] p-5">
      <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-base font-semibold text-white">Global Market Pulse</h2>
          <p className="text-xs text-[#9aa4b6]">
            14 core instruments · 1D change (% / bps) &amp; 1-year daily-move z-score
            {latestFetch ? ` · Updated ${new Date(latestFetch).toLocaleTimeString()}` : ''}
          </p>
        </div>

        <button
          type="button"
          onClick={onRefresh}
          disabled={refreshing}
          className="inline-flex items-center gap-1.5 rounded-lg border border-[#2a3344] bg-[#171c26] px-3 py-1.5 text-xs font-medium text-white transition hover:border-sky-500/50 disabled:opacity-50"
        >
          <RefreshCw className={`h-3.5 w-3.5 ${refreshing ? 'animate-spin' : ''}`} />
          {refreshing ? 'Refreshing...' : 'Refresh Markets'}
        </button>
      </div>

      <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-7">
        {snapshots.map((s) => {
          const isPositive = (s.change_1d ?? 0) > 0;
          const isNegative = (s.change_1d ?? 0) < 0;
          const changeColor = isPositive
            ? 'text-emerald-400'
            : isNegative
              ? 'text-rose-400'
              : 'text-[#9aa4b6]';

          return (
            <div
              key={s.symbol}
              className={`rounded-lg border p-3 transition ${
                s.is_outlier
                  ? 'border-amber-400/50 bg-amber-500/5'
                  : 'border-[#232a37] bg-[#0c0f15]'
              }`}
            >
              <div className="flex items-center justify-between gap-1">
                <span className="text-xs font-semibold tracking-wide text-white">{s.symbol}</span>
                {s.is_outlier && (
                  <span
                    title="1Y Z-score outlier (|z| >= 2.0)"
                    className="rounded bg-amber-500/20 px-1.5 py-0.5 text-[10px] font-semibold text-amber-300"
                  >
                    2σ+
                  </span>
                )}
                {!s.is_outlier && s.is_stale && (
                  <AlertTriangle
                    className="h-3.5 w-3.5 text-[#6b7689]"
                    aria-label="Stale or closed market data"
                  />
                )}
              </div>

              <div className="mt-0.5 truncate text-[11px] text-[#7c879b]">{s.display_name}</div>

              <div className="tabular-nums mt-2 text-sm font-semibold text-white">
                {formatPrice(s)}
              </div>

              <div className="mt-1 flex items-center justify-between text-[11px]">
                <span className={`tabular-nums font-medium ${changeColor}`}>{formatChange(s)}</span>
                <span
                  className={`tabular-nums ${
                    s.is_outlier ? 'font-semibold text-amber-300' : 'text-[#9aa4b6]'
                  }`}
                >
                  {formatZScore(s.zscore_1y)}
                </span>
              </div>

              <div className="mt-1.5 flex items-center justify-between text-[10px] text-[#5e697d]">
                <span className="uppercase">{s.provider}</span>
                <span>{s.as_of ? s.as_of.slice(5, 10) : '—'}</span>
              </div>
            </div>
          );
        })}
      </div>
    </section>
  );
}
