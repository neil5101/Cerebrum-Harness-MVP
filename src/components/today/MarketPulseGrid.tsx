'use client';

import { RefreshCw, AlertTriangle, Radio } from 'lucide-react';
import { AstrolabePulseLoader } from '@/components/RenaissanceLoaders';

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
  streaming,
  onToggleStream,
  onRefresh,
}: {
  snapshots: MarketSnapshotView[];
  refreshing: boolean;
  streaming: boolean;
  onToggleStream: () => void;
  onRefresh: () => void;
}) {
  const latestFetch = snapshots.find((s) => s.fetched_at)?.fetched_at;

  return (
    <section className="rounded-xl border border-[#23262E] bg-[#121418] p-5">
      <div className="mb-4 flex flex-wrap items-center justify-between gap-3 border-b border-[#23262E] pb-3">
        <div>
          <h2 className="font-display text-lg font-semibold text-[#F2EFE9]">Global Market Pulse</h2>
          <p className="font-mono text-[11px] text-[#9E9A90]">
            14 INSTRUMENTS · 1D CHANGE (% / BPS) &amp; 1Y Z-SCORE
            {latestFetch ? ` · ${new Date(latestFetch).toLocaleTimeString()}` : ''}
          </p>
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={onToggleStream}
            className={`inline-flex items-center gap-1.5 rounded-lg border px-3 py-1.5 font-mono text-[11px] font-medium transition ${
              streaming
                ? 'border-[#4FA886]/50 bg-[#4FA886]/10 text-[#4FA886]'
                : 'border-[#23262E] bg-[#0E1014] text-[#9E9A90] hover:border-[#C9A86A]/40 hover:text-[#F2EFE9]'
            }`}
          >
            <Radio className={`h-3.5 w-3.5 ${streaming ? 'animate-pulse' : ''}`} />
            {streaming ? 'LIVE STREAM ON' : 'LIVE STREAM'}
          </button>

          <button
            type="button"
            onClick={onRefresh}
            disabled={refreshing}
            className="inline-flex items-center gap-1.5 rounded-lg border border-[#3A352A] bg-[#171A20] px-3 py-1.5 text-xs font-medium text-[#C9A86A] transition hover:border-[#C9A86A] disabled:opacity-50"
          >
            <RefreshCw className={`h-3.5 w-3.5 ${refreshing ? 'animate-spin' : ''}`} />
            {refreshing ? 'Refreshing...' : 'Refresh Markets'}
          </button>
        </div>
      </div>

      {refreshing && snapshots.every((s) => s.price == null) ? (
        <AstrolabePulseLoader />
      ) : (
        <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-3 lg:grid-cols-7">
          {snapshots.map((s) => {
            const isPositive = (s.change_1d ?? 0) > 0;
            const isNegative = (s.change_1d ?? 0) < 0;
            const changeColor = isPositive
              ? 'text-[#4FA886]'
              : isNegative
                ? 'text-[#E07A7A]'
                : 'text-[#9E9A90]';

            return (
              <div
                key={s.symbol}
                className={`rounded-lg border p-3 transition ${
                  s.is_outlier
                    ? 'border-[#D99B38]/60 bg-[#D99B38]/5'
                    : 'border-[#23262E] bg-[#0E1014] hover:border-[#3A352A]'
                }`}
              >
                <div className="flex items-center justify-between gap-1">
                  <span className="font-mono text-xs font-semibold tracking-wide text-[#F2EFE9]">
                    {s.symbol}
                  </span>
                  {s.is_outlier && (
                    <span
                      title="1Y Z-score outlier (|z| >= 2.0)"
                      className="rounded bg-[#D99B38]/20 px-1.5 py-0.5 font-mono text-[10px] font-semibold text-[#D99B38]"
                    >
                      2σ+
                    </span>
                  )}
                  {!s.is_outlier && s.is_stale && (
                    <AlertTriangle
                      className="h-3.5 w-3.5 text-[#69665F]"
                      aria-label="Stale or closed market data"
                    />
                  )}
                </div>

                <div className="mt-0.5 truncate text-[11px] text-[#69665F]">{s.display_name}</div>

                <div className="tabular-nums mt-2 font-mono text-sm font-semibold text-[#F2EFE9]">
                  {formatPrice(s)}
                </div>

                <div className="mt-1 flex items-center justify-between font-mono text-[11px]">
                  <span className={`tabular-nums font-medium ${changeColor}`}>
                    {formatChange(s)}
                  </span>
                  <span
                    className={`tabular-nums ${
                      s.is_outlier ? 'font-semibold text-[#D99B38]' : 'text-[#9E9A90]'
                    }`}
                  >
                    {formatZScore(s.zscore_1y)}
                  </span>
                </div>

                <div className="mt-1.5 flex items-center justify-between font-mono text-[10px] text-[#69665F]">
                  <span className="uppercase">{s.provider}</span>
                  <span>{s.as_of ? s.as_of.slice(5, 10) : '—'}</span>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </section>
  );
}
