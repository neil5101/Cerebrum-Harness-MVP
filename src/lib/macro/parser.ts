import { z } from 'zod';

export const ALLOWED_REGIONS = ['US', 'EU', 'JP', 'IN'] as const;
export type MacroRegion = (typeof ALLOWED_REGIONS)[number];

export const MacroEventInputSchema = z.object({
  region: z.enum(ALLOWED_REGIONS),
  event_name: z.string().min(2).max(200),
  release_at: z.string().refine((v) => !Number.isNaN(Date.parse(v)), {
    message: 'release_at must be a valid ISO date/timestamp',
  }),
  importance: z.enum(['high', 'medium', 'low']).default('medium'),
  actual: z.string().nullable().optional().default(null),
  consensus: z.string().nullable().optional().default(null),
  prior: z.string().nullable().optional().default(null),
  source: z.enum(['upload', 'lseg']).default('upload'),
});

export type NormalizedMacroEvent = z.infer<typeof MacroEventInputSchema>;

export interface MacroParseResult {
  events: NormalizedMacroEvent[];
  errors: Array<{ row: number; message: string }>;
}

const REGION_ALIASES: Record<string, MacroRegion> = {
  US: 'US',
  USA: 'US',
  'UNITED STATES': 'US',
  EU: 'EU',
  EUR: 'EU',
  EUROZONE: 'EU',
  'EURO AREA': 'EU',
  JP: 'JP',
  JPN: 'JP',
  JAPAN: 'JP',
  IN: 'IN',
  IND: 'IN',
  INDIA: 'IN',
};

function normalizeRegion(raw: string): MacroRegion | null {
  const key = raw.trim().toUpperCase();
  return REGION_ALIASES[key] ?? null;
}

function normalizeImportance(raw?: string): 'high' | 'medium' | 'low' {
  const v = (raw ?? '').trim().toLowerCase();
  if (v === 'high' || v === '3' || v === 'critical') return 'high';
  if (v === 'low' || v === '1') return 'low';
  return 'medium';
}

function parseCsvLine(line: string): string[] {
  const fields: string[] = [];
  let current = '';
  let inQuotes = false;
  for (let i = 0; i < line.length; i++) {
    const ch = line[i]!;
    if (ch === '"') {
      if (inQuotes && line[i + 1] === '"') {
        current += '"';
        i++;
      } else {
        inQuotes = !inQuotes;
      }
    } else if (ch === ',' && !inQuotes) {
      fields.push(current.trim());
      current = '';
    } else {
      current += ch;
    }
  }
  fields.push(current.trim());
  return fields;
}

/**
 * Parses either a JSON array or CSV string of macro calendar events for US, EU, JP, IN.
 */
export function parseMacroCalendar(
  content: string,
  format: 'csv' | 'json',
  source: 'upload' | 'lseg' = 'upload'
): MacroParseResult {
  const events: NormalizedMacroEvent[] = [];
  const errors: Array<{ row: number; message: string }> = [];

  if (format === 'json') {
    let parsed: unknown;
    try {
      parsed = JSON.parse(content);
    } catch (err) {
      return {
        events: [],
        errors: [{ row: 0, message: `Invalid JSON: ${err instanceof Error ? err.message : String(err)}` }],
      };
    }

    const rows = Array.isArray(parsed) ? parsed : (parsed as { events?: unknown[] })?.events;
    if (!Array.isArray(rows)) {
      return { events: [], errors: [{ row: 0, message: 'JSON must be an array or { events: [...] }' }] };
    }

    rows.forEach((rawRow, idx) => {
      const r = rawRow as Record<string, unknown>;
      const region = normalizeRegion(String(r.region ?? r.country ?? ''));
      if (!region) {
        errors.push({ row: idx + 1, message: `Unsupported region: ${String(r.region ?? r.country ?? '')}` });
        return;
      }
      const res = MacroEventInputSchema.safeParse({
        region,
        event_name: String(r.event_name ?? r.event ?? r.indicator ?? '').trim(),
        release_at: String(r.release_at ?? r.date ?? r.time ?? '').trim(),
        importance: normalizeImportance(String(r.importance ?? '')),
        actual: r.actual != null && String(r.actual).trim() !== '' ? String(r.actual).trim() : null,
        consensus: r.consensus != null && String(r.consensus).trim() !== '' ? String(r.consensus).trim() : null,
        prior: r.prior != null && String(r.prior).trim() !== '' ? String(r.prior).trim() : null,
        source,
      });
      if (!res.success) {
        errors.push({ row: idx + 1, message: res.error.issues.map((i) => i.message).join('; ') });
      } else {
        events.push({ ...res.data, release_at: new Date(res.data.release_at).toISOString() });
      }
    });
    return { events, errors };
  }

  // CSV parsing
  const lines = content
    .split(/\r?\n/)
    .map((l) => l.trim())
    .filter((l) => l.length > 0);

  if (lines.length < 2) {
    return { events: [], errors: [{ row: 0, message: 'CSV must include a header row and at least one data row.' }] };
  }

  const headers = parseCsvLine(lines[0]!).map((h) => h.toLowerCase().replace(/\s+/g, '_'));
  const col = (row: string[], names: string[]): string => {
    for (const name of names) {
      const i = headers.indexOf(name);
      if (i !== -1 && row[i] !== undefined) return row[i]!;
    }
    return '';
  };

  for (let i = 1; i < lines.length; i++) {
    const fields = parseCsvLine(lines[i]!);
    const rawRegion = col(fields, ['region', 'country', 'country/region', 'economy']);
    const region = normalizeRegion(rawRegion);
    if (!region) {
      errors.push({ row: i + 1, message: `Unsupported region "${rawRegion}" (allowed: US, EU, JP, IN)` });
      continue;
    }

    const res = MacroEventInputSchema.safeParse({
      region,
      event_name: col(fields, ['event_name', 'indicator_name', 'event', 'indicator', 'name']),
      release_at: col(fields, ['release_at', 'gmt_start_date', 'date', 'datetime', 'timestamp']),
      importance: normalizeImportance(col(fields, ['importance', 'relevance', 'impact', 'tier'])),
      actual: col(fields, ['actual']) || null,
      consensus: col(fields, ['consensus', 'reuters_poll', 'forecast', 'estimate']) || null,
      prior: col(fields, ['prior', 'previous']) || null,
      source,
    });

    if (!res.success) {
      errors.push({ row: i + 1, message: res.error.issues.map((x) => x.message).join('; ') });
    } else {
      events.push({ ...res.data, release_at: new Date(res.data.release_at).toISOString() });
    }
  }

  return { events, errors };
}
