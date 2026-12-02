export const MONITOR_CADENCES = ['hourly', '6h', 'daily', 'weekly'] as const;
export type MonitorCadence = (typeof MONITOR_CADENCES)[number];

export type MonitorStatus = 'active' | 'paused';

const CADENCE_MS: Record<MonitorCadence, number> = {
  hourly: 60 * 60 * 1000,
  '6h': 6 * 60 * 60 * 1000,
  daily: 24 * 60 * 60 * 1000,
  weekly: 7 * 24 * 60 * 60 * 1000,
};

const LOCK_TTL_MS = 10 * 60 * 1000; // 10 minutes stale lock expiry

export function computeNextRunAt(cadence: MonitorCadence, from: Date = new Date()): Date {
  return new Date(from.getTime() + CADENCE_MS[cadence]);
}

export function isMonitorDue(
  monitor: {
    status: MonitorStatus;
    next_run_at: string;
    locked_at: string | null;
  },
  now: Date = new Date()
): boolean {
  if (monitor.status !== 'active') return false;
  const nextRun = Date.parse(monitor.next_run_at);
  if (Number.isNaN(nextRun) || nextRun > now.getTime()) return false;

  if (monitor.locked_at) {
    const locked = Date.parse(monitor.locked_at);
    if (!Number.isNaN(locked) && now.getTime() - locked < LOCK_TTL_MS) {
      return false;
    }
  }
  return true;
}
