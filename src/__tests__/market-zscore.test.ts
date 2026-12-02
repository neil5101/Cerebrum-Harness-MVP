import { describe, expect, it } from 'vitest';
import { CORE_INSTRUMENTS } from '@/lib/market/instruments';
import { computeMarketMetrics, type DailyBar } from '@/lib/market/zscore';

function generateBars(closes: number[]): DailyBar[] {
  const start = new Date('2025-01-01T00:00:00Z').getTime();
  return closes.map((close, idx) => ({
    date: new Date(start + idx * 86400000).toISOString().slice(0, 10),
    close,
  }));
}

describe('Market Pulse & 1Y Z-Score Engine', () => {
  it('includes all 14 required instruments including SPX, US10Y, US2Y, and CSI300', () => {
    const symbols = CORE_INSTRUMENTS.map((i) => i.symbol);
    expect(symbols).toEqual([
      'SPX',
      'NDQ',
      'RUS',
      'STOXX',
      'KOSPI',
      'SENSEX',
      'HSI',
      'CSI300',
      'N225',
      'US10Y',
      'US2Y',
      'GOLD',
      'SILVER',
      'OIL',
    ]);
  });

  it('computes 1D % change and flags a >= 2 sigma outlier on equity indices', () => {
    // 60 steady alternating +0.1% / -0.1% days followed by a +4% jump
    const closes = [100];
    for (let i = 1; i <= 60; i++) {
      const prev = closes[i - 1]!;
      closes.push(prev * (i % 2 === 0 ? 1.001 : 0.999));
    }
    closes.push(closes[closes.length - 1]! * 1.04);

    const metrics = computeMarketMetrics(generateBars(closes), 'pct');
    expect(metrics.change1d).toBeCloseTo(4.0, 1);
    expect(metrics.zscore1y).not.toBeNull();
    expect(metrics.zscore1y!).toBeGreaterThan(2.0);
    expect(metrics.isOutlier).toBe(true);
  });

  it('normalizes Yahoo ^TNX (scaled by 10) and reports 1D change in bps', () => {
    const closes = Array.from({ length: 30 }, (_, i) => 42.0 + (i % 2 === 0 ? 0.1 : -0.1));
    closes.push(43.5); // 4.21% -> 4.35% = +14 bps (actually prev is 41.9 -> 4.19% -> 4.35% = +16 bps)
    const metrics = computeMarketMetrics(generateBars(closes), 'bps', { isTnxScaledBy10: true });
    expect(metrics.latestPrice).toBeCloseTo(4.35, 2);
    expect(metrics.change1d).toBeCloseTo(16, 1);
    expect(metrics.isOutlier).toBe(true);
  });

  it('handles zero-variance flat series safely without NaN', () => {
    const closes = Array.from({ length: 30 }, () => 2000);
    const metrics = computeMarketMetrics(generateBars(closes), 'pct');
    expect(metrics.change1d).toBe(0);
    expect(metrics.zscore1y).toBe(0);
    expect(metrics.isOutlier).toBe(false);
  });

  it('returns null z-score when fewer than 20 daily moves exist', () => {
    const metrics = computeMarketMetrics(generateBars([100, 102, 101]), 'pct');
    expect(metrics.latestPrice).toBe(101);
    expect(metrics.change1d).toBeCloseTo(-0.98, 1);
    expect(metrics.zscore1y).toBeNull();
  });
});
