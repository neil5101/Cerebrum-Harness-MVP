import { describe, expect, it } from 'vitest';
import {
  COUNCIL_SCHOOLS,
  type ChairSynthesis,
  type OpenDebate,
  type SchoolMemo,
} from '@/lib/council/schools';
import {
  runCouncilOrchestration,
  type CouncilModelAdapter,
  type StepPersistence,
} from '@/lib/council/engine';

function makeMemo(schoolId: SchoolMemo['school_id']): SchoolMemo {
  return {
    school_id: schoolId,
    stance: 'cautious_bull',
    conviction_1_to_5: 4,
    headline_verdict: `${schoolId} sees asymmetric upside if liquidity holds.`,
    reasoning_thread: [
      'Framed thesis through primary risk-reward lens.',
      'Checked attached monitor capex backlog evidence against valuation.',
    ],
    core_thesis_assessment:
      'Fundamental earnings momentum is supportive, though valuation leaves narrow margin for policy errors.',
    key_evidence_or_gaps: ['Attached monitor finding confirms capex acceleration', 'Missing 2027 FCF bridge'],
    blind_spots: ['Crowded positioning risk'],
    falsification_trigger: '10Y real yields breaking above 2.60% for two consecutive weeks.',
    suggested_improvement: 'Pair long exposure with OTM index puts or a 2Y-10Y steepener hedge.',
  };
}

describe('11-School Council Durable Pipeline Seam', () => {
  it('isolates a single school failure so the other 10 succeed, then completes Debate & Synthesis on targeted retry', async () => {
    const store = new Map<string, { status: string; output?: unknown; error?: string }>();
    let failTalebOnce = true;

    const persistence: StepPersistence = {
      async markStepRunning(k) {
        store.set(k, { status: 'running' });
      },
      async markStepCompleted(k, output) {
        store.set(k, { status: 'completed', output });
      },
      async markStepFailed(k, error) {
        store.set(k, { status: 'failed', error });
      },
      async getCompletedSchoolMemos() {
        return COUNCIL_SCHOOLS.map((s) => store.get(s.id))
          .filter((r) => r?.status === 'completed' && r.output)
          .map((r) => r!.output as SchoolMemo);
      },
    };

    const adapter: CouncilModelAdapter = {
      async evaluateSchool(school) {
        if (school.id === 'TALEB' && failTalebOnce) {
          failTalebOnce = false;
          throw new Error('Simulated transient 503');
        }
        return makeMemo(school.id);
      },
      async runOpenDebate(): Promise<OpenDebate> {
        return {
          sharpest_fault_lines: [
            {
              topic: 'Valuation vs. Liquidity Impulse',
              proponents: ['HOWELL', 'SOROS'],
              challengers: ['BUFFETT', 'SHILLER'],
              exchange: 'Howell notes global liquidity expansion supports multiples while Buffett warns margin of safety is thin.',
              resolution_status: 'conditional',
            },
            {
              topic: 'Tail Risk & Positioning',
              proponents: ['DALIO'],
              challengers: ['TALEB', 'MINSKY'],
              exchange: 'Taleb highlights concave left-tail risk if funding spreads widen.',
              resolution_status: 'leaning_bear',
            },
          ],
          deliberation_thread: [
            {
              speaker: 'HOWELL',
              responding_to: 'BUFFETT',
              point: 'Global liquidity expansion is carrying multiples further than static DCF assumes.',
            },
          ],
          notable_concessions: ['Buffett concedes near-term cash-flow visibility is stronger than prior cycle.'],
        };
      },
      async runChairSynthesis(): Promise<ChairSynthesis> {
        return {
          overall_verdict: 'proceed_with_hedges',
          executive_summary:
            'A majority of schools see constructive upside over 6–12 months, provided left-tail rate risk is explicitly hedged.',
          conviction_tally: { bullish: 11, neutral: 0, bearish: 0, average_conviction: 4.0 },
          steelman_bull: 'Secular capex demand plus supportive liquidity drives earnings beats.',
          steelman_bear: 'Valuation compression under a rates shock creates asymmetric downside.',
          concrete_thesis_improvements: [
            'Define explicit entry valuation cap.',
            'Add tail-risk hedge against 10Y yield spike.',
            'Track quarterly hyperscaler capex revisions.',
          ],
          falsification_triggers: [
            'Two consecutive quarters of capex guidance cuts.',
            '10Y US Treasury yield > 5.0%.',
          ],
          next_research_checklist: [
            'Audit balance-sheet leverage ratios.',
            'Check options skew pricing for 6M downside protection.',
          ],
        };
      },
    };

    const submission = {
      thesis: 'AI infrastructure capex remains structurally under-supplied through 2027.',
      idea: 'Long power & grid equipment leaders vs. broad index.',
      question: 'Is this already priced in, and what macro shock breaks the thesis?',
      attachedEvidence: [{ title: 'Monitor Delta', detail: 'Grid backlog rose 18% YoY.' }],
    };

    // Pass 1: Taleb fails, other 10 succeed
    const first = await runCouncilOrchestration({ submission, adapter, persistence });
    expect(first.status).toBe('partial_failure');
    expect(first.completedSchools).toBe(10);
    expect(first.failedSchools).toEqual(['TALEB']);
    expect(store.get('BUFFETT')?.status).toBe('completed');
    expect(store.get('TALEB')?.status).toBe('failed');

    // Pass 2: Retry ONLY Taleb -> all 11 complete -> Debate + Chair Synthesis complete
    const second = await runCouncilOrchestration({
      submission,
      adapter,
      persistence,
      onlySchoolKeys: ['TALEB'],
    });
    expect(second.status).toBe('completed');
    expect(second.completedSchools).toBe(11);
    expect(second.debate?.sharpest_fault_lines).toHaveLength(2);
    expect(second.synthesis?.overall_verdict).toBe('proceed_with_hedges');
  });
});
