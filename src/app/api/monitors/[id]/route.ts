import { NextRequest, NextResponse } from 'next/server';
import { z } from 'zod';
import { requireUser, UnauthorizedError } from '@/lib/firebase-admin';
import { getSupabaseAdmin } from '@/lib/supabase-admin';
import { computeNextRunAt, MONITOR_CADENCES } from '@/lib/monitor/cadence';
import { MonitorPlanSchema } from '@/lib/monitor/runner';

const UpdateMonitorSchema = z.object({
  title: z.string().min(2).max(160).optional(),
  topic: z.string().min(5).max(800).optional(),
  plan: MonitorPlanSchema.optional(),
  cadence: z.enum(MONITOR_CADENCES).optional(),
  status: z.enum(['active', 'paused']).optional(),
});

export async function PATCH(
  req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const user = await requireUser(req);
    const { id } = await context.params;

    const parsed = UpdateMonitorSchema.safeParse(await req.json());
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues.map((i) => i.message).join('; ') },
        { status: 400 }
      );
    }

    const supabase = getSupabaseAdmin();
    const { data: existing } = await supabase
      .from('monitors')
      .select('*')
      .eq('id', id)
      .eq('user_id', user.uid)
      .maybeSingle();

    if (!existing) {
      return NextResponse.json({ error: 'Monitor not found' }, { status: 404 });
    }

    const now = new Date();
    const updatePayload: Record<string, unknown> = {
      updated_at: now.toISOString(),
    };

    if (parsed.data.title !== undefined) updatePayload.title = parsed.data.title.trim();
    if (parsed.data.topic !== undefined) updatePayload.topic = parsed.data.topic.trim();
    if (parsed.data.plan !== undefined) updatePayload.plan_json = parsed.data.plan;
    if (parsed.data.status !== undefined) updatePayload.status = parsed.data.status;
    if (parsed.data.cadence !== undefined) {
      updatePayload.cadence = parsed.data.cadence;
      updatePayload.next_run_at = computeNextRunAt(parsed.data.cadence, now).toISOString();
    } else if (parsed.data.status === 'active' && existing.status === 'paused') {
      updatePayload.next_run_at = computeNextRunAt(existing.cadence, now).toISOString();
    }

    const { data, error } = await supabase
      .from('monitors')
      .update(updatePayload)
      .eq('id', id)
      .eq('user_id', user.uid)
      .select('*')
      .single();

    if (error) {
      return NextResponse.json({ error: error.message }, { status: 500 });
    }

    return NextResponse.json({ monitor: data });
  } catch (err) {
    if (err instanceof UnauthorizedError) {
      return NextResponse.json({ error: err.message }, { status: 401 });
    }
    return NextResponse.json(
      { error: err instanceof Error ? err.message : 'Failed to update monitor' },
      { status: 500 }
    );
  }
}

export async function DELETE(
  req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const user = await requireUser(req);
    const { id } = await context.params;
    const supabase = getSupabaseAdmin();

    const { data, error } = await supabase
      .from('monitors')
      .delete()
      .eq('id', id)
      .eq('user_id', user.uid)
      .select('id')
      .maybeSingle();

    if (error) {
      return NextResponse.json({ error: error.message }, { status: 500 });
    }
    if (!data) {
      return NextResponse.json({ error: 'Monitor not found' }, { status: 404 });
    }

    return NextResponse.json({ deleted: id });
  } catch (err) {
    if (err instanceof UnauthorizedError) {
      return NextResponse.json({ error: err.message }, { status: 401 });
    }
    return NextResponse.json(
      { error: err instanceof Error ? err.message : 'Failed to delete monitor' },
      { status: 500 }
    );
  }
}
