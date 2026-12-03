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

import { CORE_LSEG_MACRO_RICS } from '@/lib/macro/lseg-universe';

/**
 * Fetches upcoming US/EU/JP/IN economic events from LSEG:
 * 1) Tries RDP Economic Calendar API (/data/economic-calendar/v1/events)
 * 2) Automatically falls back to querying the curated =ECI RICs directly via
 *    /data/pricing/snapshots/v1/ (which works on standard RDP Pricing entitlements).
 */
export async function fetchLsegMacroCalendar(): Promise<NormalizedMacroEvent[]> {
  const token = await getLsegAccessToken();
  const start = new Date(Date.now() - 24 * 60 * 60 * 1000).toISOString();
  const end = new Date(Date.now() + 14 * 24 * 60 * 60 * 1000).toISOString();

  // Path 1: RDP Economic Calendar endpoint
  try {
    const url = `${getRdpBaseUrl()}/data/economic-calendar/v1/events?start=${encodeURIComponent(
      start
    )}&end=${encodeURIComponent(end)}&countries=US,EU,JP,IN`;

    const res = await fetch(url, {
      headers: { Authorization: `Bearer ${token}` },
    });

    if (res.ok) {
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
      const parsed = (json.data ?? [])
        .filter(
          (ev) =>
            ev.country &&
            allowed.has(ev.country.toUpperCase()) &&
            ev.eventName &&
            ev.releaseDate
        )
        .map((ev) => ({
          region: ev.country!.toUpperCase() as 'US' | 'EU' | 'JP' | 'IN',
          event_name: ev.eventName!.trim(),
          release_at: new Date(ev.releaseDate!).toISOString(),
          importance: (ev.importance?.toLowerCase() === 'high'
            ? 'high'
            : ev.importance?.toLowerCase() === 'low'
              ? 'low'
              : 'medium') as 'high' | 'medium' | 'low',
          actual: ev.actual != null ? String(ev.actual) : null,
          consensus: ev.forecast != null ? String(ev.forecast) : null,
          prior: ev.prior != null ? String(ev.prior) : null,
          source: 'lseg' as const,
        }));

      if (parsed.length > 0) return parsed;
    }
  } catch {
    // Fall through to =ECI pricing snapshot query
  }

  // Path 2: Query curated =ECI RICs directly via RDP Pricing Snapshot API
  const universe = CORE_LSEG_MACRO_RICS.map((m) => m.ric).join(',');
  const snapUrl = `${getRdpBaseUrl()}/data/pricing/snapshots/v1/?universe=${encodeURIComponent(
    universe
  )}&fields=DSPLY_NAME,ECON_ACT,ECON_PRIOR,RTRS_POLL,NDOR_1,VALUE_DT1`;

  const snapRes = await fetch(snapUrl, {
    headers: { Authorization: `Bearer ${token}` },
  });

  if (!snapRes.ok) {
    const body = await snapRes.text().catch(() => '');
    throw new Error(`LSEG =ECI snapshot failed (${snapRes.status}): ${body.slice(0, 200)}`);
  }

  const snapPayload = (await snapRes.json()) as Array<{
    Key?: { Name?: string };
    Fields?: Record<string, string | number | null>;
  }>;

  const metaByRic = new Map(CORE_LSEG_MACRO_RICS.map((m) => [m.ric, m]));
  const events: NormalizedMacroEvent[] = [];

  for (const item of snapPayload ?? []) {
    const ric = item.Key?.Name;
    const f = item.Fields;
    if (!ric || !f) continue;
    const meta = metaByRic.get(ric);
    if (!meta) continue;

    const rawDate = f.NDOR_1 ?? f.VALUE_DT1;
    const parsedDate = rawDate ? Date.parse(String(rawDate)) : Number.NaN;
    const releaseAt = Number.isNaN(parsedDate)
      ? new Date().toISOString()
      : new Date(parsedDate).toISOString();

    events.push({
      region: meta.region,
      event_name: meta.name,
      release_at: releaseAt,
      importance: meta.importance,
      actual: f.ECON_ACT != null && String(f.ECON_ACT).trim() !== '' ? String(f.ECON_ACT) : null,
      consensus:
        f.RTRS_POLL != null && String(f.RTRS_POLL).trim() !== '' ? String(f.RTRS_POLL) : null,
      prior:
        f.ECON_PRIOR != null && String(f.ECON_PRIOR).trim() !== '' ? String(f.ECON_PRIOR) : null,
      source: 'lseg',
    });
  }

  return events;
}
