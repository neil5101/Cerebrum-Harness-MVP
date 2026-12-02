import { generateStructuredJson } from '@/lib/gemini';
import {
  COUNCIL_SCHOOLS,
  SchoolMemoSchema,
  OpenDebateSchema,
  ChairSynthesisSchema,
  type SchoolDefinition,
  type SchoolMemo,
  type OpenDebate,
  type ChairSynthesis,
} from '@/lib/council/schools';

export interface CouncilSubmission {
  thesis: string;
  idea: string;
  question: string;
  attachedEvidence: Array<{
    title: string;
    detail: string;
    url?: string;
  }>;
}

export interface CouncilModelAdapter {
  evaluateSchool(school: SchoolDefinition, submission: CouncilSubmission): Promise<SchoolMemo>;
  runOpenDebate(submission: CouncilSubmission, memos: SchoolMemo[]): Promise<OpenDebate>;
  runChairSynthesis(
    submission: CouncilSubmission,
    memos: SchoolMemo[],
    debate: OpenDebate
  ): Promise<ChairSynthesis>;
}

function formatSubmissionBlock(sub: CouncilSubmission): string {
  const evidenceText =
    sub.attachedEvidence.length > 0
      ? sub.attachedEvidence
          .map((e, i) => `  ${i + 1}. ${e.title}: ${e.detail}${e.url ? ` (${e.url})` : ''}`)
          .join('\n')
      : '  None attached (evaluate strictly on stated thesis/idea and explicitly flag missing empirical evidence).';

  return `THESIS:\n${sub.thesis}\n\nIDEA:\n${sub.idea}\n\nKEY QUESTION:\n${sub.question}\n\nATTACHED EVIDENCE:\n${evidenceText}`;
}

export const geminiCouncilAdapter: CouncilModelAdapter = {
  async evaluateSchool(school, submission) {
    const { data } = await generateStructuredJson({
      systemInstruction: `You are ${school.name} representing the "${school.tradition}" school of investment thought on an institutional investment committee.
Core analytical lens: ${school.coreLens}
Signature questions you always ask:
${school.signatureQuestions.map((q) => `- ${q}`).join('\n')}
Anti-sycophancy rule: ${school.antiSycophancyRule}

Strict quality rules:
- Write clear, concrete, institutional English—never vague platitudes or filler.
- Ground every critique in the exact thesis, idea, question, and attached evidence provided.
- If crucial numbers or facts are missing, explicitly list them under key_evidence_or_gaps instead of inventing numbers.
- Set school_id strictly to "${school.id}".`,
      prompt: `${formatSubmissionBlock(submission)}

Return JSON matching:
{
  "school_id": "${school.id}",
  "stance": "bullish" | "cautious_bull" | "neutral" | "cautious_bear" | "bearish",
  "conviction_1_to_5": 1..5,
  "headline_verdict": "...",
  "reasoning_thread": ["Step 1: framing the thesis through my lens...", "Step 2: testing the evidence and numbers...", "Step 3: weighing the sharpest counter-case...", "Step 4: arriving at my stance and conviction..."],
  "core_thesis_assessment": "...",
  "key_evidence_or_gaps": ["...", "..."],
  "blind_spots": ["..."],
  "falsification_trigger": "...",
  "suggested_improvement": "..."
}`,
      schema: SchoolMemoSchema,
      temperature: 0.35,
    });
    return data;
  },

  async runOpenDebate(submission, memos) {
    const memoSummary = memos
      .map(
        (m) =>
          `[${m.school_id}] stance=${m.stance} (conv=${m.conviction_1_to_5}/5) | ${m.headline_verdict}\n  Assessment: ${m.core_thesis_assessment}\n  Blind spots: ${m.blind_spots.join('; ')}`
      )
      .join('\n\n');

    const { data } = await generateStructuredJson({
      systemInstruction: `You are moderating Round 2 (Open Debate / Cross-Examination) of an 11-school investment council.
Identify the 2–5 sharpest intellectual fault lines across the 11 memos and write direct, substantive school-to-school exchanges (proponents vs. challengers), plus notable concessions where one school's critique forces another to refine its view.
Be crisp, specific, and grounded strictly in the Round 1 memos.`,
      prompt: `${formatSubmissionBlock(submission)}\n\nROUND 1 MEMOS (11 SCHOOLS):\n${memoSummary}\n\nReturn JSON: { sharpest_fault_lines: [{ topic, proponents, challengers, exchange, resolution_status }], deliberation_thread: [{ speaker: "<SCHOOL_ID>", responding_to: "<SCHOOL_ID or ALL>", point: "Direct, sharp committee remark..." }], notable_concessions: [...] }`,
      schema: OpenDebateSchema,
      temperature: 0.3,
    });
    return data;
  },

  async runChairSynthesis(submission, memos, debate) {
    const memoSummary = memos
      .map(
        (m) =>
          `[${m.school_id}] stance=${m.stance} (conv=${m.conviction_1_to_5}/5) | ${m.headline_verdict} | Improvement: ${m.suggested_improvement} | Falsification: ${m.falsification_trigger}`
      )
      .join('\n');

    const { data } = await generateStructuredJson({
      systemInstruction: `You are the Chair of the 11-school Investment Council delivering Round 3 (Final Synthesis & Thesis Improvements).
Synthesize the 11 memos and Round 2 open debate into a decisive, practical investment committee memo:
- Accurate conviction_tally matching the 11 schools (bullish = bullish + cautious_bull, neutral = neutral, bearish = bearish + cautious_bear).
- Steelmanned bull and bear cases.
- Concrete, actionable thesis improvements that directly answer the user's Question.
- Specific falsification triggers and next research checklist.`,
      prompt: `${formatSubmissionBlock(submission)}\n\nROUND 1 SUMMARY:\n${memoSummary}\n\nROUND 2 DEBATE:\n${JSON.stringify(debate)}\n\nReturn JSON matching ChairSynthesisSchema.`,
      schema: ChairSynthesisSchema,
      temperature: 0.25,
    });
    return data;
  },
};

