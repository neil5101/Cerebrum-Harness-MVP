'use client';

import { useCallback, useEffect, useState, type FormEvent } from 'react';
import { Scale, RotateCcw, CheckCircle2, XCircle, Loader2, Clock, Sparkles } from 'lucide-react';
import { useAuth } from '@/components/AuthProvider';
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
  bullish: 'bg-emerald-500/15 text-emerald-300 border-emerald-500/30',
  cautious_bull: 'bg-teal-500/15 text-teal-300 border-teal-500/30',
  neutral: 'bg-slate-500/20 text-slate-300 border-slate-500/30',
  cautious_bear: 'bg-amber-500/15 text-amber-300 border-amber-500/30',
  bearish: 'bg-rose-500/15 text-rose-300 border-rose-500/30',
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

  useEffect(() => {
    void loadHistory();
  }, [loadHistory]);

  // Poll while a run is actively executing
  useEffect(() => {
    if (!activeRun || activeRun.status !== 'running') return;
    const timer = setInterval(() => {
      void loadRunDetail(activeRun.id);
    }, 3000);
    return () => clearInterval(timer);
  }, [activeRun, loadRunDetail]);

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    setSubmitting(true);
    setError(null);
    try {
      const res = await authFetch('/api/council', {
        method: 'POST',
        body: JSON.stringify({ thesis, idea, question, attachedEvidence }),
      });
      const data = (await res.json()) as { run?: CouncilRunSummary; error?: string };
      if (!res.ok || !data.run) throw new Error(data.error ?? 'Failed to start Council');
      await loadHistory();
      await loadRunDetail(data.run.id);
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
    if (!res.ok) {
      const data = (await res.json().catch(() => ({}))) as { error?: string };
      setError(data.error ?? 'Retry failed');
      return;
    }
    await loadRunDetail(activeRun.id);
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
    <div className="grid gap-6 lg:grid-cols-[320px_1fr]">
      {/* Left Rail: Submission Form + History */}
      <aside className="space-y-6">
        <form
          onSubmit={handleSubmit}
          className="space-y-3.5 rounded-xl border border-[#232a37] bg-[#11151d] p-4"
        >
          <div className="flex items-center gap-2">
            <Scale className="h-4 w-4 text-sky-400" />
            <h1 className="text-sm font-semibold text-white">Convene 11-School Council</h1>
          </div>

          <div>
            <label className="mb-1 block text-xs text-[#9aa4b6]">Thesis</label>
            <textarea
              required
              rows={3}
              value={thesis}
              onChange={(e) => setThesis(e.target.value)}
              placeholder="Core investment thesis & macro/fundamental rationale..."
              className="w-full rounded-lg border border-[#232a37] bg-[#090b0f] px-3 py-2 text-xs text-white focus:border-sky-500 focus:outline-none"
            />
          </div>

          <div>
            <label className="mb-1 block text-xs text-[#9aa4b6]">Idea / Expression</label>
            <textarea
              required
              rows={2}
              value={idea}
              onChange={(e) => setIdea(e.target.value)}
              placeholder="Specific trade, asset, or positioning expression..."
              className="w-full rounded-lg border border-[#232a37] bg-[#090b0f] px-3 py-2 text-xs text-white focus:border-sky-500 focus:outline-none"
            />
          </div>

          <div>
            <label className="mb-1 block text-xs text-[#9aa4b6]">Key Question for Council</label>
            <textarea
              required
              rows={2}
              value={question}
              onChange={(e) => setQuestion(e.target.value)}
              placeholder="What specific risk, timing, or sizing question must the 11 schools stress-test?"
              className="w-full rounded-lg border border-[#232a37] bg-[#090b0f] px-3 py-2 text-xs text-white focus:border-sky-500 focus:outline-none"
            />
          </div>

          {attachedEvidence.length > 0 && (
            <div className="rounded-lg border border-sky-500/25 bg-sky-500/5 p-2.5 text-[11px] text-sky-200">
              <div className="flex items-center justify-between font-medium">
                <span>{attachedEvidence.length} Monitor evidence item(s) attached</span>
                <button
                  type="button"
                  onClick={() => setAttachedEvidence([])}
                  className="text-[#9aa4b6] hover:text-white"
                >
                  Clear
                </button>
              </div>
            </div>
          )}

          {error && (
            <p className="rounded border border-rose-500/30 bg-rose-500/10 p-2 text-[11px] text-rose-200">
              {error}
            </p>
          )}

          <button
            type="submit"
            disabled={submitting}
            className="w-full rounded-lg bg-sky-500 px-3 py-2 text-xs font-semibold text-slate-950 transition hover:bg-sky-400 disabled:opacity-50"
          >
            {submitting ? 'Convening 11 Schools...' : 'Run 11-School Council'}
          </button>
        </form>

        {/* Saved Session History */}
        <div className="rounded-xl border border-[#232a37] bg-[#11151d] p-4">
          <h2 className="mb-3 text-xs font-semibold uppercase tracking-wide text-[#9aa4b6]">
            Session History
          </h2>
          {history.length === 0 ? (
            <p className="text-xs text-[#7c879b]">No saved Council sessions yet.</p>
          ) : (
            <div className="space-y-2">
              {history.map((run) => (
                <button
                  key={run.id}
                  type="button"
                  onClick={() => void loadRunDetail(run.id)}
                  className={`w-full rounded-lg border p-2.5 text-left transition ${
                    activeRun?.id === run.id
                      ? 'border-sky-500/50 bg-[#171c26]'
                      : 'border-[#232a37] bg-[#0c0f15] hover:border-[#323d52]'
                  }`}
                >
                  <div className="line-clamp-2 text-xs font-medium text-white">{run.idea}</div>
                  <div className="mt-1 flex items-center justify-between text-[10px] text-[#7c879b]">
                    <span className="uppercase">{run.status.replace('_', ' ')}</span>
                    <span>{new Date(run.created_at).toLocaleDateString()}</span>
                  </div>
                </button>
              ))}
            </div>
          )}
        </div>
      </aside>

      {/* Main Panel: Chair Synthesis, Open Debate, and 11 Schools */}
      <section className="space-y-6">
        {!activeRun ? (
          <div className="rounded-xl border border-dashed border-[#232a37] bg-[#11151d] p-12 text-center">
            <Scale className="mx-auto mb-3 h-7 w-7 text-sky-400/70" />
            <h2 className="text-sm font-semibold text-white">11-School Investment Council</h2>
            <p className="mx-auto mt-1 max-w-md text-xs text-[#9aa4b6]">
              Submit a Thesis, Idea, and Question on the left. All 11 schools (Buffett, Dalio,
              Hasbrouck, Howell, Kahneman, Krugman, Minsky, Shiller, Simons, Soros, Taleb) will
              evaluate independently, debate fault lines, and deliver a Chair Synthesis.
            </p>
          </div>
        ) : (
          <>
            {/* Chair Synthesis (Round 3) */}
            {synthesis && (
              <div className="rounded-xl border border-sky-500/30 bg-gradient-to-br from-sky-500/10 via-[#11151d] to-[#0c0f15] p-5">
                <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <Sparkles className="h-4 w-4 text-sky-400" />
                    <h2 className="text-base font-semibold text-white">
                      Chair Synthesis &amp; Improvements
                    </h2>
                  </div>
                  <span className="rounded-full bg-sky-500/20 px-3 py-1 text-xs font-semibold uppercase text-sky-200">
                    Verdict: {synthesis.overall_verdict.replace(/_/g, ' ')}
                  </span>
                </div>

                <p className="text-sm leading-relaxed text-[#e2e8f0]">
                  {synthesis.executive_summary}
                </p>

                <div className="mt-4 grid grid-cols-4 gap-2 text-center text-xs">
                  <div className="rounded-lg border border-[#232a37] bg-[#0c0f15] p-2.5">
                    <div className="text-[10px] text-[#7c879b]">Bullish</div>
                    <div className="tabular-nums text-base font-semibold text-emerald-400">
                      {synthesis.conviction_tally.bullish}
                    </div>
                  </div>
                  <div className="rounded-lg border border-[#232a37] bg-[#0c0f15] p-2.5">
                    <div className="text-[10px] text-[#7c879b]">Neutral</div>
                    <div className="tabular-nums text-base font-semibold text-slate-300">
                      {synthesis.conviction_tally.neutral}
                    </div>
                  </div>
                  <div className="rounded-lg border border-[#232a37] bg-[#0c0f15] p-2.5">
                    <div className="text-[10px] text-[#7c879b]">Bearish</div>
                    <div className="tabular-nums text-base font-semibold text-rose-400">
                      {synthesis.conviction_tally.bearish}
                    </div>
                  </div>
                  <div className="rounded-lg border border-[#232a37] bg-[#0c0f15] p-2.5">
                    <div className="text-[10px] text-[#7c879b]">Avg Conviction</div>
                    <div className="tabular-nums text-base font-semibold text-sky-300">
                      {synthesis.conviction_tally.average_conviction.toFixed(1)}/5
                    </div>
                  </div>
                </div>

                <div className="mt-4 grid gap-3 md:grid-cols-2">
                  <div className="rounded-lg border border-emerald-500/20 bg-emerald-500/5 p-3">
                    <div className="mb-1 text-xs font-semibold text-emerald-300">Steelman Bull</div>
                    <p className="text-xs leading-relaxed text-[#cbd5e1]">
                      {synthesis.steelman_bull}
                    </p>
                  </div>
                  <div className="rounded-lg border border-rose-500/20 bg-rose-500/5 p-3">
                    <div className="mb-1 text-xs font-semibold text-rose-300">Steelman Bear</div>
                    <p className="text-xs leading-relaxed text-[#cbd5e1]">
                      {synthesis.steelman_bear}
                    </p>
                  </div>
                </div>

                <div className="mt-4 grid gap-4 md:grid-cols-2">
                  <div>
                    <h3 className="mb-1.5 text-xs font-semibold text-white">
                      Concrete Thesis Improvements
                    </h3>
                    <ul className="list-disc space-y-1 pl-4 text-xs text-[#cbd5e1]">
                      {synthesis.concrete_thesis_improvements.map((item, i) => (
                        <li key={i}>{item}</li>
                      ))}
                    </ul>
                  </div>
                  <div>
                    <h3 className="mb-1.5 text-xs font-semibold text-white">
                      Falsification Triggers &amp; Next Checks
                    </h3>
                    <ul className="list-disc space-y-1 pl-4 text-xs text-[#cbd5e1]">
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
              <div className="rounded-xl border border-[#232a37] bg-[#11151d] p-5">
                <h2 className="mb-3 text-sm font-semibold text-white">
                  Round 2 — Open Debate &amp; Fault Lines
                </h2>
                <div className="space-y-3">
                  {debate.sharpest_fault_lines.map((fl, i) => (
                    <div key={i} className="rounded-lg border border-[#232a37] bg-[#0c0f15] p-3.5">
                      <div className="mb-1 flex flex-wrap items-center justify-between gap-2">
                        <span className="text-xs font-semibold text-white">{fl.topic}</span>
                        <span className="text-[10px] uppercase text-[#9aa4b6]">
                          {fl.proponents.join(', ')} vs. {fl.challengers.join(', ')}
                        </span>
                      </div>
                      <p className="text-xs leading-relaxed text-[#cbd5e1]">{fl.exchange}</p>
                    </div>
                  ))}
                </div>
              </div>
            )}

            {/* Round 1: All 11 Schools */}
            <div className="rounded-xl border border-[#232a37] bg-[#11151d] p-5">
              <div className="mb-4 flex items-center justify-between">
                <div>
                  <h2 className="text-sm font-semibold text-white">
                    Round 1 — 11 Schools of Thought
                  </h2>
                  <p className="text-[11px] text-[#7c879b]">
                    Model: {activeRun.model_id} · Status: {activeRun.status.replace('_', ' ')}
                  </p>
                </div>
                {activeRun.status === 'partial_failure' && (
                  <button
                    type="button"
                    onClick={() => void handleRetry()}
                    className="inline-flex items-center gap-1.5 rounded-lg border border-amber-500/40 bg-amber-500/10 px-3 py-1.5 text-xs font-medium text-amber-200 hover:bg-amber-500/20"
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
                      className="rounded-lg border border-[#232a37] bg-[#0c0f15] p-4"
                    >
                      <div className="flex items-start justify-between gap-2">
                        <div>
                          <div className="text-xs font-semibold text-white">{school.name}</div>
                          <div className="text-[11px] text-[#7c879b]">{school.tradition}</div>
                        </div>

                        {step?.status === 'completed' && memo ? (
                          <span
                            className={`rounded-full border px-2 py-0.5 text-[10px] font-semibold uppercase ${
                              STANCE_COLORS[memo.stance] ?? ''
                            }`}
                          >
                            {memo.stance.replace('_', ' ')} · {memo.conviction_1_to_5}/5
                          </span>
                        ) : step?.status === 'running' ? (
                          <Loader2 className="h-4 w-4 animate-spin text-sky-400" />
                        ) : step?.status === 'failed' ? (
                          <button
                            type="button"
                            onClick={() => void handleRetry([school.id])}
                            className="inline-flex items-center gap-1 rounded bg-rose-500/15 px-2 py-0.5 text-[10px] font-medium text-rose-300 hover:bg-rose-500/25"
                          >
                            <XCircle className="h-3 w-3" />
                            Retry
                          </button>
                        ) : (
                          <Clock className="h-4 w-4 text-[#5e697d]" />
                        )}
                      </div>

                      {step?.status === 'failed' && step.error && (
                        <p className="mt-2 text-[11px] text-rose-300">{step.error}</p>
                      )}

                      {memo && (
                        <div className="mt-3 space-y-2 text-xs">
                          <div className="flex items-start gap-1.5 font-medium text-white">
                            <CheckCircle2 className="mt-0.5 h-3.5 w-3.5 shrink-0 text-sky-400" />
                            <span>{memo.headline_verdict}</span>
                          </div>
                          <p className="leading-relaxed text-[#9aa4b6]">
                            {memo.core_thesis_assessment}
                          </p>
                          <div className="rounded bg-[#11151d] p-2 text-[11px] text-[#cbd5e1]">
                            <span className="font-semibold text-sky-300">Improvement:</span>{' '}
                            {memo.suggested_improvement}
                          </div>
                          <div className="text-[11px] text-[#7c879b]">
                            <span className="font-semibold text-[#9aa4b6]">Falsification:</span>{' '}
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
