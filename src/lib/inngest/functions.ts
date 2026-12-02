import { inngest } from '@/lib/inngest/client';
import { getSupabaseAdmin } from '@/lib/supabase-admin';
import { fetchAllMarketSnapshots } from '@/lib/market/provider';
import { runDailyNewsCuration } from '@/lib/news/curator';
import { DEFAULT_CURATED_TOPICS, type CuratedTopicConfig } from '@/lib/news/topics';
import { computeNextRunAt, isMonitorDue, type MonitorCadence } from '@/lib/monitor/cadence';
import { executeMonitorCheck, MonitorPlanSchema } from '@/lib/monitor/runner';
import {
  COUNCIL_SCHOOLS,
  type SchoolMemo,
} from '@/lib/council/schools';
import {
  geminiCouncilAdapter,
  type CouncilSubmission,
} from '@/lib/council/engine';

/**
 * 1. Daily Market Pulse Refresh (weekdays 06:30 UTC / 12:00 IST)
 */
export const dailyMarketRefreshFn = inngest.createFunction(
  { id: 'daily-market-refresh', retries: 2 },
  [{ cron: '30 6 * * 1-5' }, { event: 'cerebrium/markets.refresh' }],
  async ({ step }) => {
    const snapshots = await step.run('fetch-14-instruments', async () => {
      return fetchAllMarketSnapshots();
    });

    await step.run('persist-market-snapshots', async () => {
      const supabase = getSupabaseAdmin();
      const { error } = await supabase.from('market_snapshots').insert(snapshots);
      if (error) throw new Error(`Failed to persist market snapshots: ${error.message}`);
    });

    return { count: snapshots.length };
  }
);

/**
 * 2. Daily Curated Developments Refresh (Exa + Gemini Flash)
 */
export const dailyNewsCurationFn = inngest.createFunction(
  { id: 'daily-news-curation', retries: 2 },
  [{ cron: '0 6 * * *' }, { event: 'cerebrium/news.refresh' }],
  async ({ step }) => {
    const topics = await step.run('load-active-topics', async (): Promise<CuratedTopicConfig[]> => {
      const supabase = getSupabaseAdmin();
      const { data } = await supabase
        .from('news_topics')
        .select('slug, label, query_hint, sort_order')
        .eq('is_active', true)
        .order('sort_order', { ascending: true });
      if (data && data.length > 0) {
        return data.map((t) => ({
          slug: t.slug,
          label: t.label,
          queryHint: t.query_hint,
          sortOrder: t.sort_order,
        }));
      }
      return [...DEFAULT_CURATED_TOPICS];
    });

    const curated = await step.run('exa-and-gemini-curation', async () => {
      return runDailyNewsCuration(topics);
    });

    await step.run('persist-curated-brief', async () => {
      const supabase = getSupabaseAdmin();
      const today = new Date().toISOString().slice(0, 10);
      const { data: brief, error: briefErr } = await supabase
        .from('curated_briefs')
        .insert({ brief_date: today, model_id: curated.modelId, status: 'completed' })
        .select('id')
        .single();
      if (briefErr || !brief) throw new Error(`Failed to create brief: ${briefErr?.message}`);

      const rows = curated.headlines.map((h) => ({ ...h, brief_id: brief.id }));
      const { error: headErr } = await supabase.from('curated_headlines').insert(rows);
      if (headErr) throw new Error(`Failed to insert headlines: ${headErr.message}`);
    });

    return { headlines: curated.headlines.length };
  }
);

/**
 * 3. HILT Monitor 15-Minute Cadence Scheduler
 */
