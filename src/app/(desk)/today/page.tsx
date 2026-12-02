'use client';

import { useCallback, useEffect, useState } from 'react';
import { useAuth } from '@/components/AuthProvider';
import { MarketPulseGrid, type MarketSnapshotView } from '@/components/today/MarketPulseGrid';
import { MacroCalendarPanel, type MacroEventView } from '@/components/today/MacroCalendarPanel';
import {
  CuratedDevelopments,
  type CuratedHeadlineView,
  type TopicOption,
} from '@/components/today/CuratedDevelopments';

export default function TodayPage() {
  const { authFetch } = useAuth();
  const [snapshots, setSnapshots] = useState<MarketSnapshotView[]>([]);
  const [refreshingMarkets, setRefreshingMarkets] = useState(false);
  const [streaming, setStreaming] = useState(false);

  const [macroEvents, setMacroEvents] = useState<MacroEventView[]>([]);
  const [macroRegion, setMacroRegion] = useState('ALL');
  const [macroRange, setMacroRange] = useState<'today' | 'week'>('week');

  const [spotlight, setSpotlight] = useState<CuratedHeadlineView | null>(null);
  const [developments, setDevelopments] = useState<CuratedHeadlineView[]>([]);
  const [topics, setTopics] = useState<TopicOption[]>([]);
  const [refreshingNews, setRefreshingNews] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const loadMarkets = useCallback(async () => {
    const res = await authFetch('/api/markets');
    if (res.ok) {
      const data = (await res.json()) as { snapshots: MarketSnapshotView[] };
      setSnapshots(data.snapshots ?? []);
    }
  }, [authFetch]);

  const pullStreamTick = useCallback(async () => {
    try {
      const res = await authFetch('/api/markets/stream');
      if (!res.ok) return;
      const text = await res.text();
      const dataLine = text
        .split('\n')
        .find((l) => l.startsWith('data: '));
      if (dataLine) {
        const payload = JSON.parse(dataLine.slice(6)) as { snapshots?: MarketSnapshotView[] };
        if (payload.snapshots) setSnapshots(payload.snapshots);
      }
    } catch {
      // Non-fatal stream tick error
    }
  }, [authFetch]);

  useEffect(() => {
    if (!streaming) return;
    void pullStreamTick();
    const timer = setInterval(() => {
      void pullStreamTick();
    }, 20_000);
    return () => clearInterval(timer);
  }, [streaming, pullStreamTick]);

  const loadMacro = useCallback(async () => {
    const params = new URLSearchParams({ range: macroRange });
    if (macroRegion !== 'ALL') params.set('region', macroRegion);
    const res = await authFetch(`/api/macro?${params.toString()}`);
    if (res.ok) {
      const data = (await res.json()) as { events: MacroEventView[] };
      setMacroEvents(data.events ?? []);
    }
  }, [authFetch, macroRegion, macroRange]);

  const loadNews = useCallback(async () => {
    const res = await authFetch('/api/news');
    if (res.ok) {
      const data = (await res.json()) as {
        spotlight: CuratedHeadlineView | null;
        developments: CuratedHeadlineView[];
        topics: TopicOption[];
      };
      setSpotlight(data.spotlight ?? null);
      setDevelopments(data.developments ?? []);
      setTopics(data.topics ?? []);
    }
  }, [authFetch]);

  useEffect(() => {
    void loadMarkets();
    void loadNews();
  }, [loadMarkets, loadNews]);

  useEffect(() => {
    void loadMacro();
  }, [loadMacro]);

  async function handleRefreshMarkets() {
    setRefreshingMarkets(true);
    setError(null);
    try {
      const res = await authFetch('/api/markets', { method: 'POST' });
      const data = (await res.json()) as { snapshots?: MarketSnapshotView[]; error?: string };
      if (!res.ok) throw new Error(data.error ?? 'Market refresh failed');
      setSnapshots(data.snapshots ?? []);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Market refresh failed');
    } finally {
      setRefreshingMarkets(false);
    }
  }

  async function handleRefreshNews() {
    setRefreshingNews(true);
    setError(null);
    try {
      const res = await authFetch('/api/news', { method: 'POST' });
      const data = (await res.json()) as {
        spotlight?: CuratedHeadlineView | null;
        developments?: CuratedHeadlineView[];
        topics?: TopicOption[];
        error?: string;
      };
      if (!res.ok) throw new Error(data.error ?? 'News curation failed');
      setSpotlight(data.spotlight ?? null);
      setDevelopments(data.developments ?? []);
      setTopics(data.topics ?? []);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'News curation failed');
    } finally {
      setRefreshingNews(false);
    }
  }

  async function handleUploadMacro(content: string, format: 'csv' | 'json', filename: string) {
    const res = await authFetch('/api/macro', {
      method: 'POST',
      body: JSON.stringify({ content, format, filename }),
    });
    const data = (await res.json()) as { error?: string };
    if (!res.ok) throw new Error(data.error ?? 'Macro upload failed');
    await loadMacro();
  }

  async function handleSyncLsegMacro() {
    const res = await authFetch('/api/macro', {
      method: 'POST',
      body: JSON.stringify({ action: 'sync_lseg' }),
    });
    const data = (await res.json()) as { error?: string };
    if (!res.ok) throw new Error(data.error ?? 'LSEG macro sync failed');
    await loadMacro();
  }

  return (
    <div className="space-y-6">
      <div className="flex items-end justify-between border-b border-[#23262E] pb-3">
        <div>
          <h1 className="font-display text-2xl font-semibold text-[#F2EFE9]">Today&apos;s Broadsheet</h1>
          <p className="font-mono text-[11px] tracking-widest text-[#9E9A90] uppercase">
            {new Date().toLocaleDateString('en-US', {
              weekday: 'long',
              month: 'long',
              day: 'numeric',
              year: 'numeric',
            })}
          </p>
        </div>
      </div>

      {error && (
        <div className="rounded-lg border border-[#C85A5A]/40 bg-[#C85A5A]/10 px-4 py-2.5 text-xs text-[#E07A7A]">
          {error}
        </div>
      )}

      <MarketPulseGrid
        snapshots={snapshots}
        refreshing={refreshingMarkets}
        streaming={streaming}
        onToggleStream={() => setStreaming((prev) => !prev)}
        onRefresh={handleRefreshMarkets}
      />

      <MacroCalendarPanel
        events={macroEvents}
        region={macroRegion}
        range={macroRange}
        onRegionChange={setMacroRegion}
        onRangeChange={setMacroRange}
        onUploadFile={handleUploadMacro}
        onSyncLseg={handleSyncLsegMacro}
      />

      <CuratedDevelopments
        spotlight={spotlight}
        developments={developments}
        topics={topics}
        refreshing={refreshingNews}
        onRefresh={handleRefreshNews}
      />
    </div>
  );
}
