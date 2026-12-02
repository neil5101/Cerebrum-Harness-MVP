import { requireEnv } from '@/lib/env';

export interface ExaArticle {
  id: string;
  title: string;
  url: string;
  domain: string;
  publishedDate: string | null;
  author: string | null;
  summary: string;
}

export interface ExaSearchOptions {
  query: string;
  numResults?: number;
  startPublishedDate?: string;
  category?: 'news' | 'company' | 'research paper';
}

function extractDomain(rawUrl: string): string {
  try {
    return new URL(rawUrl).hostname.replace(/^www\./, '');
  } catch {
    return 'source';
  }
}

export async function searchExa(options: ExaSearchOptions): Promise<ExaArticle[]> {
  const apiKey = requireEnv('EXA_API_KEY');
  const response = await fetch('https://api.exa.ai/search', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'x-api-key': apiKey,
    },
    body: JSON.stringify({
      query: options.query,
      type: 'auto',
      numResults: options.numResults ?? 8,
      startPublishedDate: options.startPublishedDate,
      category: options.category ?? 'news',
      contents: {
        highlights: {
          numSentences: 3,
          highlightsPerUrl: 2,
        },
      },
    }),
  });

  if (!response.ok) {
    const body = await response.text().catch(() => '');
    throw new Error(`Exa API failed (${response.status}): ${body.slice(0, 300)}`);
  }

  const json = (await response.json()) as {
    results?: Array<{
      id?: string;
      url?: string;
      title?: string;
      publishedDate?: string;
      author?: string;
      highlights?: string[];
      text?: string;
    }>;
  };

  const results = json.results ?? [];
  return results
    .filter((r): r is NonNullable<typeof r> & { url: string; title: string } =>
      Boolean(r.url && r.title)
    )
    .map((r, idx) => ({
      id: r.id || `exa_${idx + 1}`,
      title: r.title.trim(),
      url: r.url.trim(),
      domain: extractDomain(r.url.trim()),
      publishedDate: r.publishedDate ?? null,
      author: r.author ?? null,
      summary: (r.highlights?.join(' ') || r.text || '').slice(0, 700).trim(),
    }));
}