export const monitorSchedulerFn = inngest.createFunction(
  { id: 'monitor-cadence-scheduler' },
  { cron: '*/15 * * * *' },
  async ({ step }) => {
    const dueIds = await step.run('find-due-monitors', async () => {
      const supabase = getSupabaseAdmin();
      const now = new Date();
      const { data, error } = await supabase
        .from('monitors')
        .select('id, status, next_run_at, locked_at')
        .eq('status', 'active')
        .lte('next_run_at', now.toISOString());
      if (error) throw new Error(error.message);

      return (data ?? [])
        .filter((m) =>
          isMonitorDue({
            status: m.status as 'active' | 'paused',
            next_run_at: m.next_run_at,
            locked_at: m.locked_at,
          }, now)
        )
        .map((m) => m.id as string);
    });

    if (dueIds.length > 0) {
      await step.sendEvent(
        'fan-out-monitor-runs',
        dueIds.map((monitorId) => ({
          name: 'cerebrium/monitor.run' as const,
          data: { monitorId },
        }))
      );
    }

    return { dispatched: dueIds.length };
  }
);

/**
 * 4. HILT Monitor Single-Monitor Durable Executor
 */
export const monitorRunFn = inngest.createFunction(
  { id: 'monitor-execute-single', retries: 2 },
  { event: 'cerebrium/monitor.run' },
  async ({ event, step }) => {
    const monitorId = String(event.data.monitorId);
    const supabase = getSupabaseAdmin();

    const monitor = await step.run('acquire-lock-and-load', async () => {
      const { data } = await supabase
        .from('monitors')
        .select('*')
        .eq('id', monitorId)
        .maybeSingle();
      if (!data || data.status !== 'active') return null;

      await supabase
        .from('monitors')
        .update({ locked_at: new Date().toISOString() })
        .eq('id', monitorId);

      const { data: prevRun } = await supabase
        .from('monitor_runs')
        .select('delta_summary')
        .eq('monitor_id', monitorId)
        .eq('status', 'completed')
        .order('ran_at', { ascending: false })
        .limit(1)
        .maybeSingle();

      return {
        monitor: data,
        previousSummary: (prevRun?.delta_summary as string | null) ?? null,
      };
    });

    if (!monitor) return { skipped: true };

    const result = await step.run('exa-and-gemini-monitor-check', async () => {
      const parsedPlan = MonitorPlanSchema.safeParse(monitor.monitor.plan_json);
      return executeMonitorCheck({
        title: monitor.monitor.title,
        topic: monitor.monitor.topic,
        plan: parsedPlan.success ? parsedPlan.data : { entities: [], questions: [], watchSignals: [] },
        lastRunAt: monitor.monitor.last_run_at,
        previousSummary: monitor.previousSummary,
      });
    });

    await step.run('persist-monitor-run-and-unlock', async () => {
      const now = new Date();
      const nextRunAt = computeNextRunAt(monitor.monitor.cadence as MonitorCadence, now);
      await supabase.from('monitor_runs').insert({
        monitor_id: monitorId,
        user_id: monitor.monitor.user_id,
        status: 'completed',
        delta_summary: result.deltaSummary,
        findings_json: result.findings,
        citations_json: result.citations,
        ran_at: now.toISOString(),
      });
      await supabase
        .from('monitors')
        .update({
          last_run_at: now.toISOString(),
          next_run_at: nextRunAt.toISOString(),
          locked_at: null,
          updated_at: now.toISOString(),
        })
        .eq('id', monitorId);
    });

    return { monitorId, findings: result.findings.length };
  }
);

/**
 * 5. Council 11-School Durable Orchestrator (Round 1 parallel -> Round 2 Debate -> Round 3 Chair Synthesis)
 */
