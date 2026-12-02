import { z } from 'zod';
import { searchExa, type ExaArticle } from '@/lib/exa';
import { generateStructuredJson } from '@/lib/gemini';

export const MonitorPlanSchema = z.object({
  entities: z.array(z.string().min(1)).default([]),
  questions: z.array(z.string().min(3)).default([]),
  watchSignals: z.array(z.string().min(3)).default([]),
});

export type MonitorPlan = z.infer<typeof MonitorPlanSchema>;

const RawMonitorSynthesisSchema = z.object({
  delta_summary: z.string().min(10).max(500),
  signal_level: z.enum(['no_change', 'watch', 'material']),
  findings: z.array(
    z.object({
      headline: z.string().min(5).max(180),
      detail: z.string().min(10).max(450),
      implication: z.string().min(10).max(300),
      article_ids: z.array(z.string()).default([]),
    })
  ),
});

export interface HydratedMonitorFinding {
  headline: string;
  detail: string;
  implication: string;
  citations: Array<{ title: string; url: string; domain: string; publishedDate: string | null }>;
}

export interface MonitorExecutionResult {
  deltaSummary: string;
  signalLevel: 'no_change' | 'watch' | 'material';
  findings: HydratedMonitorFinding[];
  citations: Array<{ title: string; url: string; domain: string; publishedDate: string | null }>;
  modelId: string;
}

export async function executeMonitorCheck(input: {
  title: string;
  topic: string;
  plan: MonitorPlan;
  lastRunAt: string | null;
  previousSummary: string | null;
}): Promise<MonitorExecutionResult> {
  const lookbackMs = input.lastRunAt
    ? Math.max(Date.now() - Date.parse(input.lastRunAt), 24 * 60 * 60 * 1000)
    : 7 * 24 * 60 * 60 * 1000;
  const startPublishedDate = new Date(Date.now() - Math.min(lookbackMs, 14 * 24 * 60 * 60 * 1000)).toISOString();

  const queries = [
    `${input.topic} ${input.plan.entities.slice(0, 4).join(' ')}`.trim(),
    ...input.plan.questions.slice(0, 2),
  ].filter((q) => q.length > 0);

  const batches = await Promise.all(
    queries.map((query) =>
      searchExa({ query, numResults: 5, startPublishedDate, category: 'news' }).catch(
        () => [] as ExaArticle[]
      )
    )
  );

  const byId = new Map<string, ExaArticle>();
  const catalog: string[] = [];
  for (const batch of batches) {
    for (const art of batch) {
      if (!byId.has(art.id)) {
        byId.set(art.id, art);
        catalog.push(
          `[${art.id}] ${art.title} | ${art.domain} | ${art.publishedDate ?? 'recent'}\n  ${art.summary}`
        );
      }
    }
  }

  if (byId.size === 0) {
    return {
      deltaSummary: 'No new verifiable developments found in this check window.',
      signalLevel: 'no_change',
      findings: [],
      citations: [],
      modelId: 'none',
    };
  }

  const { data, modelId } = await generateStructuredJson({
    systemInstruction: `You are an institutional HILT investment monitor analyst.
Evaluate fresh search results against the user's monitoring plan and prior summary.
Rules:
1. Focus strictly on WHAT CHANGED since the prior run (delta). If nothing material changed, set signal_level = "no_change".
2. Only cite article IDs present verbatim in the catalog. Never fabricate sources or claims.
3. Keep implications concrete for portfolio/thesis conviction.`,
    prompt: `Monitor Title: ${input.title}
Topic/Thesis: ${input.topic}
Entities: ${input.plan.entities.join(', ') || 'None specified'}
Questions: ${input.plan.questions.join(' | ') || 'Track material developments'}
Watch Signals: ${input.plan.watchSignals.join(' | ') || 'None specified'}
Previous Summary: ${input.previousSummary ?? 'First run (no prior baseline)'}

Fresh Exa Articles:
${catalog.join('\n\n')}

Return JSON: { delta_summary, signal_level, findings: [{ headline, detail, implication, article_ids }] }`,
    schema: RawMonitorSynthesisSchema,
    temperature: 0.2,
  });

  const allCitationsMap = new Map<
    string,
    { title: string; url: string; domain: string; publishedDate: string | null }
  >();

  const findings: HydratedMonitorFinding[] = data.findings.map((f) => {
    const citations = f.article_ids
      .map((id) => byId.get(id))
      .filter((a): a is ExaArticle => Boolean(a))
      .map((a) => {
        const c = { title: a.title, url: a.url, domain: a.domain, publishedDate: a.publishedDate };
        allCitationsMap.set(a.url, c);
        return c;
      });
    return {
      headline: f.headline,
      detail: f.detail,
      implication: f.implication,
      citations,
    };
  });

  return {
    deltaSummary: data.delta_summary,
    signalLevel: data.signal_level,
    findings,
    citations: Array.from(allCitationsMap.values()),
    modelId,
  };
}
