import { describe, expect, it } from 'vitest';
import { computeNextRunAt, isMonitorDue } from '@/lib/monitor/cadence';

describe('HILT Monitor Cadence Scheduler', () => {
  const base = new Date('2026-12-02T10:00:00Z');

  it('computes accurate next_run_at for hourly, 6h, daily, and weekly cadences', () => {
    expect(computeNextRunAt('hourly', base).toISOString()).toBe('2026-12-02T11:00:00.000Z');
    expect(computeNextRunAt('6h', base).toISOString()).toBe('2026-12-02T16:00:00.000Z');
    expect(computeNextRunAt('daily', base).toISOString()).toBe('2026-12-03T10:00:00.000Z');
    expect(computeNextRunAt('weekly', base).toISOString()).toBe('2026-12-09T10:00:00.000Z');
  });

  it('respects paused status and idempotency lock TTL', () => {
    expect(
      isMonitorDue(
        { status: 'paused', next_run_at: '2026-12-02T09:00:00Z', locked_at: null },
        base
      )
    ).toBe(false);

    // Fresh lock (2 mins ago) -> not due
    expect(
      isMonitorDue(
        {
          status: 'active',
          next_run_at: '2026-12-02T09:00:00Z',
          locked_at: '2026-12-02T09:58:00Z',
        },
        base
      )
    ).toBe(false);

    // Stale lock (15 mins ago) -> eligible to recover
    expect(
      isMonitorDue(
        {
          status: 'active',
          next_run_at: '2026-12-02T09:00:00Z',
          locked_at: '2026-12-02T09:45:00Z',
        },
        base
      )
    ).toBe(true);
  });
});
