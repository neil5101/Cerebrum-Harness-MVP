import { NextRequest, NextResponse } from 'next/server';
import { requireUser, UnauthorizedError } from '@/lib/firebase-admin';
import { getSupabaseAdmin } from '@/lib/supabase-admin';
import {
  COUNCIL_SCHOOLS,
  type OpenDebate,
  type SchoolMemo,
} from '@/lib/council/schools';
import { geminiCouncilAdapter, type CouncilSubmission } from '@/lib/council/engine';

const SCHOOL_BATCH_SIZE = 3;

/**
 * Advances a Council run by one fast, timeout-proof batch:
 * - Up to 3 pending schools in parallel (Round 1)
 * - Then Round 2 Open Debate
 * - Then Round 3 Chair Synthesis
 */
export async function POST(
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

    const { data: steps, error: stepsErr } = await supabase
      .from('council_steps')
      .select('*')
      .eq('run_id', id);

    if (stepsErr || !steps) {
      return NextResponse.json({ error: stepsErr?.message ?? 'Steps not found' }, { status: 500 });
    }

    const submission: CouncilSubmission = {
      thesis: run.thesis,
      idea: run.idea,
      question: run.question,
      attachedEvidence: Array.isArray(run.attached_evidence_json) ? run.attached_evidence_json : [],
    };

    // Recover any stale "running" steps older than 45s back to pending
    const staleCutoff = Date.now() - 45_000;
    const pendingSchoolSteps = steps.filter(
      (s) =>
        s.step_type === 'school' &&
        (s.status === 'pending' ||
          (s.status === 'running' && Date.parse(s.updated_at) < staleCutoff))
    );

    if (pendingSchoolSteps.length > 0) {
      const batch = pendingSchoolSteps.slice(0, SCHOOL_BATCH_SIZE);
      await Promise.all(
        batch.map(async (stepRow) => {
          const school = COUNCIL_SCHOOLS.find((sc) => sc.id === stepRow.step_key);
          if (!school) return;

          await supabase
            .from('council_steps')
            .update({
              status: 'running',
              error: null,
              attempts: (stepRow.attempts ?? 0) + 1,
              updated_at: new Date().toISOString(),
            })
            .eq('run_id', id)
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
              .eq('run_id', id)
              .eq('step_key', school.id);
          } catch (err) {
            const msg = err instanceof Error ? err.message : String(err);
            await supabase
              .from('council_steps')
              .update({
                status: 'failed',
                error: msg,
                updated_at: new Date().toISOString(),
              })
              .eq('run_id', id)
              .eq('step_key', school.id);
          }
        })
      );

      const { data: updatedSteps } = await supabase
        .from('council_steps')
        .select('*')
        .eq('run_id', id);

      const remainingPending = (updatedSteps ?? []).filter(
        (s) => s.step_type === 'school' && s.status === 'pending'
      ).length;
      const failedCount = (updatedSteps ?? []).filter(
        (s) => s.step_type === 'school' && s.status === 'failed'
      ).length;

      let nextStatus = run.status;
      let hasMore = true;
      if (remainingPending === 0 && failedCount > 0) {
        nextStatus = 'partial_failure';
        hasMore = false;
        await supabase
          .from('council_runs')
          .update({ status: 'partial_failure', updated_at: new Date().toISOString() })
          .eq('id', id);
      }

      return NextResponse.json({
        run: { ...run, status: nextStatus },
        steps: updatedSteps ?? [],
        hasMore,
      });
    }

    // Check if all 11 schools completed
    const completedSchoolSteps = steps.filter(
      (s) => s.step_type === 'school' && s.status === 'completed' && s.output_json
    );
    if (completedSchoolSteps.length < COUNCIL_SCHOOLS.length) {
      await supabase
        .from('council_runs')
        .update({ status: 'partial_failure', updated_at: new Date().toISOString() })
        .eq('id', id);
      return NextResponse.json({
        run: { ...run, status: 'partial_failure' },
        steps,
        hasMore: false,
      });
    }

    const memos = completedSchoolSteps.map((s) => s.output_json as SchoolMemo);
    const debateStep = steps.find((s) => s.step_key === 'DEBATE');
    const chairStep = steps.find((s) => s.step_key === 'CHAIR_SYNTHESIS');

    // Round 2: Open Debate
    if (debateStep && debateStep.status !== 'completed') {
      await supabase
        .from('council_steps')
        .update({ status: 'running', error: null, updated_at: new Date().toISOString() })
        .eq('run_id', id)
        .eq('step_key', 'DEBATE');
      try {
        const debate = await geminiCouncilAdapter.runOpenDebate(submission, memos);
        await supabase
          .from('council_steps')
          .update({
            status: 'completed',
            output_json: debate,
            error: null,
            updated_at: new Date().toISOString(),
          })
          .eq('run_id', id)
          .eq('step_key', 'DEBATE');
        await supabase
          .from('council_runs')
          .update({ debate_json: debate, updated_at: new Date().toISOString() })
          .eq('id', id);
      } catch (err) {
        const msg = err instanceof Error ? err.message : String(err);
        await supabase
          .from('council_steps')
          .update({ status: 'failed', error: msg, updated_at: new Date().toISOString() })
          .eq('run_id', id)
          .eq('step_key', 'DEBATE');
        await supabase
          .from('council_runs')
          .update({ status: 'partial_failure', updated_at: new Date().toISOString() })
          .eq('id', id);
        const { data: updatedSteps } = await supabase.from('council_steps').select('*').eq('run_id', id);
        return NextResponse.json({
          run: { ...run, status: 'partial_failure' },
          steps: updatedSteps ?? [],
          hasMore: false,
        });
      }

      const { data: updatedRun } = await supabase.from('council_runs').select('*').eq('id', id).single();
      const { data: updatedSteps } = await supabase.from('council_steps').select('*').eq('run_id', id);
      return NextResponse.json({ run: updatedRun ?? run, steps: updatedSteps ?? [], hasMore: true });
    }

    // Round 3: Chair Synthesis
    if (chairStep && chairStep.status !== 'completed') {
      const debate = (run.debate_json ?? debateStep?.output_json) as OpenDebate;
      await supabase
        .from('council_steps')
        .update({ status: 'running', error: null, updated_at: new Date().toISOString() })
        .eq('run_id', id)
        .eq('step_key', 'CHAIR_SYNTHESIS');
      try {
        const synthesis = await geminiCouncilAdapter.runChairSynthesis(submission, memos, debate);
        await supabase
          .from('council_steps')
          .update({
            status: 'completed',
            output_json: synthesis,
            error: null,
            updated_at: new Date().toISOString(),
          })
          .eq('run_id', id)
          .eq('step_key', 'CHAIR_SYNTHESIS');
        await supabase
          .from('council_runs')
          .update({
            status: 'completed',
            synthesis_json: synthesis,
            updated_at: new Date().toISOString(),
          })
          .eq('id', id);
      } catch (err) {
        const msg = err instanceof Error ? err.message : String(err);
        await supabase
          .from('council_steps')
          .update({ status: 'failed', error: msg, updated_at: new Date().toISOString() })
          .eq('run_id', id)
          .eq('step_key', 'CHAIR_SYNTHESIS');
        await supabase
          .from('council_runs')
          .update({ status: 'partial_failure', updated_at: new Date().toISOString() })
          .eq('id', id);
      }

      const { data: updatedRun } = await supabase.from('council_runs').select('*').eq('id', id).single();
      const { data: updatedSteps } = await supabase.from('council_steps').select('*').eq('run_id', id);
      return NextResponse.json({ run: updatedRun ?? run, steps: updatedSteps ?? [], hasMore: false });
    }

    return NextResponse.json({ run, steps, hasMore: false });
  } catch (err) {
    if (err instanceof UnauthorizedError) {
      return NextResponse.json({ error: err.message }, { status: 401 });
    }
    return NextResponse.json(
      { error: err instanceof Error ? err.message : 'Advance failed' },
      { status: 500 }
    );
  }
}
