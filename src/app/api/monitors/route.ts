import { NextRequest, NextResponse } from 'next/server';
import { z } from 'zod';
import { requireUser, UnauthorizedError } from '@/lib/firebase-admin';
import { ensureUserRecord, getSupabaseAdmin } from '@/lib/supabase-admin';
import { computeNextRunAt, MONITOR_CADENCES } from '@/lib/monitor/cadence';
import { MonitorPlanSchema } from '@/lib/monitor/runner';

const CreateMonitorSchema = z.object({
  title: z.string().min(2).max(160),
  topic: z.string().min(5).max(800),
  plan: MonitorPlanSchema.default({ entities: [], questions: [], watchSignals: [] }),
  cadence: z.enum(MONITOR_CADENCES).default('daily'),
});

export async function GET(req: NextRequest) {
  try {
    const user = await requireUser(req);
    const supabase = getSupabaseAdmin();

    const { data: monitors, error } = await supabase
      .from('monitors')
      .select('*')
      .eq('user_id', user.uid)
      .order('updated_at', { ascending: false });

    if (error) {
      return NextResponse.json({ error: error.message }, { status: 500 });
    }

    const monitorIds = (monitors ?? []).map((m) => m.id);
    const runsByMonitor = new Map<string, unknown[]>();

    if (monitorIds.length > 0) {
      const { data: runs } = await supabase
        .from('monitor_runs')
        .select('*')
        .in('monitor_id', monitorIds)
        .eq('user_id', user.uid)
        .order('ran_at', { ascending: false })
        .limit(60);

      for (const run of runs ?? []) {
        const list = runsByMonitor.get(run.monitor_id) ?? [];
        if (list.length < 5) {
          list.push(run);
          runsByMonitor.set(run.monitor_id, list);
        }
      }
    }

    const enriched = (monitors ?? []).map((m) => ({
      ...m,
      recent_runs: runsByMonitor.get(m.id) ?? [],
    }));

    return NextResponse.json({ monitors: enriched });
  } catch (err) {
    if (err instanceof UnauthorizedError) {
      return NextResponse.json({ error: err.message }, { status: 401 });
    }
    return NextResponse.json(
      { error: err instanceof Error ? err.message : 'Failed to load monitors' },
      { status: 500 }
    );
  }
}

export async function POST(req: NextRequest) {
  try {
    const user = await requireUser(req);
    await ensureUserRecord(user);

    const parsed = CreateMonitorSchema.safeParse(await req.json());
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues.map((i) => i.message).join('; ') },
        { status: 400 }
      );
    }

    const now = new Date();
    const nextRunAt = computeNextRunAt(parsed.data.cadence, now);
    const supabase = getSupabaseAdmin();

    const { data, error } = await supabase
      .from('monitors')
      .insert({
        user_id: user.uid,
        title: parsed.data.title.trim(),
        topic: parsed.data.topic.trim(),
        plan_json: parsed.data.plan,
        cadence: parsed.data.cadence,
        status: 'active',
        next_run_at: nextRunAt.toISOString(),
        updated_at: now.toISOString(),
      })
      .select('*')
      .single();

    if (error) {
      return NextResponse.json({ error: error.message }, { status: 500 });
    }

    return NextResponse.json({ monitor: { ...data, recent_runs: [] } }, { status: 201 });
  } catch (err) {
    if (err instanceof UnauthorizedError) {
      return NextResponse.json({ error: err.message }, { status: 401 });
    }
    return NextResponse.json(
      { error: err instanceof Error ? err.message : 'Failed to create monitor' },
      { status: 500 }
    );
  }
}
