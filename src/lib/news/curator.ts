import { z } from 'zod';
import { searchExa, type ExaArticle } from '@/lib/exa';
import { generateStructuredJson } from '@/lib/gemini';
import { DEFAULT_CURATED_TOPICS, type CuratedTopicConfig } from '@/lib/news/topics';

const RawCuratedCardSchema = z.object({
  topic_slug: z.string().min(1),
  title: z.string().min(5).max(180),
  summary: z.string().min(15).max(420),
  market_impact: z.string().min(10).max(260),
  primary_article_id: z.string().min(1),
  related_article_ids: z.array(z.string()).default([]),
});

export const CurationResponseSchema = z.object({
  spotlight: RawCuratedCardSchema,
  developments: z.array(RawCuratedCardSchema).min(1),
});

export interface HydratedHeadline {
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
  rank_order: number;
}

/**
 * Pure citation hydrator: guarantees 100% of URLs come directly from verified Exa results.
 * Any LLM card referencing an unknown article ID is dropped (or throws if spotlight is invalid).
 */
export function hydrateCuratedDevelopments(
  curation: z.infer<typeof CurationResponseSchema>,
  articlesById: Map<string, ExaArticle>,
  topicsBySlug: Map<string, CuratedTopicConfig>
): HydratedHeadline[] {
  const resolveCard = (
    card: z.infer<typeof RawCuratedCardSchema>,
    isSpotlight: boolean,
    rankOrder: number
  ): HydratedHeadline | null => {
    const primary = articlesById.get(card.primary_article_id);
    if (!primary) return null;

    const topic = topicsBySlug.get(card.topic_slug);
    const seenUrls = new Set<string>([primary.url]);
    const related_links: Array<{ title: string; url: string; domain: string }> = [];

    for (const relId of card.related_article_ids) {
      const art = articlesById.get(relId);
      if (art && !seenUrls.has(art.url)) {
        seenUrls.add(art.url);
        related_links.push({ title: art.title, url: art.url, domain: art.domain });
      }
    }

    return {
      is_spotlight: isSpotlight,
      topic_slug: topic?.slug ?? card.topic_slug,
      topic_label: topic?.label ?? card.topic_slug,
      title: card.title.trim(),
      summary: card.summary.trim(),
      market_impact: card.market_impact.trim(),
      source_url: primary.url,
      source_domain: primary.domain,
      published_at: primary.publishedDate,
      related_links,
      rank_order: rankOrder,
    };
  };

  const results: HydratedHeadline[] = [];
  const spotlight = resolveCard(curation.spotlight, true, 0);
  if (!spotlight) {
    throw new Error(
      `Spotlight referenced unknown Exa article ID: ${curation.spotlight.primary_article_id}`
    );
  }
  results.push(spotlight);

  let rank = 1;
  for (const dev of curation.developments) {
    const hydrated = resolveCard(dev, false, rank);
    if (hydrated && hydrated.source_url !== spotlight.source_url) {
      results.push(hydrated);
      rank++;
    }
  }

  return results;
}

export async function runDailyNewsCuration(
  topics: readonly CuratedTopicConfig[] = DEFAULT_CURATED_TOPICS
): Promise<{ headlines: HydratedHeadline[]; modelId: string }> {
  const since = new Date(Date.now() - 36 * 60 * 60 * 1000).toISOString();

  // Fetch Exa results across all active configured topics + breaking macro spotlight
  const topicBatches = await Promise.all(
    topics.map(async (topic) => {
      try {
        const articles = await searchExa({
          query: topic.queryHint,
          numResults: 5,
          startPublishedDate: since,
          category: 'news',
        });
        return { topic, articles };
      } catch {
        return { topic, articles: [] as ExaArticle[] };
      }
    })
  );

  const articlesById = new Map<string, ExaArticle>();
  const topicsBySlug = new Map<string, CuratedTopicConfig>();
  const catalogLines: string[] = [];

  for (const { topic, articles } of topicBatches) {
    topicsBySlug.set(topic.slug, topic);
    for (const art of articles) {
      if (!articlesById.has(art.id)) {
        articlesById.set(art.id, art);
        catalogLines.push(
          `[${art.id}] (topic_hint=${topic.slug}) ${art.title} | ${art.domain} | ${art.publishedDate ?? 'recent'}\n  ${art.summary}`
        );
      }
    }
  }

  if (articlesById.size === 0) {
    throw new Error('Exa returned zero articles for daily curation.');
  }

  const topicListStr = topics.map((t) => `- ${t.slug}: ${t.label}`).join('\n');

  const { data, modelId } = await generateStructuredJson({
    systemInstruction: `You are the chief financial news editor for an institutional investment desk.
Curate high-signal market-moving developments from the provided Exa news catalog.
Rules:
1. Pick exactly ONE 'spotlight': the single most important breaking story moving global markets today.
2. Curate 1-3 crisp, non-duplicate developments per active topic (collapse duplicate wire reports into related_article_ids).
3. ONLY reference article IDs that exist verbatim in the provided catalog. Never invent URLs or IDs.
4. Keep titles sharp, factual, and institutional. Keep 'market_impact' concrete (assets, rates, sectors, or currencies affected).`,
    prompt: `Active topics:\n${topicListStr}\n\nExa Article Catalog:\n${catalogLines.join('\n\n')}\n\nReturn JSON matching: { spotlight: { topic_slug, title, summary, market_impact, primary_article_id, related_article_ids }, developments: [...] }`,
    schema: CurationResponseSchema,
    temperature: 0.2,
  });

  const headlines = hydrateCuratedDevelopments(data, articlesById, topicsBySlug);
  return { headlines, modelId };
}
