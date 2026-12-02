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

  return (
    <div className="space-y-6">
      <div className="flex items-end justify-between">
        <div>
          <h1 className="text-xl font-semibold text-white">Today&apos;s Briefing</h1>
          <p className="text-xs text-[#9aa4b6]">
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
        <div className="rounded-lg border border-rose-500/30 bg-rose-500/10 px-4 py-2.5 text-xs text-rose-200">
          {error}
        </div>
      )}

      <MarketPulseGrid
        snapshots={snapshots}
        refreshing={refreshingMarkets}
        onRefresh={handleRefreshMarkets}
      />

      <MacroCalendarPanel
        events={macroEvents}
        region={macroRegion}
        range={macroRange}
        onRegionChange={setMacroRegion}
        onRangeChange={setMacroRange}
        onUploadFile={handleUploadMacro}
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
