import { getOptionalEnv } from '@/lib/env';
import type { DailyBar } from '@/lib/market/zscore';
import type { InstrumentDefinition } from '@/lib/market/instruments';
import type { NormalizedMacroEvent } from '@/lib/macro/parser';

const DEFAULT_RDP_BASE = 'https://api.refinitiv.com';

interface CachedToken {
  accessToken: string;
  expiresAtMs: number;
}

let cachedRdpToken: CachedToken | null = null;

export function isLsegConfigured(): boolean {
  const hasPasswordGrant = Boolean(
    getOptionalEnv('LSEG_APP_KEY') &&
      getOptionalEnv('LSEG_USERNAME') &&
      getOptionalEnv('LSEG_PASSWORD')
  );
  const hasDirectKey = Boolean(getOptionalEnv('LSEG_API_KEY'));
  return hasPasswordGrant || hasDirectKey;
}

function getRdpBaseUrl(): string {
  return (getOptionalEnv('LSEG_API_BASE_URL') ?? DEFAULT_RDP_BASE).replace(/\/$/, '');
}

/**
 * Acquires a valid LSEG Data Platform (RDP) Bearer token via either:
 * 1) OAuth2 Password Grant (LSEG_APP_KEY + LSEG_USERNAME + LSEG_PASSWORD), cached until expiry
 * 2) Direct LSEG_API_KEY bearer token
 */
export async function getLsegAccessToken(): Promise<string> {
  const directKey = getOptionalEnv('LSEG_API_KEY');
  const appKey = getOptionalEnv('LSEG_APP_KEY');
  const username = getOptionalEnv('LSEG_USERNAME');
  const password = getOptionalEnv('LSEG_PASSWORD');

  if (appKey && username && password) {
    if (cachedRdpToken && Date.now() < cachedRdpToken.expiresAtMs - 60_000) {
      return cachedRdpToken.accessToken;
    }

    const params = new URLSearchParams({
      grant_type: 'password',
      username,
      password,
      client_id: appKey,
      scope: 'trapi',
      takeExclusiveSignOnControl: 'true',
    });

    const res = await fetch(`${getRdpBaseUrl()}/auth/oauth2/v1/token`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
      body: params.toString(),
    });

    if (!res.ok) {
      const body = await res.text().catch(() => '');
      throw new Error(`LSEG OAuth2 token error (${res.status}): ${body.slice(0, 250)}`);
    }

    const json = (await res.json()) as { access_token?: string; expires_in?: number | string };
    if (!json.access_token) {
      throw new Error('LSEG OAuth2 response missing access_token');
    }

    const ttlSec = Number(json.expires_in ?? 600);
    cachedRdpToken = {
      accessToken: json.access_token,
      expiresAtMs: Date.now() + ttlSec * 1000,
    };
    return cachedRdpToken.accessToken;
  }

  if (directKey) {
    return directKey;
  }

  throw new Error('LSEG credentials not configured (set LSEG_APP_KEY + LSEG_USERNAME + LSEG_PASSWORD or LSEG_API_KEY)');
}

/**
 * Fetches 1-year daily interday closes from LSEG Data Platform Historical Pricing API.
 */
export async function fetchLsegDailyHistory(
  instrument: InstrumentDefinition,
  days = 260
): Promise<DailyBar[]> {
  const token = await getLsegAccessToken();
  const url = `${getRdpBaseUrl()}/data/historical-pricing/v1/views/interday-summaries/${encodeURIComponent(
    instrument.lsegRic
  )}?interval=P1D&count=${days}`;

  const res = await fetch(url, {
    headers: { Authorization: `Bearer ${token}` },
  });

  if (!res.ok) {
    throw new Error(`LSEG historical pricing failed (${res.status}) for ${instrument.lsegRic}`);
  }

  const payload = (await res.json()) as Array<{
    headers?: Array<{ name?: string }>;
    data?: Array<Array<string | number | null>>;
  }>;

  const series = payload?.[0];
  if (!series?.headers || !series?.data) return [];

  const headerNames = series.headers.map((h) => (h.name ?? '').toUpperCase());
  const dateIdx = headerNames.findIndex((n) => n === 'DATE' || n === 'EVENT_DATE');
  const closeIdx = headerNames.findIndex((n) =>
    ['TRDPRC_1', 'SETTLE', 'BID', 'PRIMACT_1', 'MID_PRICE', 'CLOSE'].includes(n)
  );

  if (dateIdx === -1 || closeIdx === -1) return [];

  const bars: DailyBar[] = [];
  for (const row of series.data) {
    const rawDate = row[dateIdx];
    const rawClose = row[closeIdx];
    if (typeof rawDate === 'string' && typeof rawClose === 'number' && Number.isFinite(rawClose)) {
      bars.push({ date: rawDate.slice(0, 10), close: rawClose });
    }
  }
  return bars;
}

