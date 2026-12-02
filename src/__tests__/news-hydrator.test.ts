import { describe, expect, it } from 'vitest';
import { hydrateCuratedDevelopments } from '@/lib/news/curator';
import { DEFAULT_CURATED_TOPICS, type CuratedTopicConfig } from '@/lib/news/topics';
import type { ExaArticle } from '@/lib/exa';

const SAMPLE_ARTICLES: ExaArticle[] = [
  {
    id: 'exa_1',
    title: 'Fed signals slower easing path after sticky services print',
    url: 'https://www.reuters.com/markets/fed-signals-slower-easing',
    domain: 'reuters.com',
    publishedDate: '2026-12-02T07:00:00Z',
    author: null,
    summary: 'FOMC minutes point to higher neutral rate.',
  },
  {
    id: 'exa_2',
    title: 'OPEC+ extends voluntary output cuts into Q2',
    url: 'https://www.bloomberg.com/news/opec-extends-cuts',
    domain: 'bloomberg.com',
    publishedDate: '2026-12-02T06:00:00Z',
    author: null,
    summary: 'Brent jumps 2.4% on supply discipline.',
  },
  {
    id: 'exa_3',
    title: 'FT: OPEC+ holds steady on crude supply quotas',
    url: 'https://www.ft.com/content/opec-supply',
    domain: 'ft.com',
    publishedDate: '2026-12-02T06:15:00Z',
    author: null,
    summary: 'Secondary wire confirmation.',
  },
];

describe('Exa Citation Hydrator & Configurable Topics', () => {
  const byId = new Map(SAMPLE_ARTICLES.map((a) => [a.id, a]));
  const topicsBySlug = new Map<string, CuratedTopicConfig>(
    DEFAULT_CURATED_TOPICS.map((t) => [t.slug, t])
  );

  it('hydrates verified Exa URLs and drops cards with hallucinated article IDs', () => {
    const hydrated = hydrateCuratedDevelopments(
      {
        spotlight: {
          topic_slug: 'macro-outlook',
          title: 'Fed signals slower easing path',
          summary: 'FOMC policymakers flagged persistent services inflation and higher neutral rates.',
          market_impact: '2Y US Treasury yields jumped 9 bps; USD strengthened.',
          primary_article_id: 'exa_1',
          related_article_ids: [],
        },
        developments: [
          {
            topic_slug: 'oil',
            title: 'OPEC+ extends voluntary cuts into Q2',
            summary: 'Producers maintained production discipline amid softer Asian refinery runs.',
            market_impact: 'WTI and Brent rose over 2% on tightened Q2 balances.',
            primary_article_id: 'exa_2',
            related_article_ids: ['exa_3', 'hallucinated_id'],
          },
          {
            topic_slug: 'ai',
            title: 'Fake story referencing unknown article',
            summary: 'This card must be dropped because its primary_article_id does not exist.',
            market_impact: 'None.',
            primary_article_id: 'nonexistent_999',
            related_article_ids: [],
          },
        ],
      },
      byId,
      topicsBySlug
    );

    expect(hydrated).toHaveLength(2);
    expect(hydrated[0]!.is_spotlight).toBe(true);
    expect(hydrated[0]!.source_url).toBe('https://www.reuters.com/markets/fed-signals-slower-easing');
    expect(hydrated[1]!.source_url).toBe('https://www.bloomberg.com/news/opec-extends-cuts');
    expect(hydrated[1]!.related_links).toHaveLength(1);
    expect(hydrated[1]!.related_links[0]!.url).toBe('https://www.ft.com/content/opec-supply');
  });

  it('throws if the spotlight references a non-existent Exa article ID', () => {
    expect(() =>
      hydrateCuratedDevelopments(
        {
          spotlight: {
            topic_slug: 'macro-outlook',
            title: 'Bad spotlight',
            summary: 'References a fabricated ID.',
            market_impact: 'Should throw.',
            primary_article_id: 'fake_id',
            related_article_ids: [],
          },
          developments: [],
        },
        byId,
        topicsBySlug
      )
    ).toThrow(/unknown Exa article ID/);
  });
});