export interface StepPersistence {
  markStepRunning(stepKey: string): Promise<void>;
  markStepCompleted(stepKey: string, output: unknown): Promise<void>;
  markStepFailed(stepKey: string, errorMessage: string): Promise<void>;
  getCompletedSchoolMemos(): Promise<SchoolMemo[]>;
}

/**
 * Orchestrates Round 1 (independent parallel steps per school so 1 failure never kills the other 10),
 * followed by Round 2 (Open Debate) and Round 3 (Chair Synthesis) once all 11 schools are complete.
 */
export async function runCouncilOrchestration(params: {
  submission: CouncilSubmission;
  adapter: CouncilModelAdapter;
  persistence: StepPersistence;
  onlySchoolKeys?: string[];
}): Promise<{
  status: 'completed' | 'partial_failure';
  completedSchools: number;
  failedSchools: string[];
  debate?: OpenDebate;
  synthesis?: ChairSynthesis;
}> {
  const targetSchools = params.onlySchoolKeys
    ? COUNCIL_SCHOOLS.filter((s) => params.onlySchoolKeys!.includes(s.id))
    : COUNCIL_SCHOOLS;

  const failedSchools: string[] = [];

  // Round 1: run all targeted schools independently in parallel
  await Promise.all(
    targetSchools.map(async (school) => {
      await params.persistence.markStepRunning(school.id);
      try {
        const memo = await params.adapter.evaluateSchool(school, params.submission);
        await params.persistence.markStepCompleted(school.id, memo);
      } catch (err) {
        const msg = err instanceof Error ? err.message : String(err);
        failedSchools.push(school.id);
        await params.persistence.markStepFailed(school.id, msg);
      }
    })
  );

  const allCompletedMemos = await params.persistence.getCompletedSchoolMemos();
  if (allCompletedMemos.length < COUNCIL_SCHOOLS.length) {
    return {
      status: 'partial_failure',
      completedSchools: allCompletedMemos.length,
      failedSchools,
    };
  }

  // Round 2: Open Debate
  await params.persistence.markStepRunning('DEBATE');
  let debate: OpenDebate;
  try {
    debate = await params.adapter.runOpenDebate(params.submission, allCompletedMemos);
    await params.persistence.markStepCompleted('DEBATE', debate);
  } catch (err) {
    const msg = err instanceof Error ? err.message : String(err);
    await params.persistence.markStepFailed('DEBATE', msg);
    return {
      status: 'partial_failure',
      completedSchools: allCompletedMemos.length,
      failedSchools: ['DEBATE'],
    };
  }

  // Round 3: Chair Synthesis
  await params.persistence.markStepRunning('CHAIR_SYNTHESIS');
  try {
    const synthesis = await params.adapter.runChairSynthesis(
      params.submission,
      allCompletedMemos,
      debate
    );
    await params.persistence.markStepCompleted('CHAIR_SYNTHESIS', synthesis);
    return {
      status: 'completed',
      completedSchools: allCompletedMemos.length,
      failedSchools: [],
      debate,
      synthesis,
    };
  } catch (err) {
    const msg = err instanceof Error ? err.message : String(err);
    await params.persistence.markStepFailed('CHAIR_SYNTHESIS', msg);
    return {
      status: 'partial_failure',
      completedSchools: allCompletedMemos.length,
      failedSchools: ['CHAIR_SYNTHESIS'],
      debate,
    };
  }
}