/**
 * Fetches live intraday pricing snapshots from LSEG Pricing Snapshot API.
 */
export async function fetchLsegLiveQuotes(
  rics: string[]
): Promise<Map<string, { price: number; asOf: string }>> {
  const token = await getLsegAccessToken();
  const url = `${getRdpBaseUrl()}/data/pricing/snapshots/v1/?universe=${encodeURIComponent(
    rics.join(',')
  )}&fields=TRDPRC_1,BID,ASK,PRIMACT_1,HST_CLOSE`;

  const res = await fetch(url, {
    headers: { Authorization: `Bearer ${token}` },
  });

  const quotes = new Map<string, { price: number; asOf: string }>();
  if (!res.ok) return quotes;

  const payload = (await res.json()) as Array<{
    Key?: { Name?: string };
    Fields?: Record<string, number | string | null>;
  }>;

  const nowIso = new Date().toISOString();
  for (const item of payload ?? []) {
    const ric = item.Key?.Name;
    const f = item.Fields;
    if (!ric || !f) continue;
    const candidate = f.TRDPRC_1 ?? f.PRIMACT_1 ?? f.BID ?? f.HST_CLOSE;
    if (typeof candidate === 'number' && Number.isFinite(candidate)) {
      quotes.set(ric, { price: candidate, asOf: nowIso });
    }
  }
  return quotes;
}

/**
 * Fetches upcoming US/EU/JP/IN economic events from LSEG Economic Calendar API (when entitled).
 */
export async function fetchLsegMacroCalendar(): Promise<NormalizedMacroEvent[]> {
  const token = await getLsegAccessToken();
  const start = new Date(Date.now() - 24 * 60 * 60 * 1000).toISOString();
  const end = new Date(Date.now() + 14 * 24 * 60 * 60 * 1000).toISOString();

  const url = `${getRdpBaseUrl()}/data/economic-calendar/v1/events?start=${encodeURIComponent(
    start
  )}&end=${encodeURIComponent(end)}&countries=US,EU,JP,IN`;

  const res = await fetch(url, {
    headers: { Authorization: `Bearer ${token}` },
  });

  if (!res.ok) {
    throw new Error(`LSEG economic calendar error (${res.status})`);
  }

  const json = (await res.json()) as {
    data?: Array<{
      country?: string;
      eventName?: string;
      releaseDate?: string;
      importance?: string;
      actual?: string | number | null;
      forecast?: string | number | null;
      prior?: string | number | null;
    }>;
  };

  const allowed = new Set(['US', 'EU', 'JP', 'IN']);
  return (json.data ?? [])
    .filter((ev) => ev.country && allowed.has(ev.country.toUpperCase()) && ev.eventName && ev.releaseDate)
    .map((ev) => ({
      region: ev.country!.toUpperCase() as 'US' | 'EU' | 'JP' | 'IN',
      event_name: ev.eventName!.trim(),
      release_at: new Date(ev.releaseDate!).toISOString(),
      importance:
        ev.importance?.toLowerCase() === 'high'
          ? 'high'
          : ev.importance?.toLowerCase() === 'low'
            ? 'low'
            : 'medium',
      actual: ev.actual != null ? String(ev.actual) : null,
      consensus: ev.forecast != null ? String(ev.forecast) : null,
      prior: ev.prior != null ? String(ev.prior) : null,
      source: 'lseg' as const,
    }));
}
