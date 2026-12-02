export interface CuratedTopicConfig {
  slug: string;
  label: string;
  queryHint: string;
  sortOrder: number;
}

/**
 * Default extensible topic registry for Today's Curated Developments.
 * Stored in Supabase `news_topics` so new topics can be added or reordered
 * without schema or UI changes.
 */
export const DEFAULT_CURATED_TOPICS: readonly CuratedTopicConfig[] = [
  {
    slug: 'ai',
    label: 'AI',
    queryHint: 'artificial intelligence semiconductor hyperscaler AI capex model release finance markets',
    sortOrder: 10,
  },
  {
    slug: 'politics',
    label: 'Politics',
    queryHint: 'fiscal policy election legislation government budget regulation impact on financial markets',
    sortOrder: 20,
  },
  {
    slug: 'war-foreign-policy',
    label: 'War & Foreign Policy',
    queryHint: 'geopolitics military conflict sanctions foreign policy diplomacy market impact',
    sortOrder: 30,
  },
  {
    slug: 'oil',
    label: 'Oil',
    queryHint: 'crude oil OPEC+ energy supply demand Brent WTI refining geopolitics',
    sortOrder: 40,
  },
  {
    slug: 'macro-outlook',
    label: 'Macro Outlook & Central Banks',
    queryHint: 'Federal Reserve ECB Bank of Japan RBI central bank statement interest rates inflation GDP',
    sortOrder: 50,
  },
  {
    slug: 'trade-agreements',
    label: 'Trade Agreements',
    queryHint: 'tariffs trade agreement bilateral deal customs export controls supply chain',
    sortOrder: 60,
  },
  {
    slug: 'earnings-leaders',
    label: 'Earnings & Business Leaders',
    queryHint: 'major corporate earnings release guidance CEO CFO business official statement',
    sortOrder: 70,
  },
] as const;
