'use client';

import { useRef, useState } from 'react';
import { Upload, Calendar, RefreshCw } from 'lucide-react';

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
  onSyncLseg,
}: {
  events: MacroEventView[];
  region: string;
  range: 'today' | 'week';
  onRegionChange: (r: string) => void;
  onRangeChange: (r: 'today' | 'week') => void;
  onUploadFile: (content: string, format: 'csv' | 'json', filename: string) => Promise<void>;
  onSyncLseg: () => Promise<void>;
}) {
  const fileRef = useRef<HTMLInputElement | null>(null);
  const [uploading, setUploading] = useState(false);
  const [syncingLseg, setSyncingLseg] = useState(false);
  const [note, setNote] = useState<string | null>(null);

  async function handleFileSelect(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;
    setUploading(true);
    setNote(null);
    try {
      const content = await file.text();
      const format = file.name.toLowerCase().endsWith('.json') ? 'json' : 'csv';
      await onUploadFile(content, format, file.name);
      setNote(`Imported ${file.name}`);
    } catch (err) {
      setNote(err instanceof Error ? err.message : 'Upload failed');
    } finally {
      setUploading(false);
      if (fileRef.current) fileRef.current.value = '';
    }
  }

  async function handleLsegSync() {
    setSyncingLseg(true);
    setNote(null);
    try {
      await onSyncLseg();
      setNote('Synced live macro releases from LSEG.');
    } catch (err) {
      setNote(err instanceof Error ? err.message : 'LSEG sync failed');
    } finally {
      setSyncingLseg(false);
    }
  }

  return (
    <section className="rounded-xl border border-[#23262E] bg-[#121418] p-5">
      <div className="mb-4 flex flex-wrap items-center justify-between gap-3 border-b border-[#23262E] pb-3">
        <div className="flex items-center gap-2">
          <Calendar className="h-4 w-4 text-[#C9A86A]" />
          <div>
            <h2 className="font-display text-lg font-semibold text-[#F2EFE9]">Core Macro Calendar</h2>
            <p className="font-mono text-[10px] tracking-widest text-[#9E9A90] uppercase">
              US · EU · JP · IN Key Releases
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div className="flex rounded-lg border border-[#23262E] bg-[#0E1014] p-0.5 font-mono text-[11px]">
            {REGIONS.map((r) => (
              <button
                key={r}
                type="button"
                onClick={() => onRegionChange(r)}
                className={`rounded-md px-2.5 py-1 font-medium transition ${
                  region === r ? 'bg-[#1D2028] text-[#C9A86A]' : 'text-[#9E9A90] hover:text-[#F2EFE9]'
                }`}
              >
                {r}
              </button>
            ))}
          </div>

          <div className="flex rounded-lg border border-[#23262E] bg-[#0E1014] p-0.5 text-xs">
            {(['today', 'week'] as const).map((r) => (
              <button
                key={r}
                type="button"
                onClick={() => onRangeChange(r)}
                className={`rounded-md px-2.5 py-1 font-medium transition ${
                  range === r ? 'bg-[#1D2028] text-[#C9A86A]' : 'text-[#9E9A90] hover:text-[#F2EFE9]'
                }`}
              >
                {r === 'week' ? 'This Week' : 'Today'}
              </button>
            ))}
          </div>

          <button
            type="button"
            disabled={syncingLseg}
            onClick={handleLsegSync}
            className="inline-flex items-center gap-1.5 rounded-lg border border-[#3A352A] bg-[#171A20] px-3 py-1.5 text-xs font-medium text-[#C9A86A] hover:border-[#C9A86A] disabled:opacity-50"
          >
            <RefreshCw className={`h-3.5 w-3.5 ${syncingLseg ? 'animate-spin' : ''}`} />
            {syncingLseg ? 'Syncing...' : 'Sync LSEG'}
          </button>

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
            className="inline-flex items-center gap-1.5 rounded-lg border border-[#23262E] bg-[#0E1014] px-3 py-1.5 text-xs font-medium text-[#F2EFE9] hover:border-[#3A352A] disabled:opacity-50"
          >
            <Upload className="h-3.5 w-3.5" />
            {uploading ? 'Uploading...' : 'Upload CSV/JSON'}
          </button>
        </div>
      </div>

      {note && (
        <p className="mb-3 rounded-md border border-[#3A352A] bg-[#C9A86A]/10 px-3 py-1.5 text-xs text-[#C9A86A]">
          {note}
        </p>
      )}

      {events.length === 0 ? (
        <div className="rounded-lg border border-dashed border-[#23262E] p-6 text-center text-xs text-[#69665F]">
          No macro releases loaded for this window yet. Click <strong>Sync LSEG</strong> (once LSEG credentials are set) or upload a CSV/JSON calendar.
        </div>
      ) : (
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead>
              <tr className="border-b border-[#23262E] font-mono text-[10px] text-[#69665F] uppercase">
                <th className="py-2 pr-3 font-medium">Time (UTC)</th>
                <th className="py-2 pr-3 font-medium">Region</th>
                <th className="py-2 pr-3 font-medium">Indicator</th>
                <th className="py-2 pr-3 font-medium">Tier</th>
                <th className="py-2 pr-3 text-right font-medium">Actual</th>
                <th className="py-2 pr-3 text-right font-medium">Consensus</th>
                <th className="py-2 text-right font-medium">Prior</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#1A1D24]">
              {events.map((ev) => (
                <tr key={ev.id} className="hover:bg-[#171A20]/60">
                  <td className="tabular-nums py-2.5 pr-3 font-mono text-[#9E9A90]">
                    {new Date(ev.release_at).toISOString().replace('T', ' ').slice(5, 16)}
                  </td>
                  <td className="py-2.5 pr-3">
                    <span className="rounded border border-[#23262E] bg-[#0E1014] px-1.5 py-0.5 font-mono text-[10px] font-semibold text-[#C9A86A]">
                      {ev.region}
                    </span>
                  </td>
                  <td className="py-2.5 pr-3 font-medium text-[#F2EFE9]">{ev.event_name}</td>
                  <td className="py-2.5 pr-3">
                    <span
                      className={`rounded px-1.5 py-0.5 font-mono text-[10px] font-semibold uppercase ${
                        ev.importance === 'high'
                          ? 'bg-[#C85A5A]/15 text-[#E07A7A]'
                          : ev.importance === 'medium'
                            ? 'bg-[#D99B38]/15 text-[#D99B38]'
                            : 'bg-[#23262E] text-[#9E9A90]'
                      }`}
                    >
                      {ev.importance}
                    </span>
                  </td>
                  <td className="tabular-nums py-2.5 pr-3 text-right font-mono font-semibold text-[#F2EFE9]">
                    {ev.actual ?? '—'}
                  </td>
                  <td className="tabular-nums py-2.5 pr-3 text-right font-mono text-[#9E9A90]">
                    {ev.consensus ?? '—'}
                  </td>
                  <td className="tabular-nums py-2.5 text-right font-mono text-[#69665F]">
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