export const councilRunFn = inngest.createFunction(
  { id: 'council-11-school-run', retries: 1 },
  { event: 'cerebrium/council.run' },
  async ({ event, step }) => {
    const runId = String(event.data.runId);
    const onlySchoolKeys = event.data.onlySchoolKeys as string[] | undefined;
    const supabase = getSupabaseAdmin();

    const run = await step.run('load-council-run', async () => {
      const { data, error } = await supabase
        .from('council_runs')
        .select('*')
        .eq('id', runId)
        .single();
      if (error || !data) throw new Error(`Council run not found: ${runId}`);
      return data;
    });

    const submission: CouncilSubmission = {
      thesis: run.thesis,
      idea: run.idea,
      question: run.question,
      attachedEvidence: Array.isArray(run.attached_evidence_json) ? run.attached_evidence_json : [],
    };

    const targetSchools = onlySchoolKeys
      ? COUNCIL_SCHOOLS.filter((s) => onlySchoolKeys.includes(s.id))
      : COUNCIL_SCHOOLS;

    // Round 1: 11 durable parallel steps (each isolated and retryable)
    await Promise.all(
      targetSchools.map((school) =>
        step.run(`school-${school.id}`, async () => {
          await supabase
            .from('council_steps')
            .update({ status: 'running', error: null, updated_at: new Date().toISOString() })
            .eq('run_id', runId)
            .eq('step_key', school.id);
          try {
            const memo = await geminiCouncilAdapter.evaluateSchool(school, submission);
            await supabase
              .from('council_steps')
              .update({
                status: 'completed',
                output_json: memo,
                error: null,
                updated_at: new Date().toISOString(),
              })
              .eq('run_id', runId)
              .eq('step_key', school.id);
            return { ok: true };
          } catch (err) {
            const msg = err instanceof Error ? err.message : String(err);
            await supabase
              .from('council_steps')
              .update({ status: 'failed', error: msg, updated_at: new Date().toISOString() })
              .eq('run_id', runId)
              .eq('step_key', school.id);
            return { ok: false, error: msg };
          }
        })
      )
    );

    // Check if all 11 schools succeeded before Round 2
    const completedMemos = await step.run('collect-round1-memos', async () => {
      const { data } = await supabase
        .from('council_steps')
        .select('output_json')
        .eq('run_id', runId)
        .eq('step_type', 'school')
        .eq('status', 'completed');
      return (data ?? []).map((r) => r.output_json as SchoolMemo);
    });

    if (completedMemos.length < COUNCIL_SCHOOLS.length) {
      await step.run('mark-partial-failure', async () => {
        await supabase
          .from('council_runs')
          .update({ status: 'partial_failure', updated_at: new Date().toISOString() })
          .eq('id', runId);
      });
      return { status: 'partial_failure', completedSchools: completedMemos.length };
    }

    // Round 2: Open Debate
    const debate = await step.run('round2-open-debate', async () => {
      await supabase
        .from('council_steps')
        .update({ status: 'running', error: null, updated_at: new Date().toISOString() })
        .eq('run_id', runId)
        .eq('step_key', 'DEBATE');
      const result = await geminiCouncilAdapter.runOpenDebate(submission, completedMemos);
      await supabase
        .from('council_steps')
        .update({
          status: 'completed',
          output_json: result,
          updated_at: new Date().toISOString(),
        })
        .eq('run_id', runId)
        .eq('step_key', 'DEBATE');
      await supabase
        .from('council_runs')
        .update({ debate_json: result, updated_at: new Date().toISOString() })
        .eq('id', runId);
      return result;
    });

    // Round 3: Chair Synthesis
    await step.run('round3-chair-synthesis', async () => {
      await supabase
        .from('council_steps')
        .update({ status: 'running', error: null, updated_at: new Date().toISOString() })
        .eq('run_id', runId)
        .eq('step_key', 'CHAIR_SYNTHESIS');
      const synthesis = await geminiCouncilAdapter.runChairSynthesis(
        submission,
        completedMemos,
        debate
      );
      await supabase
        .from('council_steps')
        .update({
          status: 'completed',
          output_json: synthesis,
          updated_at: new Date().toISOString(),
        })
        .eq('run_id', runId)
        .eq('step_key', 'CHAIR_SYNTHESIS');
      await supabase
        .from('council_runs')
        .update({
          status: 'completed',
          synthesis_json: synthesis,
          updated_at: new Date().toISOString(),
        })
        .eq('id', runId);
    });

    return { status: 'completed', runId };
  }
);

export const inngestFunctions = [
  dailyMarketRefreshFn,
  dailyNewsCurationFn,
  monitorSchedulerFn,
  monitorRunFn,
  councilRunFn,
];
