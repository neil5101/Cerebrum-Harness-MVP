'use client';

import { useState } from 'react';
import { ExternalLink, RefreshCw, Sparkles } from 'lucide-react';

export interface CuratedHeadlineView {
  id?: string;
  is_spotlight: boolean;
  topic_slug: string;
  topic_label: string;
  title: string;
  summary: string;
  market_impact: string;
  source_url: string;
  source_domain: string;
  published_at: string | null;
  related_links: Array<{ title: string; url: string; domain: string }>;
}

export interface TopicOption {
  slug: string;
  label: string;
}

export function CuratedDevelopments({
  spotlight,
  developments,
  topics,
  refreshing,
  onRefresh,
}: {
  spotlight: CuratedHeadlineView | null;
  developments: CuratedHeadlineView[];
  topics: TopicOption[];
  refreshing: boolean;
  onRefresh: () => void;
}) {
  const [selectedTopic, setSelectedTopic] = useState<string>('ALL');

  const filtered =
    selectedTopic === 'ALL'
      ? developments
      : developments.filter((d) => d.topic_slug === selectedTopic);

  return (
    <section className="rounded-xl border border-[#232a37] bg-[#11151d] p-5">
      <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-base font-semibold text-white">Curated Developments</h2>
          <p className="text-xs text-[#9aa4b6]">
            Exa-sourced finance &amp; macro briefing · Verified direct links
          </p>
        </div>

        <button
          type="button"
          onClick={onRefresh}
          disabled={refreshing}
          className="inline-flex items-center gap-1.5 rounded-lg border border-[#2a3344] bg-[#171c26] px-3 py-1.5 text-xs font-medium text-white hover:border-sky-500/50 disabled:opacity-50"
        >
          <RefreshCw className={`h-3.5 w-3.5 ${refreshing ? 'animate-spin' : ''}`} />
          {refreshing ? 'Curating via Exa...' : 'Curate Now'}
        </button>
      </div>

      {/* Headline Spotlight */}
      {spotlight && (
        <article className="mb-5 rounded-xl border border-sky-500/30 bg-gradient-to-br from-sky-500/10 via-[#121926] to-[#0c0f15] p-5">
          <div className="mb-2 flex flex-wrap items-center gap-2 text-xs">
            <span className="inline-flex items-center gap-1 rounded-full bg-sky-500/20 px-2.5 py-0.5 font-semibold text-sky-300">
              <Sparkles className="h-3 w-3" />
              Headline Spotlight
            </span>
            <span className="rounded bg-[#1d2433] px-2 py-0.5 text-[11px] font-medium text-[#cbd5e1]">
              {spotlight.topic_label}
            </span>
            <span className="text-[#7c879b]">
              {spotlight.source_domain}
              {spotlight.published_at
                ? ` · ${new Date(spotlight.published_at).toLocaleDateString()}`
                : ''}
            </span>
          </div>

          <a
            href={spotlight.source_url}
            target="_blank"
            rel="noopener noreferrer"
            className="group inline-flex items-start gap-2 text-lg font-semibold leading-snug text-white hover:text-sky-300"
          >
            <span>{spotlight.title}</span>
            <ExternalLink className="mt-1 h-4 w-4 shrink-0 opacity-70 group-hover:opacity-100" />
          </a>

          <p className="mt-2 text-sm leading-relaxed text-[#cbd5e1]">{spotlight.summary}</p>
          <p className="mt-2.5 text-xs text-sky-200/90">
            <span className="font-semibold text-sky-300">Market Impact:</span>{' '}
            {spotlight.market_impact}
          </p>

          {spotlight.related_links?.length > 0 && (
            <div className="mt-3 flex flex-wrap gap-2">
              {spotlight.related_links.map((rel) => (
                <a
                  key={rel.url}
                  href={rel.url}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1 rounded-md border border-[#2a3344] bg-[#0c0f15] px-2 py-1 text-[11px] text-[#9aa4b6] hover:border-sky-500/40 hover:text-white"
                >
                  {rel.domain}
                  <ExternalLink className="h-3 w-3" />
                </a>
              ))}
            </div>
          )}
        </article>
      )}

      {/* Configurable Topic Filter Pills */}
      <div className="mb-4 flex flex-wrap gap-1.5">
        <button
          type="button"
          onClick={() => setSelectedTopic('ALL')}
          className={`rounded-full px-3 py-1 text-xs font-medium transition ${
            selectedTopic === 'ALL'
              ? 'bg-sky-500 text-slate-950'
              : 'border border-[#232a37] bg-[#0c0f15] text-[#9aa4b6] hover:text-white'
          }`}
        >
          All Topics
        </button>
        {topics.map((t) => (
          <button
            key={t.slug}
            type="button"
            onClick={() => setSelectedTopic(t.slug)}
            className={`rounded-full px-3 py-1 text-xs font-medium transition ${
              selectedTopic === t.slug
                ? 'bg-sky-500 text-slate-950'
                : 'border border-[#232a37] bg-[#0c0f15] text-[#9aa4b6] hover:text-white'
            }`}
          >
            {t.label}
          </button>
        ))}
      </div>

      {/* Curated Developments Grid */}
      {filtered.length === 0 ? (
        <div className="rounded-lg border border-dashed border-[#232a37] p-8 text-center text-xs text-[#7c879b]">
          No curated headlines cached yet. Click <strong>Curate Now</strong> (once Exa &amp; Gemini
          keys are configured) to generate today&apos;s briefing.
        </div>
      ) : (
        <div className="grid gap-3 md:grid-cols-2">
          {filtered.map((item, idx) => (
            <article
              key={`${item.source_url}-${idx}`}
              className="flex flex-col justify-between rounded-lg border border-[#232a37] bg-[#0c0f15] p-4 transition hover:border-[#323d52]"
            >
              <div>
                <div className="mb-1.5 flex items-center justify-between gap-2 text-[11px]">
                  <span className="rounded bg-[#171c26] px-2 py-0.5 font-medium text-sky-300">
                    {item.topic_label}
                  </span>
                  <span className="text-[#7c879b]">
                    {item.source_domain}
                    {item.published_at
                      ? ` · ${new Date(item.published_at).toLocaleDateString()}`
                      : ''}
                  </span>
                </div>

                <a
                  href={item.source_url}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="group inline-flex items-start gap-1.5 text-sm font-semibold leading-snug text-white hover:text-sky-300"
                >
                  <span>{item.title}</span>
                  <ExternalLink className="mt-0.5 h-3.5 w-3.5 shrink-0 opacity-60 group-hover:opacity-100" />
                </a>

                <p className="mt-1.5 text-xs leading-relaxed text-[#9aa4b6]">{item.summary}</p>
              </div>

              <div className="mt-3 border-t border-[#1b212d] pt-2.5 text-[11px] text-[#cbd5e1]">
                <span className="font-semibold text-[#9aa4b6]">Impact:</span> {item.market_impact}
              </div>
            </article>
          ))}
        </div>
      )}
    </section>
  );
}
