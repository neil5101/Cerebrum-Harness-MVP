import { NextRequest, NextResponse } from 'next/server';
import { requireUser, UnauthorizedError } from '@/lib/firebase-admin';
import { getSupabaseAdmin } from '@/lib/supabase-admin';
import { getOptionalEnv } from '@/lib/env';
import { inngest } from '@/lib/inngest/client';
import { SCHOOL_IDS, type SchoolMemo } from '@/lib/council/schools';
import { geminiCouncilAdapter, runCouncilOrchestration } from '@/lib/council/engine';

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

    const { data: failedSteps } = await supabase
      .from('council_steps')
      .select('step_key, step_type')
      .eq('run_id', id)
      .eq('status', 'failed');

    const requested = body.stepKeys?.length
      ? body.stepKeys
      : (failedSteps ?? []).map((s) => s.step_key as string);

    const schoolKeys = requested.filter((k) => (SCHOOL_IDS as readonly string[]).includes(k));

    await supabase
      .from('council_runs')
      .update({ status: 'running', updated_at: new Date().toISOString() })
      .eq('id', id);

    if (getOptionalEnv('INNGEST_EVENT_KEY')) {
      try {
        await inngest.send({
          name: 'cerebrium/council.run',
          data: { runId: id, onlySchoolKeys: schoolKeys },
        });
        return NextResponse.json({ queued: true, retrying: requested }, { status: 202 });
      } catch (inngestErr) {
        console.warn('[council.retry] Inngest dispatch failed, falling back to direct execution:', inngestErr);
      }
    }

    const outcome = await runCouncilOrchestration({
      submission: {
        thesis: run.thesis,
        idea: run.idea,
        question: run.question,
        attachedEvidence: Array.isArray(run.attached_evidence_json) ? run.attached_evidence_json : [],
      },
      adapter: geminiCouncilAdapter,
      onlySchoolKeys: schoolKeys,
      persistence: {
        async markStepRunning(stepKey) {
          await supabase
            .from('council_steps')
            .update({ status: 'running', error: null, updated_at: new Date().toISOString() })
            .eq('run_id', id)
            .eq('step_key', stepKey);
        },
        async markStepCompleted(stepKey, output) {
          await supabase
            .from('council_steps')
            .update({ status: 'completed', output_json: output, error: null, updated_at: new Date().toISOString() })
            .eq('run_id', id)
            .eq('step_key', stepKey);
        },
        async markStepFailed(stepKey, errorMessage) {
          await supabase
            .from('council_steps')
            .update({ status: 'failed', error: errorMessage, updated_at: new Date().toISOString() })
            .eq('run_id', id)
            .eq('step_key', stepKey);
        },
        async getCompletedSchoolMemos() {
          const { data } = await supabase
            .from('council_steps')
            .select('output_json')
            .eq('run_id', id)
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
        debate_json: outcome.debate ?? run.debate_json,
        synthesis_json: outcome.synthesis ?? run.synthesis_json,
        updated_at: new Date().toISOString(),
      })
      .eq('id', id);

    return NextResponse.json({ status: outcome.status, failedSchools: outcome.failedSchools });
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
