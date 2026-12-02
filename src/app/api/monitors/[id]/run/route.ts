import { NextRequest, NextResponse } from 'next/server';
import { requireUser, UnauthorizedError } from '@/lib/firebase-admin';
import { getSupabaseAdmin } from '@/lib/supabase-admin';
import { getOptionalEnv } from '@/lib/env';
import { inngest } from '@/lib/inngest/client';
import { computeNextRunAt, type MonitorCadence } from '@/lib/monitor/cadence';
import { executeMonitorCheck, MonitorPlanSchema } from '@/lib/monitor/runner';

export async function POST(
  req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const user = await requireUser(req);
    const { id } = await context.params;
    const supabase = getSupabaseAdmin();

    const { data: monitor } = await supabase
      .from('monitors')
      .select('*')
      .eq('id', id)
      .eq('user_id', user.uid)
      .maybeSingle();

    if (!monitor) {
      return NextResponse.json({ error: 'Monitor not found' }, { status: 404 });
    }

    // Prefer durable Inngest dispatch when configured, falling back to direct execution if Inngest env isn't synced yet
    if (getOptionalEnv('INNGEST_EVENT_KEY')) {
      try {
        await inngest.send({
          name: 'cerebrium/monitor.run',
          data: { monitorId: id },
        });
        return NextResponse.json({ queued: true, monitorId: id }, { status: 202 });
      } catch (inngestErr) {
        console.warn('[monitor.run] Inngest dispatch failed, falling back to direct execution:', inngestErr);
      }
    }

    // Direct execution fallback for local dev without Inngest server
    const { data: prevRun } = await supabase
      .from('monitor_runs')
      .select('delta_summary')
      .eq('monitor_id', id)
      .eq('status', 'completed')
      .order('ran_at', { ascending: false })
      .limit(1)
      .maybeSingle();

    const parsedPlan = MonitorPlanSchema.safeParse(monitor.plan_json);
    const result = await executeMonitorCheck({
      title: monitor.title,
      topic: monitor.topic,
      plan: parsedPlan.success ? parsedPlan.data : { entities: [], questions: [], watchSignals: [] },
      lastRunAt: monitor.last_run_at,
      previousSummary: (prevRun?.delta_summary as string | null) ?? null,
    });

    const now = new Date();
    const nextRunAt = computeNextRunAt(monitor.cadence as MonitorCadence, now);

    const { data: runRow, error: runErr } = await supabase
      .from('monitor_runs')
      .insert({
        monitor_id: id,
        user_id: user.uid,
        status: 'completed',
        delta_summary: result.deltaSummary,
        findings_json: result.findings,
        citations_json: result.citations,
        ran_at: now.toISOString(),
      })
      .select('*')
      .single();

    if (runErr) {
      return NextResponse.json({ error: runErr.message }, { status: 500 });
    }

    await supabase
      .from('monitors')
      .update({
        last_run_at: now.toISOString(),
        next_run_at: nextRunAt.toISOString(),
        locked_at: null,
        updated_at: now.toISOString(),
      })
      .eq('id', id);

    return NextResponse.json({ run: runRow });
  } catch (err) {
    if (err instanceof UnauthorizedError) {
      return NextResponse.json({ error: err.message }, { status: 401 });
    }
    return NextResponse.json(
      { error: err instanceof Error ? err.message : 'Failed to run monitor' },
      { status: 500 }
    );
  }
}
