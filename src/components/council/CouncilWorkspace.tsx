'use client';

import { useCallback, useEffect, useRef, useState, type FormEvent } from 'react';
import { Scale, RotateCcw, CheckCircle2, XCircle, Loader2, Clock, Sparkles } from 'lucide-react';
import { useAuth } from '@/components/AuthProvider';
import { HendecagonCouncilLoader } from '@/components/RenaissanceLoaders';
import {
  COUNCIL_SCHOOLS,
  type ChairSynthesis,
  type OpenDebate,
  type SchoolMemo,
} from '@/lib/council/schools';

interface CouncilRunSummary {
  id: string;
  thesis: string;
  idea: string;
  question: string;
  status: 'running' | 'partial_failure' | 'completed' | 'failed';
  model_id: string;
  synthesis_json: ChairSynthesis | null;
  debate_json?: OpenDebate | null;
  created_at: string;
}

interface CouncilStepRow {
  step_key: string;
  step_type: 'school' | 'debate' | 'chair_synthesis';
  status: 'pending' | 'running' | 'completed' | 'failed';
  output_json: SchoolMemo | OpenDebate | ChairSynthesis | null;
  error: string | null;
}

interface AttachedEvidenceItem {
  title: string;
  detail: string;
  url?: string;
}

const STANCE_COLORS: Record<string, string> = {
  bullish: 'bg-[#4FA886]/15 text-[#4FA886] border-[#4FA886]/30',
  cautious_bull: 'bg-[#4FA886]/10 text-[#72C4A4] border-[#4FA886]/25',
  neutral: 'bg-[#C9A86A]/15 text-[#C9A86A] border-[#C9A86A]/30',
  cautious_bear: 'bg-[#D99B38]/15 text-[#D99B38] border-[#D99B38]/30',
  bearish: 'bg-[#C85A5A]/15 text-[#E07A7A] border-[#C85A5A]/30',
};

