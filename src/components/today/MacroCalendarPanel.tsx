'use client';

import { useRef, useState } from 'react';
import { Upload, Calendar } from 'lucide-react';

export interface MacroEventView {
  id: string;
  region: 'US' | 'EU' | 'JP' | 'IN';
  event_name: string;
  release_at: string;
  importance: 'high' | 'medium' | 'low';
  actual: string | null;
  consensus: string | null;
  prior: string | null;
  source: string;
}

const REGIONS = ['ALL', 'US', 'EU', 'JP', 'IN'] as const;

export function MacroCalendarPanel({
  events,
  region,
  range,
  onRegionChange,
  onRangeChange,
  onUploadFile,
}: {
  events: MacroEventView[];
  region: string;
  range: 'today' | 'week';
  onRegionChange: (r: string) => void;
  onRangeChange: (r: 'today' | 'week') => void;
  onUploadFile: (content: string, format: 'csv' | 'json', filename: string) => Promise<void>;
}) {
  const fileRef = useRef<HTMLInputElement | null>(null);
  const [uploading, setUploading] = useState(false);
  const [uploadNote, setUploadNote] = useState<string | null>(null);

  async function handleFileSelect(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;
    setUploading(true);
    setUploadNote(null);
    try {
      const content = await file.text();
      const format = file.name.toLowerCase().endsWith('.json') ? 'json' : 'csv';
      await onUploadFile(content, format, file.name);
      setUploadNote(`Imported ${file.name}`);
    } catch (err) {
      setUploadNote(err instanceof Error ? err.message : 'Upload failed');
    } finally {
      setUploading(false);
      if (fileRef.current) fileRef.current.value = '';
    }
  }

  return (
    <section className="rounded-xl border border-[#232a37] bg-[#11151d] p-5">
      <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2">
          <Calendar className="h-4 w-4 text-sky-400" />
          <div>
            <h2 className="text-base font-semibold text-white">Core Macro Calendar</h2>
            <p className="text-xs text-[#9aa4b6]">US · EU · JP · IN key releases</p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div className="flex rounded-lg border border-[#232a37] bg-[#0c0f15] p-0.5 text-xs">
            {REGIONS.map((r) => (
              <button
                key={r}
                type="button"
                onClick={() => onRegionChange(r)}
                className={`rounded-md px-2.5 py-1 font-medium transition ${
                  region === r ? 'bg-[#1d2433] text-white' : 'text-[#9aa4b6] hover:text-white'
                }`}
              >
                {r}
              </button>
            ))}
          </div>

          <div className="flex rounded-lg border border-[#232a37] bg-[#0c0f15] p-0.5 text-xs">
            {(['today', 'week'] as const).map((r) => (
              <button
                key={r}
                type="button"
                onClick={() => onRangeChange(r)}
                className={`rounded-md px-2.5 py-1 font-medium capitalize transition ${
                  range === r ? 'bg-[#1d2433] text-white' : 'text-[#9aa4b6] hover:text-white'
                }`}
              >
                {r === 'week' ? 'This Week' : 'Today'}
              </button>
            ))}
          </div>

          <input
            ref={fileRef}
            type="file"
            accept=".csv,.json"
            className="hidden"
            onChange={handleFileSelect}
          />
          <button
            type="button"
            disabled={uploading}
            onClick={() => fileRef.current?.click()}
            className="inline-flex items-center gap-1.5 rounded-lg border border-[#2a3344] bg-[#171c26] px-3 py-1.5 text-xs font-medium text-white hover:border-sky-500/50 disabled:opacity-50"
          >
            <Upload className="h-3.5 w-3.5" />
            {uploading ? 'Uploading...' : 'Upload CSV/JSON'}
          </button>
        </div>
      </div>

      {uploadNote && (
        <p className="mb-3 rounded-md border border-sky-500/20 bg-sky-500/10 px-3 py-1.5 text-xs text-sky-200">
          {uploadNote}
        </p>
      )}

      {events.length === 0 ? (
        <div className="rounded-lg border border-dashed border-[#232a37] p-6 text-center text-xs text-[#7c879b]">
          No macro releases loaded for this window yet. Upload your US/EU/JP/IN macro calendar CSV or JSON (columns:{' '}
          <code>region, event_name, release_at, importance, actual, consensus, prior</code>).
        </div>
      ) : (
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead>
              <tr className="border-b border-[#232a37] text-[#7c879b]">
                <th className="py-2 pr-3 font-medium">Time (UTC)</th>
                <th className="py-2 pr-3 font-medium">Region</th>
                <th className="py-2 pr-3 font-medium">Indicator</th>
                <th className="py-2 pr-3 font-medium">Tier</th>
                <th className="py-2 pr-3 text-right font-medium">Actual</th>
                <th className="py-2 pr-3 text-right font-medium">Consensus</th>
                <th className="py-2 text-right font-medium">Prior</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#1b212d]">
              {events.map((ev) => (
                <tr key={ev.id} className="hover:bg-[#171c26]/60">
                  <td className="tabular-nums py-2.5 pr-3 text-[#9aa4b6]">
                    {new Date(ev.release_at).toISOString().replace('T', ' ').slice(5, 16)}
                  </td>
                  <td className="py-2.5 pr-3">
                    <span className="rounded bg-[#1d2433] px-1.5 py-0.5 font-semibold text-white">
                      {ev.region}
                    </span>
                  </td>
                  <td className="py-2.5 pr-3 font-medium text-white">{ev.event_name}</td>
                  <td className="py-2.5 pr-3">
                    <span
                      className={`rounded px-1.5 py-0.5 text-[10px] font-semibold uppercase ${
                        ev.importance === 'high'
                          ? 'bg-rose-500/15 text-rose-300'
                          : ev.importance === 'medium'
                            ? 'bg-amber-500/15 text-amber-300'
                            : 'bg-slate-500/15 text-slate-300'
                      }`}
                    >
                      {ev.importance}
                    </span>
                  </td>
                  <td className="tabular-nums py-2.5 pr-3 text-right font-semibold text-white">
                    {ev.actual ?? '—'}
                  </td>
                  <td className="tabular-nums py-2.5 pr-3 text-right text-[#9aa4b6]">
                    {ev.consensus ?? '—'}
                  </td>
                  <td className="tabular-nums py-2.5 text-right text-[#7c879b]">
                    {ev.prior ?? '—'}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </section>
  );
}
