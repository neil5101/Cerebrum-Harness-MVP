import { NextRequest, NextResponse } from 'next/server';
import { requireUser, UnauthorizedError } from '@/lib/firebase-admin';
import { getSupabaseAdmin } from '@/lib/supabase-admin';

/**
 * Resets targeted failed steps (or all failed steps) back to `pending`
 * and sets the run back to `running` so the client's /advance loop retries only those steps.
 */
export async function POST(
  req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const user = await requireUser(req);
    const { id } = await context.params;
    const body = (await req.json().catch(() => ({}))) as { stepKeys?: string[] };

    const supabase = getSupabaseAdmin();
    const { data: run } = await supabase
      .from('council_runs')
      .select('*')
      .eq('id', id)
      .eq('user_id', user.uid)
      .maybeSingle();

    if (!run) {
      return NextResponse.json({ error: 'Council run not found' }, { status: 404 });
    }

    let query = supabase
      .from('council_steps')
      .update({ status: 'pending', error: null, updated_at: new Date().toISOString() })
      .eq('run_id', id);

    if (body.stepKeys && body.stepKeys.length > 0) {
      query = query.in('step_key', body.stepKeys);
    } else {
      query = query.eq('status', 'failed');
    }

    const { error: resetErr } = await query;
    if (resetErr) {
      return NextResponse.json({ error: resetErr.message }, { status: 500 });
    }

    const { data: updatedRun, error: runErr } = await supabase
      .from('council_runs')
      .update({ status: 'running', updated_at: new Date().toISOString() })
      .eq('id', id)
      .select('*')
      .single();

    if (runErr) {
      return NextResponse.json({ error: runErr.message }, { status: 500 });
    }

    const { data: steps } = await supabase.from('council_steps').select('*').eq('run_id', id);
    return NextResponse.json({ run: updatedRun, steps: steps ?? [] });
  } catch (err) {
    if (err instanceof UnauthorizedError) {
      return NextResponse.json({ error: err.message }, { status: 401 });
    }
    return NextResponse.json(
      { error: err instanceof Error ? err.message : 'Retry failed' },
      { status: 500 }
    );
  }
}