export function CouncilWorkspace() {
  const { authFetch } = useAuth();
  const [thesis, setThesis] = useState('');
  const [idea, setIdea] = useState('');
  const [question, setQuestion] = useState('');
  const [attachedEvidence, setAttachedEvidence] = useState<AttachedEvidenceItem[]>([]);
  const [submitting, setSubmitting] = useState(false);

  const [history, setHistory] = useState<CouncilRunSummary[]>([]);
  const [activeRun, setActiveRun] = useState<CouncilRunSummary | null>(null);
  const [steps, setSteps] = useState<CouncilStepRow[]>([]);
  const [error, setError] = useState<string | null>(null);
  const advancingRef = useRef<string | null>(null);

  // Pick up Monitor -> Council handoff if present
  useEffect(() => {
    try {
      const raw = sessionStorage.getItem('cerebrium_council_handoff');
      if (raw) {
        const parsed = JSON.parse(raw) as {
          thesis?: string;
          idea?: string;
          question?: string;
          attachedEvidence?: AttachedEvidenceItem[];
        };
        if (parsed.thesis) setThesis(parsed.thesis);
        if (parsed.idea) setIdea(parsed.idea);
        if (parsed.question) setQuestion(parsed.question);
        if (parsed.attachedEvidence) setAttachedEvidence(parsed.attachedEvidence);
        sessionStorage.removeItem('cerebrium_council_handoff');
      }
    } catch {
      // Ignore malformed sessionStorage
    }
  }, []);

  const loadHistory = useCallback(async () => {
    const res = await authFetch('/api/council');
    if (res.ok) {
      const data = (await res.json()) as { runs: CouncilRunSummary[] };
      setHistory(data.runs ?? []);
    }
  }, [authFetch]);

  const loadRunDetail = useCallback(
    async (runId: string) => {
      const res = await authFetch(`/api/council/${runId}`);
      if (res.ok) {
        const data = (await res.json()) as { run: CouncilRunSummary; steps: CouncilStepRow[] };
        setActiveRun(data.run);
        setSteps(data.steps ?? []);
      }
    },
    [authFetch]
  );

  // Timeout-proof step-by-step advancement loop: drives /api/council/[id]/advance in fast 3-school batches
  const driveRunToCompletion = useCallback(
    async (runId: string) => {
      if (advancingRef.current === runId) return;
      advancingRef.current = runId;
      try {
        for (let guard = 0; guard < 12; guard++) {
          const res = await authFetch(`/api/council/${runId}/advance`, { method: 'POST' });
          const data = (await res.json().catch(() => ({}))) as {
            run?: CouncilRunSummary;
            steps?: CouncilStepRow[];
            hasMore?: boolean;
            error?: string;
          };
          if (!res.ok) {
            setError(data.error ?? `Council step failed (${res.status})`);
            break;
          }
          if (data.run) setActiveRun(data.run);
          if (data.steps) setSteps(data.steps);
          if (!data.hasMore) break;
        }
        await loadHistory();
      } finally {
        advancingRef.current = null;
      }
    },
    [authFetch, loadHistory]
  );

  useEffect(() => {
    void loadHistory();
  }, [loadHistory]);

  // Resume any selected run that is still in `running` state
  useEffect(() => {
    if (activeRun && activeRun.status === 'running' && advancingRef.current !== activeRun.id) {
      void driveRunToCompletion(activeRun.id);
    }
  }, [activeRun, driveRunToCompletion]);

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    setSubmitting(true);
    setError(null);
    try {
      const res = await authFetch('/api/council', {
        method: 'POST',
        body: JSON.stringify({ thesis, idea, question, attachedEvidence }),
      });
      const data = (await res.json()) as {
        run?: CouncilRunSummary;
        steps?: CouncilStepRow[];
        error?: string;
      };
      if (!res.ok || !data.run) throw new Error(data.error ?? 'Failed to start Council');
      setActiveRun(data.run);
      setSteps(data.steps ?? []);
      await loadHistory();
      void driveRunToCompletion(data.run.id);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to start Council');
    } finally {
      setSubmitting(false);
    }
  }

  async function handleRetry(stepKeys?: string[]) {
    if (!activeRun) return;
    setError(null);
    const res = await authFetch(`/api/council/${activeRun.id}/retry`, {
      method: 'POST',
      body: JSON.stringify({ stepKeys }),
    });
    const data = (await res.json().catch(() => ({}))) as {
      run?: CouncilRunSummary;
      steps?: CouncilStepRow[];
      error?: string;
    };
    if (!res.ok) {
      setError(data.error ?? 'Retry failed');
      return;
    }
    if (data.run) setActiveRun(data.run);
    if (data.steps) setSteps(data.steps);
    void driveRunToCompletion(activeRun.id);
  }

  const schoolSteps = COUNCIL_SCHOOLS.map((school) => ({
    school,
    step: steps.find((s) => s.step_key === school.id),
  }));

  const debate = (activeRun?.debate_json ??
    steps.find((s) => s.step_key === 'DEBATE')?.output_json ??
    null) as OpenDebate | null;

  const synthesis = (activeRun?.synthesis_json ??
    steps.find((s) => s.step_key === 'CHAIR_SYNTHESIS')?.output_json ??
    null) as ChairSynthesis | null;

  return (
    <div className="grid gap-6 lg:grid-cols-[330px_1fr]">
      {/* Left Rail: Submission Form + History */}
      <aside className="space-y-6">
        <form
          onSubmit={handleSubmit}
          className="space-y-3.5 rounded-xl border border-[#23262E] bg-[#121418] p-5"
        >
          <div className="flex items-center gap-2 border-b border-[#23262E] pb-3">
            <Scale className="h-4 w-4 text-[#C9A86A]" />
            <h1 className="font-display text-lg font-semibold text-[#F2EFE9]">
              Convene the Council
            </h1>
          </div>

          <div>
            <label className="mb-1 block font-mono text-[10px] tracking-widest text-[#9E9A90] uppercase">
              Thesis
            </label>
            <textarea
              required
              rows={3}
              value={thesis}
              onChange={(e) => setThesis(e.target.value)}
              placeholder="Core investment thesis & macro/fundamental rationale..."
              className="w-full rounded-lg border border-[#23262E] bg-[#0B0C0E] px-3 py-2 text-xs text-[#F2EFE9] placeholder-[#69665F] focus:border-[#C9A86A] focus:outline-none"
            />
          </div>

          <div>
            <label className="mb-1 block font-mono text-[10px] tracking-widest text-[#9E9A90] uppercase">
              Idea / Expression
            </label>
            <textarea
              required
              rows={2}
              value={idea}
              onChange={(e) => setIdea(e.target.value)}
              placeholder="Specific trade, asset, or positioning expression..."
              className="w-full rounded-lg border border-[#23262E] bg-[#0B0C0E] px-3 py-2 text-xs text-[#F2EFE9] placeholder-[#69665F] focus:border-[#C9A86A] focus:outline-none"
            />
          </div>

          <div>
            <label className="mb-1 block font-mono text-[10px] tracking-widest text-[#9E9A90] uppercase">
              Key Question
            </label>
            <textarea
              required
              rows={2}
              value={question}
              onChange={(e) => setQuestion(e.target.value)}
              placeholder="What risk, timing, or sizing question must the 11 schools stress-test?"
              className="w-full rounded-lg border border-[#23262E] bg-[#0B0C0E] px-3 py-2 text-xs text-[#F2EFE9] placeholder-[#69665F] focus:border-[#C9A86A] focus:outline-none"
            />
          </div>

          {attachedEvidence.length > 0 && (
            <div className="rounded-lg border border-[#3A352A] bg-[#C9A86A]/10 p-2.5 text-[11px] text-[#C9A86A]">
              <div className="flex items-center justify-between font-medium">
                <span>{attachedEvidence.length} Monitor evidence item(s) attached</span>
                <button
                  type="button"
                  onClick={() => setAttachedEvidence([])}
                  className="text-[#9E9A90] hover:text-white"
                >
                  Clear
                </button>
              </div>
            </div>
          )}

          {error && (
            <p className="rounded border border-[#C85A5A]/40 bg-[#C85A5A]/10 p-2 text-[11px] text-[#E07A7A]">
              {error}
            </p>
          )}

          <button
            type="submit"
            disabled={submitting}
            className="w-full rounded-lg bg-[#C9A86A] px-3 py-2 text-xs font-semibold tracking-wide text-[#0B0C0E] transition hover:bg-[#D8BA7E] disabled:opacity-50"
          >
            {submitting ? 'Convening 11 Schools...' : 'Run 11-School Council'}
          </button>
        </form>

        {/* Saved Session History */}
        <div className="rounded-xl border border-[#23262E] bg-[#121418] p-4">
          <h2 className="mb-3 font-mono text-[10px] font-semibold tracking-[0.18em] text-[#9E9A90] uppercase">
            Deliberation Ledger
          </h2>
          {history.length === 0 ? (
            <p className="text-xs text-[#69665F]">No saved Council sessions yet.</p>
          ) : (
            <div className="space-y-2">
              {history.map((run) => (
                <button
                  key={run.id}
                  type="button"
                  onClick={() => void loadRunDetail(run.id)}
                  className={`w-full rounded-lg border p-2.5 text-left transition ${
                    activeRun?.id === run.id
                      ? 'border-[#C9A86A]/60 bg-[#171A20]'
                      : 'border-[#23262E] bg-[#0E1014] hover:border-[#3A352A]'
                  }`}
                >
                  <div className="line-clamp-2 text-xs font-medium text-[#F2EFE9]">{run.idea}</div>
                  <div className="mt-1 flex items-center justify-between font-mono text-[10px] text-[#69665F]">
                    <span className="uppercase">{run.status.replace('_', ' ')}</span>
                    <span>{new Date(run.created_at).toLocaleDateString()}</span>
                  </div>
                </button>
              ))}
            </div>
          )}
        </div>
      </aside>

      {/* Main Chamber */}
      <section className="space-y-6">
        {!activeRun ? (
          <div className="rounded-xl border border-[#23262E] bg-[#121418] p-12 text-center">
            <HendecagonCouncilLoader steps={[]} />
            <h2 className="font-display mt-4 text-xl font-semibold text-[#F2EFE9]">
              11-School Investment Council
            </h2>
            <p className="mx-auto mt-1.5 max-w-md text-xs leading-relaxed text-[#9E9A90]">
              Submit a Thesis, Idea, and Question on the left. Buffett, Dalio, Hasbrouck, Howell,
              Kahneman, Krugman, Minsky, Shiller, Simons, Soros, and Taleb will evaluate
              independently, debate fault lines, and deliver a Chair Synthesis.
            </p>
          </div>
        ) : (
          <>
            {/* Live Hendecagon Progress Ring */}
            <HendecagonCouncilLoader steps={steps} />

            {/* Chair Synthesis Monograph (Round 3) */}
            {synthesis && (
              <div className="rounded-xl border border-[#3A352A] bg-[#121418] p-6">
                <div className="mb-3 flex flex-wrap items-center justify-between gap-2 border-b border-[#23262E] pb-3">
                  <div className="flex items-center gap-2">
                    <Sparkles className="h-4 w-4 text-[#C9A86A]" />
                    <h2 className="font-display text-xl font-semibold text-[#F2EFE9]">
                      Chair Synthesis &amp; Improvements
                    </h2>
                  </div>
                  <span className="rounded-full border border-[#C9A86A]/40 bg-[#C9A86A]/15 px-3 py-1 font-mono text-[11px] font-semibold uppercase text-[#C9A86A]">
                    {synthesis.overall_verdict.replace(/_/g, ' ')}
                  </span>
                </div>

                <p className="text-sm leading-relaxed text-[#E7E3DC]">
                  {synthesis.executive_summary}
                </p>

                <div className="mt-4 grid grid-cols-4 gap-2 text-center text-xs">
                  <div className="rounded-lg border border-[#23262E] bg-[#0E1014] p-2.5">
                    <div className="font-mono text-[10px] text-[#69665F] uppercase">Bullish</div>
                    <div className="tabular-nums mt-0.5 text-base font-semibold text-[#4FA886]">
                      {synthesis.conviction_tally.bullish}
                    </div>
                  </div>
                  <div className="rounded-lg border border-[#23262E] bg-[#0E1014] p-2.5">
                    <div className="font-mono text-[10px] text-[#69665F] uppercase">Neutral</div>
                    <div className="tabular-nums mt-0.5 text-base font-semibold text-[#C9A86A]">
                      {synthesis.conviction_tally.neutral}
                    </div>
                  </div>
                  <div className="rounded-lg border border-[#23262E] bg-[#0E1014] p-2.5">
                    <div className="font-mono text-[10px] text-[#69665F] uppercase">Bearish</div>
                    <div className="tabular-nums mt-0.5 text-base font-semibold text-[#C85A5A]">
                      {synthesis.conviction_tally.bearish}
                    </div>
                  </div>
                  <div className="rounded-lg border border-[#23262E] bg-[#0E1014] p-2.5">
                    <div className="font-mono text-[10px] text-[#69665F] uppercase">Conviction</div>
                    <div className="tabular-nums mt-0.5 text-base font-semibold text-[#F2EFE9]">
                      {synthesis.conviction_tally.average_conviction.toFixed(1)}/5
                    </div>
                  </div>
                </div>

                <div className="mt-4 grid gap-3 md:grid-cols-2">
                  <div className="rounded-lg border border-[#4FA886]/25 bg-[#4FA886]/5 p-3.5">
                    <div className="mb-1 font-mono text-[10px] font-semibold tracking-wider text-[#4FA886] uppercase">
                      Steelman Bull
                    </div>
                    <p className="text-xs leading-relaxed text-[#D8D4CC]">
                      {synthesis.steelman_bull}
                    </p>
                  </div>
                  <div className="rounded-lg border border-[#C85A5A]/25 bg-[#C85A5A]/5 p-3.5">
                    <div className="mb-1 font-mono text-[10px] font-semibold tracking-wider text-[#E07A7A] uppercase">
                      Steelman Bear
                    </div>
                    <p className="text-xs leading-relaxed text-[#D8D4CC]">
                      {synthesis.steelman_bear}
                    </p>
                  </div>
                </div>

                <div className="mt-4 grid gap-4 md:grid-cols-2">
                  <div>
                    <h3 className="mb-1.5 font-mono text-[10px] font-semibold tracking-wider text-[#C9A86A] uppercase">
                      Concrete Thesis Improvements
                    </h3>
                    <ul className="list-disc space-y-1 pl-4 text-xs text-[#D8D4CC]">
                      {synthesis.concrete_thesis_improvements.map((item, i) => (
                        <li key={i}>{item}</li>
                      ))}
                    </ul>
                  </div>
                  <div>
                    <h3 className="mb-1.5 font-mono text-[10px] font-semibold tracking-wider text-[#C9A86A] uppercase">
                      Falsification Triggers
                    </h3>
                    <ul className="list-disc space-y-1 pl-4 text-xs text-[#D8D4CC]">
                      {synthesis.falsification_triggers.map((item, i) => (
                        <li key={i}>{item}</li>
                      ))}
                    </ul>
                  </div>
                </div>
              </div>
            )}

            {/* Open Debate (Round 2) */}
            {debate && (
              <div className="rounded-xl border border-[#23262E] bg-[#121418] p-5">
                <h2 className="font-display mb-3 text-lg font-semibold text-[#F2EFE9]">
                  Round 2 — Open Debate &amp; Deliberation Thread
                </h2>

                {debate.deliberation_thread && debate.deliberation_thread.length > 0 && (
                  <div className="mb-4 rounded-lg border border-[#3A352A] bg-[#0E1014] p-4">
                    <div className="mb-2.5 font-mono text-[10px] font-semibold tracking-[0.18em] text-[#C9A86A] uppercase">
                      Live Committee Transcript
                    </div>
                    <ol className="space-y-3 border-l border-[#3A352A] pl-4">
                      {debate.deliberation_thread.map((turn, idx) => (
                        <li key={idx} className="relative text-xs">
                          <span className="absolute -left-[21px] top-1.5 h-2 w-2 rounded-full border border-[#C9A86A] bg-[#0E1014]" />
                          <div className="mb-0.5 flex items-center gap-1.5 font-mono text-[10px]">
                            <span className="font-semibold text-[#C9A86A]">{turn.speaker}</span>
                            {turn.responding_to && (
                              <span className="text-[#69665F]">→ {turn.responding_to}</span>
                            )}
                          </div>
                          <p className="leading-relaxed text-[#D8D4CC]">{turn.point}</p>
                        </li>
                      ))}
                    </ol>
                  </div>
                )}

                <div className="space-y-3">
                  {debate.sharpest_fault_lines.map((fl, i) => (
                    <div key={i} className="rounded-lg border border-[#23262E] bg-[#0E1014] p-3.5">
                      <div className="mb-1 flex flex-wrap items-center justify-between gap-2">
                        <span className="text-xs font-semibold text-[#F2EFE9]">{fl.topic}</span>
                        <span className="font-mono text-[10px] text-[#C9A86A] uppercase">
                          {fl.proponents.join(', ')} vs. {fl.challengers.join(', ')}
                        </span>
                      </div>
                      <p className="text-xs leading-relaxed text-[#D8D4CC]">{fl.exchange}</p>
                    </div>
                  ))}
                </div>
              </div>
            )}

            {/* Round 1: All 11 Schools */}
            <div className="rounded-xl border border-[#23262E] bg-[#121418] p-5">
              <div className="mb-4 flex items-center justify-between">
                <div>
                  <h2 className="font-display text-lg font-semibold text-[#F2EFE9]">
                    Round 1 — 11 Schools of Thought
                  </h2>
                  <p className="font-mono text-[10px] text-[#69665F]">
                    MODEL: {activeRun.model_id} · STATUS: {activeRun.status.replace('_', ' ').toUpperCase()}
                  </p>
                </div>
                {activeRun.status === 'partial_failure' && (
                  <button
                    type="button"
                    onClick={() => void handleRetry()}
                    className="inline-flex items-center gap-1.5 rounded-lg border border-[#D99B38]/40 bg-[#D99B38]/10 px-3 py-1.5 text-xs font-medium text-[#D99B38] hover:bg-[#D99B38]/20"
                  >
                    <RotateCcw className="h-3.5 w-3.5" />
                    Retry Failed Steps
                  </button>
                )}
              </div>

              <div className="grid gap-3 md:grid-cols-2">
                {schoolSteps.map(({ school, step }) => {
                  const memo =
                    step?.status === 'completed' ? (step.output_json as SchoolMemo | null) : null;
                  return (
                    <div
                      key={school.id}
                      className="rounded-lg border border-[#23262E] bg-[#0E1014] p-4"
                    >
                      <div className="flex items-start justify-between gap-2">
                        <div>
                          <div className="text-xs font-semibold text-[#F2EFE9]">{school.name}</div>
                          <div className="text-[11px] text-[#69665F]">{school.tradition}</div>
                        </div>

                        {step?.status === 'completed' && memo ? (
                          <span
                            className={`rounded-full border px-2 py-0.5 font-mono text-[10px] font-semibold uppercase ${
                              STANCE_COLORS[memo.stance] ?? ''
                            }`}
                          >
                            {memo.stance.replace('_', ' ')} · {memo.conviction_1_to_5}/5
                          </span>
                        ) : step?.status === 'running' ? (
                          <Loader2 className="h-4 w-4 animate-spin text-[#C9A86A]" />
                        ) : step?.status === 'failed' ? (
                          <button
                            type="button"
                            onClick={() => void handleRetry([school.id])}
                            className="inline-flex items-center gap-1 rounded bg-[#C85A5A]/15 px-2 py-0.5 text-[10px] font-medium text-[#E07A7A] hover:bg-[#C85A5A]/25"
                          >
                            <XCircle className="h-3 w-3" />
                            Retry
                          </button>
                        ) : (
                          <Clock className="h-4 w-4 text-[#69665F]" />
                        )}
                      </div>

                      {step?.status === 'failed' && step.error && (
                        <p className="mt-2 font-mono text-[10px] text-[#E07A7A]">{step.error}</p>
                      )}

                      {memo && (
                        <div className="mt-3 space-y-2 text-xs">
                          <div className="flex items-start gap-1.5 font-medium text-[#F2EFE9]">
                            <CheckCircle2 className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[#C9A86A]" />
                            <span>{memo.headline_verdict}</span>
                          </div>
                          <p className="leading-relaxed text-[#9E9A90]">
                            {memo.core_thesis_assessment}
                          </p>
                          {memo.reasoning_thread && memo.reasoning_thread.length > 0 && (
                            <details className="rounded border border-[#23262E] bg-[#121418] p-2.5" open>
                              <summary className="cursor-pointer font-mono text-[10px] font-semibold tracking-wider text-[#C9A86A] uppercase">
                                Thread of Thinking ({memo.reasoning_thread.length} steps)
                              </summary>
                              <ol className="mt-2 space-y-1.5 border-l border-[#3A352A] pl-3 text-[11px] leading-relaxed text-[#D8D4CC]">
                                {memo.reasoning_thread.map((thought, idx) => (
                                  <li key={idx} className="relative">
                                    <span className="absolute -left-[15px] top-1.5 h-1.5 w-1.5 rounded-full bg-[#C9A86A]" />
                                    {thought}
                                  </li>
                                ))}
                              </ol>
                            </details>
                          )}
                          <div className="rounded border border-[#23262E] bg-[#121418] p-2 text-[11px] text-[#D8D4CC]">
                            <span className="font-semibold text-[#C9A86A]">Improvement:</span>{' '}
                            {memo.suggested_improvement}
                          </div>
                          <div className="text-[11px] text-[#69665F]">
                            <span className="font-semibold text-[#9E9A90]">Falsification:</span>{' '}
                            {memo.falsification_trigger}
                          </div>
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
            </div>
          </>
        )}
      </section>
    </div>
  );
}
