import { NextRequest, NextResponse } from 'next/server';
import { z } from 'zod';
import { requireUser, UnauthorizedError } from '@/lib/firebase-admin';
import { ensureUserRecord, getSupabaseAdmin } from '@/lib/supabase-admin';
import { getGeminiModel, getOptionalEnv } from '@/lib/env';
import { inngest } from '@/lib/inngest/client';
import { COUNCIL_SCHOOLS, PROMPT_PACK_VERSION, type SchoolMemo } from '@/lib/council/schools';
import { geminiCouncilAdapter, runCouncilOrchestration } from '@/lib/council/engine';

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
      .select('id, thesis, idea, question, status, prompt_pack_version, model_id, synthesis_json, created_at, updated_at')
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

    // Seed all 13 steps (11 schools + DEBATE + CHAIR_SYNTHESIS)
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

    const { error: stepsErr } = await supabase.from('council_steps').insert(stepRows);
    if (stepsErr) {
      return NextResponse.json({ error: stepsErr.message }, { status: 500 });
    }

    // Prefer durable Inngest execution in production, falling back to direct execution if Inngest env isn't synced yet
    if (getOptionalEnv('INNGEST_EVENT_KEY')) {
      try {
        await inngest.send({
          name: 'cerebrium/council.run',
          data: { runId: run.id },
        });
        return NextResponse.json({ run, queued: true }, { status: 202 });
      } catch (inngestErr) {
        console.warn('[council.run] Inngest dispatch failed, falling back to direct execution:', inngestErr);
      }
    }

    // Direct execution fallback for local dev without Inngest server
    const outcome = await runCouncilOrchestration({
      submission: parsed.data,
      adapter: geminiCouncilAdapter,
      persistence: {
        async markStepRunning(stepKey) {
          await supabase
            .from('council_steps')
            .update({ status: 'running', error: null, updated_at: new Date().toISOString() })
            .eq('run_id', run.id)
            .eq('step_key', stepKey);
        },
        async markStepCompleted(stepKey, output) {
          await supabase
            .from('council_steps')
            .update({ status: 'completed', output_json: output, error: null, updated_at: new Date().toISOString() })
            .eq('run_id', run.id)
            .eq('step_key', stepKey);
        },
        async markStepFailed(stepKey, errorMessage) {
          await supabase
            .from('council_steps')
            .update({ status: 'failed', error: errorMessage, updated_at: new Date().toISOString() })
            .eq('run_id', run.id)
            .eq('step_key', stepKey);
        },
        async getCompletedSchoolMemos() {
          const { data } = await supabase
            .from('council_steps')
            .select('output_json')
            .eq('run_id', run.id)
            .eq('step_type', 'school')
            .eq('status', 'completed');
          return (data ?? []).map((r) => r.output_json as SchoolMemo);
        },
      },
    });

    await supabase
      .from('council_runs')
      .update({
        status: outcome.status,
        debate_json: outcome.debate ?? null,
        synthesis_json: outcome.synthesis ?? null,
        updated_at: new Date().toISOString(),
      })
      .eq('id', run.id);

    return NextResponse.json({ run: { ...run, status: outcome.status }, queued: false }, { status: 201 });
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
