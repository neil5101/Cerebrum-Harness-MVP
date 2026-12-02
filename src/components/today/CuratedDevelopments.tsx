'use client';

import { useState } from 'react';
import { ExternalLink, RefreshCw, Sparkles } from 'lucide-react';
import { CompassSweepLoader } from '@/components/RenaissanceLoaders';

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
    <section className="rounded-xl border border-[#23262E] bg-[#121418] p-5">
      <div className="mb-4 flex flex-wrap items-center justify-between gap-3 border-b border-[#23262E] pb-3">
        <div>
          <h2 className="font-display text-lg font-semibold text-[#F2EFE9]">
            Curated Developments
          </h2>
          <p className="font-mono text-[10px] tracking-widest text-[#9E9A90] uppercase">
            Exa-Sourced Finance &amp; Macro Briefing · Verified Direct Links
          </p>
        </div>

        <button
          type="button"
          onClick={onRefresh}
          disabled={refreshing}
          className="inline-flex items-center gap-1.5 rounded-lg border border-[#3A352A] bg-[#171A20] px-3 py-1.5 text-xs font-medium text-[#C9A86A] transition hover:border-[#C9A86A] disabled:opacity-50"
        >
          <RefreshCw className={`h-3.5 w-3.5 ${refreshing ? 'animate-spin' : ''}`} />
          {refreshing ? 'Curating via Exa...' : 'Curate Now'}
        </button>
      </div>

      {refreshing && !spotlight && developments.length === 0 ? (
        <CompassSweepLoader label="SCANNING EXA NEWS · SYNTHESIZING CURATED DEVELOPMENTS" />
      ) : (
        <>
          {/* Headline Spotlight with Renaissance Hairline Corner Marks */}
          {spotlight && (
            <article className="relative mb-5 rounded-xl border border-[#3A352A] bg-[#0E1014] p-5">
              {/* Subtle geometric corner registration marks */}
              <span className="pointer-events-none absolute top-2 left-2 h-2.5 w-2.5 border-t border-l border-[#C9A86A]/60" />
              <span className="pointer-events-none absolute top-2 right-2 h-2.5 w-2.5 border-t border-r border-[#C9A86A]/60" />
              <span className="pointer-events-none absolute bottom-2 left-2 h-2.5 w-2.5 border-b border-l border-[#C9A86A]/60" />
              <span className="pointer-events-none absolute right-2 bottom-2 h-2.5 w-2.5 border-r border-b border-[#C9A86A]/60" />

              <div className="mb-2.5 flex flex-wrap items-center gap-2 font-mono text-[10px]">
                <span className="inline-flex items-center gap-1 rounded-full border border-[#C9A86A]/40 bg-[#C9A86A]/15 px-2.5 py-0.5 font-semibold tracking-wider text-[#C9A86A] uppercase">
                  <Sparkles className="h-3 w-3" />
                  Headline Spotlight
                </span>
                <span className="rounded border border-[#23262E] bg-[#121418] px-2 py-0.5 text-[#D8D4CC]">
                  {spotlight.topic_label}
                </span>
                <span className="text-[#69665F]">
                  {spotlight.source_domain}
                  {spotlight.published_at
                    ? ` · ${new Date(spotlight.published_at).toLocaleDateString()}`
                    : ''}
                </span>
              </div>

              <div className="grid gap-4 lg:grid-cols-[1.618fr_1fr]">
                <div>
                  <a
                    href={spotlight.source_url}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="font-display group inline-flex items-start gap-2 text-xl font-semibold leading-snug text-[#F2EFE9] hover:text-[#C9A86A]"
                  >
                    <span>{spotlight.title}</span>
                    <ExternalLink className="mt-1.5 h-4 w-4 shrink-0 text-[#C9A86A]/70 group-hover:text-[#C9A86A]" />
                  </a>

                  <p className="mt-2 text-sm leading-relaxed text-[#D8D4CC]">
                    {spotlight.summary}
                  </p>

                  {spotlight.related_links?.length > 0 && (
                    <div className="mt-3 flex flex-wrap gap-2">
                      {spotlight.related_links.map((rel) => (
                        <a
                          key={rel.url}
                          href={rel.url}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="inline-flex items-center gap-1 rounded-md border border-[#23262E] bg-[#121418] px-2 py-1 font-mono text-[10px] text-[#9E9A90] hover:border-[#3A352A] hover:text-[#F2EFE9]"
                        >
                          {rel.domain}
                          <ExternalLink className="h-2.5 w-2.5" />
                        </a>
                      ))}
                    </div>
                  )}
                </div>

                <div className="rounded-lg border border-[#23262E] bg-[#121418] p-3.5">
                  <div className="mb-1.5 font-mono text-[10px] font-semibold tracking-[0.16em] text-[#C9A86A] uppercase">
                    Market Impact
                  </div>
                  <p className="text-xs leading-relaxed text-[#D8D4CC]">
                    {spotlight.market_impact}
                  </p>
                </div>
              </div>
            </article>
          )}

          {/* Configurable Topic Filter Pills */}
          <div className="mb-4 flex flex-wrap gap-1.5">
            <button
              type="button"
              onClick={() => setSelectedTopic('ALL')}
              className={`rounded-full px-3 py-1 font-mono text-[11px] font-medium transition ${
                selectedTopic === 'ALL'
                  ? 'bg-[#C9A86A] text-[#0B0C0E]'
                  : 'border border-[#23262E] bg-[#0E1014] text-[#9E9A90] hover:border-[#3A352A] hover:text-[#F2EFE9]'
              }`}
            >
              All Topics
            </button>
            {topics.map((t) => (
              <button
                key={t.slug}
                type="button"
                onClick={() => setSelectedTopic(t.slug)}
                className={`rounded-full px-3 py-1 font-mono text-[11px] font-medium transition ${
                  selectedTopic === t.slug
                    ? 'bg-[#C9A86A] text-[#0B0C0E]'
                    : 'border border-[#23262E] bg-[#0E1014] text-[#9E9A90] hover:border-[#3A352A] hover:text-[#F2EFE9]'
                }`}
              >
                {t.label}
              </button>
            ))}
          </div>

          {/* Curated Developments Editorial Ledger */}
          {filtered.length === 0 ? (
            <div className="rounded-lg border border-dashed border-[#23262E] p-8 text-center text-xs text-[#69665F]">
              No curated headlines cached yet. Click <strong>Curate Now</strong> to generate
              today&apos;s briefing.
            </div>
          ) : (
            <div className="grid gap-3 md:grid-cols-2">
              {filtered.map((item, idx) => (
                <article
                  key={`${item.source_url}-${idx}`}
                  className="flex flex-col justify-between rounded-lg border border-[#23262E] bg-[#0E1014] p-4 transition hover:border-[#3A352A]"
                >
                  <div>
                    <div className="mb-2 flex items-center justify-between gap-2 font-mono text-[10px]">
                      <span className="rounded border border-[#3A352A] bg-[#121418] px-2 py-0.5 font-medium text-[#C9A86A]">
                        {item.topic_label}
                      </span>
                      <span className="text-[#69665F]">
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
                      className="group inline-flex items-start gap-1.5 text-sm font-semibold leading-snug text-[#F2EFE9] hover:text-[#C9A86A]"
                    >
                      <span>{item.title}</span>
                      <ExternalLink className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[#C9A86A]/60 group-hover:text-[#C9A86A]" />
                    </a>

                    <p className="mt-1.5 text-xs leading-relaxed text-[#9E9A90]">{item.summary}</p>
                  </div>

                  <div className="mt-3 border-t border-[#1A1D24] pt-2.5 text-[11px] text-[#D8D4CC]">
                    <span className="font-mono text-[10px] font-semibold tracking-wider text-[#C9A86A] uppercase">
                      Impact:{' '}
                    </span>
                    {item.market_impact}
                  </div>
                </article>
              ))}
            </div>
          )}
        </>
      )}
    </section>
  );
}
