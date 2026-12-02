import { NextRequest, NextResponse } from 'next/server';
import { requireUser, UnauthorizedError } from '@/lib/firebase-admin';
import { getSupabaseAdmin } from '@/lib/supabase-admin';

export async function GET(
  req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const user = await requireUser(req);
    const { id } = await context.params;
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

    const { data: steps, error } = await supabase
      .from('council_steps')
      .select('*')
      .eq('run_id', id)
      .order('step_type', { ascending: true })
      .order('step_key', { ascending: true });

    if (error) {
      return NextResponse.json({ error: error.message }, { status: 500 });
    }

    return NextResponse.json({ run, steps: steps ?? [] });
  } catch (err) {
    if (err instanceof UnauthorizedError) {
      return NextResponse.json({ error: err.message }, { status: 401 });
    }
    return NextResponse.json(
      { error: err instanceof Error ? err.message : 'Failed to load council run' },
      { status: 500 }
    );
  }
}
