import { describe, expect, it } from 'vitest';
import { parseMacroCalendar } from '@/lib/macro/parser';

describe('Macro Calendar Parser (US, EU, JP, IN)', () => {
  it('parses valid CSV rows and normalizes country aliases', () => {
    const csv = [
      'region,event_name,release_at,importance,actual,consensus,prior',
      'USA,US CPI YoY,2026-12-10T13:30:00Z,high,2.7%,2.6%,2.6%',
      'Eurozone,ECB Rate Decision,2026-12-11T13:15:00Z,high,,2.50%,2.75%',
      'Japan,BoJ Core CPI,2026-12-12T00:30:00Z,medium,2.3%,2.2%,2.1%',
      'India,RBI Repo Rate,2026-12-12T04:30:00Z,high,6.25%,6.25%,6.50%',
    ].join('\n');

    const res = parseMacroCalendar(csv, 'csv', 'upload');
    expect(res.errors).toHaveLength(0);
    expect(res.events).toHaveLength(4);
    expect(res.events.map((e) => e.region)).toEqual(['US', 'EU', 'JP', 'IN']);
    expect(res.events[1]!.actual).toBeNull();
  });

  it('rejects unsupported regions and invalid timestamps while keeping valid rows', () => {
    const json = JSON.stringify([
      { region: 'BR', event_name: 'Brazil Selic', release_at: '2026-12-10T12:00:00Z' },
      { region: 'US', event_name: 'NFP', release_at: 'not-a-date' },
      { region: 'IN', event_name: 'India CPI', release_at: '2026-12-12T12:00:00Z', importance: 'high' },
    ]);

    const res = parseMacroCalendar(json, 'json');
    expect(res.events).toHaveLength(1);
    expect(res.events[0]!.region).toBe('IN');
    expect(res.errors).toHaveLength(2);
  });
});
