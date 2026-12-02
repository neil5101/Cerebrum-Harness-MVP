import { NextRequest, NextResponse } from 'next/server';
import { z } from 'zod';
import { requireUser, UnauthorizedError } from '@/lib/firebase-admin';
import { ensureUserRecord, getSupabaseAdmin } from '@/lib/supabase-admin';
import { getGeminiModel } from '@/lib/env';
import { COUNCIL_SCHOOLS, PROMPT_PACK_VERSION } from '@/lib/council/schools';

const CreateCouncilRunSchema = z.object({
  thesis: z.string().min(10).max(2000),
  idea: z.string().min(5).max(1500),
  question: z.string().min(5).max(1000),
  attachedEvidence: z
    .array(
      z.object({
        title: z.string().min(1),
        detail: z.string().min(1),
        url: z.string().optional(),
      })
    )
    .default([]),
});

export async function GET(req: NextRequest) {
  try {
    const user = await requireUser(req);
    const supabase = getSupabaseAdmin();

    const { data, error } = await supabase
      .from('council_runs')
      .select(
        'id, thesis, idea, question, status, prompt_pack_version, model_id, debate_json, synthesis_json, created_at, updated_at'
      )
      .eq('user_id', user.uid)
      .order('created_at', { ascending: false })
      .limit(30);

    if (error) {
      return NextResponse.json({ error: error.message }, { status: 500 });
    }

    return NextResponse.json({ runs: data ?? [] });
  } catch (err) {
    if (err instanceof UnauthorizedError) {
      return NextResponse.json({ error: err.message }, { status: 401 });
    }
    return NextResponse.json(
      { error: err instanceof Error ? err.message : 'Failed to load council runs' },
      { status: 500 }
    );
  }
}

/**
 * Creates a Council run + 13 pending steps immediately (<300ms) so Vercel never times out.
 * The client drives fast, bounded batches via POST /api/council/[id]/advance.
 */
export async function POST(req: NextRequest) {
  try {
    const user = await requireUser(req);
    await ensureUserRecord(user);

    const parsed = CreateCouncilRunSchema.safeParse(await req.json());
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues.map((i) => i.message).join('; ') },
        { status: 400 }
      );
    }

    const supabase = getSupabaseAdmin();
    const modelId = getGeminiModel();

    const { data: run, error: runErr } = await supabase
      .from('council_runs')
      .insert({
        user_id: user.uid,
        thesis: parsed.data.thesis.trim(),
        idea: parsed.data.idea.trim(),
        question: parsed.data.question.trim(),
        attached_evidence_json: parsed.data.attachedEvidence,
        status: 'running',
        prompt_pack_version: PROMPT_PACK_VERSION,
        model_id: modelId,
      })
      .select('*')
      .single();

    if (runErr || !run) {
      return NextResponse.json({ error: runErr?.message ?? 'Failed to create run' }, { status: 500 });
    }

    const stepRows = [
      ...COUNCIL_SCHOOLS.map((s) => ({
        run_id: run.id,
        step_key: s.id,
        step_type: 'school' as const,
        status: 'pending' as const,
      })),
      { run_id: run.id, step_key: 'DEBATE', step_type: 'debate' as const, status: 'pending' as const },
      {
        run_id: run.id,
        step_key: 'CHAIR_SYNTHESIS',
        step_type: 'chair_synthesis' as const,
        status: 'pending' as const,
      },
    ];

    const { data: steps, error: stepsErr } = await supabase
      .from('council_steps')
      .insert(stepRows)
      .select('*');

    if (stepsErr) {
      return NextResponse.json({ error: stepsErr.message }, { status: 500 });
    }

    return NextResponse.json({ run, steps: steps ?? [] }, { status: 201 });
  } catch (err) {
    if (err instanceof UnauthorizedError) {
      return NextResponse.json({ error: err.message }, { status: 401 });
    }
    return NextResponse.json(
      { error: err instanceof Error ? err.message : 'Failed to start council run' },
      { status: 500 }
    );
  }
}
