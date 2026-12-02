'use client';

import { useCallback, useEffect, useState, type FormEvent } from 'react';
import { useRouter } from 'next/navigation';
import {
  Play,
  Pause,
  Trash2,
  Pencil,
  Plus,
  ExternalLink,
  ArrowUpRight,
  Clock,
} from 'lucide-react';
import { useAuth } from '@/components/AuthProvider';
import { MONITOR_CADENCES, type MonitorCadence } from '@/lib/monitor/cadence';

interface MonitorCitation {
  title: string;
  url: string;
  domain: string;
  publishedDate: string | null;
}

interface MonitorFinding {
  headline: string;
  detail: string;
  implication: string;
  citations: MonitorCitation[];
}

interface MonitorRun {
  id: string;
  status: string;
  delta_summary: string | null;
  findings_json: MonitorFinding[];
  citations_json: MonitorCitation[];
  ran_at: string;
}

interface MonitorItem {
  id: string;
  title: string;
  topic: string;
  plan_json: {
    entities?: string[];
    questions?: string[];
    watchSignals?: string[];
  };
  cadence: MonitorCadence;
  status: 'active' | 'paused';
  last_run_at: string | null;
  next_run_at: string;
  recent_runs: MonitorRun[];
}

export function MonitorWorkspace() {
  const { authFetch } = useAuth();
  const router = useRouter();
  const [monitors, setMonitors] = useState<MonitorItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  // Create / Edit form state
  const [editingId, setEditingId] = useState<string | null>(null);
  const [showForm, setShowForm] = useState(false);
  const [title, setTitle] = useState('');
  const [topic, setTopic] = useState('');
  const [entitiesText, setEntitiesText] = useState('');
  const [questionsText, setQuestionsText] = useState('');
  const [signalsText, setSignalsText] = useState('');
  const [cadence, setCadence] = useState<MonitorCadence>('daily');
  const [saving, setSaving] = useState(false);
  const [runningId, setRunningId] = useState<string | null>(null);

  const loadMonitors = useCallback(async () => {
    setLoading(true);
    try {
      const res = await authFetch('/api/monitors');
      const data = (await res.json()) as { monitors?: MonitorItem[]; error?: string };
      if (!res.ok) throw new Error(data.error ?? 'Failed to load monitors');
      setMonitors(data.monitors ?? []);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load monitors');
    } finally {
      setLoading(false);
    }
  }, [authFetch]);

  useEffect(() => {
    void loadMonitors();
  }, [loadMonitors]);

  function openCreate() {
    setEditingId(null);
    setTitle('');
    setTopic('');
    setEntitiesText('');
    setQuestionsText('');
    setSignalsText('');
    setCadence('daily');
    setShowForm(true);
  }

  function openEdit(m: MonitorItem) {
    setEditingId(m.id);
    setTitle(m.title);
    setTopic(m.topic);
    setEntitiesText((m.plan_json?.entities ?? []).join(', '));
    setQuestionsText((m.plan_json?.questions ?? []).join('\n'));
    setSignalsText((m.plan_json?.watchSignals ?? []).join('\n'));
    setCadence(m.cadence);
    setShowForm(true);
  }

  async function handleSave(e: FormEvent) {
    e.preventDefault();
    setSaving(true);
    setError(null);
    const payload = {
      title,
      topic,
      cadence,
      plan: {
        entities: entitiesText
          .split(',')
          .map((s) => s.trim())
          .filter(Boolean),
        questions: questionsText
          .split('\n')
          .map((s) => s.trim())
          .filter(Boolean),
        watchSignals: signalsText
          .split('\n')
          .map((s) => s.trim())
          .filter(Boolean),
      },
    };

    try {
      const url = editingId ? `/api/monitors/${editingId}` : '/api/monitors';
      const method = editingId ? 'PATCH' : 'POST';
      const res = await authFetch(url, { method, body: JSON.stringify(payload) });
      const data = (await res.json()) as { error?: string };
      if (!res.ok) throw new Error(data.error ?? 'Failed to save monitor');
      setShowForm(false);
      await loadMonitors();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to save monitor');
    } finally {
      setSaving(false);
    }
  }

  async function toggleStatus(m: MonitorItem) {
    const nextStatus = m.status === 'active' ? 'paused' : 'active';
    const res = await authFetch(`/api/monitors/${m.id}`, {
      method: 'PATCH',
      body: JSON.stringify({ status: nextStatus }),
    });
    if (res.ok) await loadMonitors();
  }

  async function handleDelete(m: MonitorItem) {
    if (!window.confirm(`Delete monitor "${m.title}"? This removes its run history.`)) return;
    const res = await authFetch(`/api/monitors/${m.id}`, { method: 'DELETE' });
    if (res.ok) await loadMonitors();
  }

  async function handleRunNow(m: MonitorItem) {
    setRunningId(m.id);
    setError(null);
    try {
      const res = await authFetch(`/api/monitors/${m.id}/run`, { method: 'POST' });
      const data = (await res.json()) as { error?: string };
      if (!res.ok) throw new Error(data.error ?? 'Monitor run failed');
      await loadMonitors();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Monitor run failed');
    } finally {
      setRunningId(null);
    }
  }

  function sendToCouncil(m: MonitorItem, finding: MonitorFinding) {
    const handoff = {
      thesis: `${m.title}: ${m.topic}`,
      idea: finding.headline,
      question: finding.implication,
      attachedEvidence: [
        {
          title: finding.headline,
          detail: `${finding.detail} — Implication: ${finding.implication}`,
          url: finding.citations[0]?.url,
        },
        ...finding.citations.map((c) => ({
          title: c.title,
          detail: `Source: ${c.domain} (${c.publishedDate ?? 'recent'})`,
          url: c.url,
        })),
      ],
    };
    sessionStorage.setItem('cerebrium_council_handoff', JSON.stringify(handoff));
    router.push('/council');
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-xl font-semibold text-white">HILT Monitor</h1>
          <p className="text-xs text-[#9aa4b6]">
            Define what you want to watch, set your cadence, and escalate findings straight to Council.
          </p>
        </div>

        <button
          type="button"
          onClick={openCreate}
          className="inline-flex items-center gap-1.5 rounded-lg bg-sky-500 px-3.5 py-2 text-xs font-semibold text-slate-950 transition hover:bg-sky-400"
        >
          <Plus className="h-4 w-4" />
          New Monitor
        </button>
      </div>

      {error && (
        <div className="rounded-lg border border-rose-500/30 bg-rose-500/10 px-4 py-2.5 text-xs text-rose-200">
          {error}
        </div>
      )}

      {showForm && (
        <form
          onSubmit={handleSave}
          className="space-y-4 rounded-xl border border-sky-500/30 bg-[#11151d] p-5"
        >
          <h2 className="text-sm font-semibold text-white">
            {editingId ? 'Edit Monitor Plan' : 'Create New Monitor'}
          </h2>

          <div className="grid gap-4 md:grid-cols-2">
            <div>
              <label className="mb-1 block text-xs text-[#9aa4b6]">Monitor Title</label>
              <input
                required
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                placeholder="e.g. Hyperscaler AI Capex & Power Bottlenecks"
                className="w-full rounded-lg border border-[#232a37] bg-[#090b0f] px-3 py-2 text-sm text-white focus:border-sky-500 focus:outline-none"
              />
            </div>

            <div>
              <label className="mb-1 block text-xs text-[#9aa4b6]">Update Cadence</label>
              <select
                value={cadence}
                onChange={(e) => setCadence(e.target.value as MonitorCadence)}
                className="w-full rounded-lg border border-[#232a37] bg-[#090b0f] px-3 py-2 text-sm text-white focus:border-sky-500 focus:outline-none"
              >
                {MONITOR_CADENCES.map((c) => (
                  <option key={c} value={c}>
                    {c === '6h' ? 'Every 6 hours' : c.charAt(0).toUpperCase() + c.slice(1)}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div>
            <label className="mb-1 block text-xs text-[#9aa4b6]">Topic / Thesis to Track</label>
            <textarea
              required
              rows={2}
              value={topic}
              onChange={(e) => setTopic(e.target.value)}
              placeholder="Describe the core theme, market question, or thesis being monitored..."
              className="w-full rounded-lg border border-[#232a37] bg-[#090b0f] px-3 py-2 text-sm text-white focus:border-sky-500 focus:outline-none"
            />
          </div>

          <div className="grid gap-4 md:grid-cols-3">
            <div>
              <label className="mb-1 block text-xs text-[#9aa4b6]">
                Key Entities / Tickers (comma-separated)
              </label>
              <input
                value={entitiesText}
                onChange={(e) => setEntitiesText(e.target.value)}
                placeholder="NVDA, MSFT, TSM, Vertiv"
                className="w-full rounded-lg border border-[#232a37] bg-[#090b0f] px-3 py-2 text-xs text-white focus:border-sky-500 focus:outline-none"
              />
            </div>

            <div>
              <label className="mb-1 block text-xs text-[#9aa4b6]">
                Research Questions (one per line)
              </label>
              <textarea
                rows={3}
                value={questionsText}
                onChange={(e) => setQuestionsText(e.target.value)}
                placeholder="Are cloud providers revising 2027 capex guidance?"
                className="w-full rounded-lg border border-[#232a37] bg-[#090b0f] px-3 py-2 text-xs text-white focus:border-sky-500 focus:outline-none"
              />
            </div>

            <div>
              <label className="mb-1 block text-xs text-[#9aa4b6]">
                Watch Signals / Triggers (one per line)
              </label>
              <textarea
                rows={3}
                value={signalsText}
                onChange={(e) => setSignalsText(e.target.value)}
                placeholder="Order cancellations, grid interconnection delays"
                className="w-full rounded-lg border border-[#232a37] bg-[#090b0f] px-3 py-2 text-xs text-white focus:border-sky-500 focus:outline-none"
              />
            </div>
          </div>

          <div className="flex justify-end gap-2">
            <button
              type="button"
              onClick={() => setShowForm(false)}
              className="rounded-lg border border-[#232a37] px-3.5 py-1.5 text-xs font-medium text-[#9aa4b6] hover:text-white"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={saving}
              className="rounded-lg bg-sky-500 px-4 py-1.5 text-xs font-semibold text-slate-950 hover:bg-sky-400 disabled:opacity-50"
            >
              {saving ? 'Saving...' : editingId ? 'Save Changes' : 'Create Monitor'}
            </button>
          </div>
        </form>
      )}

      {loading ? (
        <div className="text-xs text-[#9aa4b6]">Loading monitors...</div>
      ) : monitors.length === 0 ? (
        <div className="rounded-xl border border-dashed border-[#232a37] bg-[#11151d] p-10 text-center text-xs text-[#7c879b]">
          No monitors yet. Click <strong>New Monitor</strong> to set up your first scheduled HILT
          research tracker.
        </div>
      ) : (
        <div className="space-y-4">
          {monitors.map((m) => {
            const latestRun = m.recent_runs?.[0];
            return (
              <div
                key={m.id}
                className="rounded-xl border border-[#232a37] bg-[#11151d] p-5"
              >
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div>
                    <div className="flex items-center gap-2">
                      <h3 className="text-base font-semibold text-white">{m.title}</h3>
                      <span
                        className={`rounded-full px-2 py-0.5 text-[10px] font-semibold uppercase ${
                          m.status === 'active'
                            ? 'bg-emerald-500/15 text-emerald-300'
                            : 'bg-slate-500/20 text-slate-300'
                        }`}
                      >
                        {m.status}
                      </span>
                      <span className="inline-flex items-center gap-1 rounded-full bg-[#171c26] px-2 py-0.5 text-[10px] text-[#9aa4b6]">
                        <Clock className="h-3 w-3" />
                        {m.cadence}
                      </span>
                    </div>
                    <p className="mt-1 text-xs text-[#9aa4b6]">{m.topic}</p>
                    <div className="mt-1.5 flex flex-wrap gap-3 text-[11px] text-[#7c879b]">
                      <span>
                        Last run: {m.last_run_at ? new Date(m.last_run_at).toLocaleString() : 'Never'}
                      </span>
                      <span>Next run: {new Date(m.next_run_at).toLocaleString()}</span>
                    </div>
                  </div>

                  <div className="flex items-center gap-1.5">
                    <button
                      type="button"
                      disabled={runningId === m.id}
                      onClick={() => handleRunNow(m)}
                      className="inline-flex items-center gap-1 rounded-lg border border-sky-500/40 bg-sky-500/10 px-2.5 py-1.5 text-xs font-medium text-sky-300 hover:bg-sky-500/20 disabled:opacity-50"
                    >
                      <Play className="h-3.5 w-3.5" />
                      {runningId === m.id ? 'Running...' : 'Run Now'}
                    </button>
                    <button
                      type="button"
                      onClick={() => toggleStatus(m)}
                      title={m.status === 'active' ? 'Pause monitor' : 'Resume monitor'}
                      className="rounded-lg border border-[#232a37] p-1.5 text-[#9aa4b6] hover:text-white"
                    >
                      {m.status === 'active' ? (
                        <Pause className="h-3.5 w-3.5" />
                      ) : (
                        <Play className="h-3.5 w-3.5" />
                      )}
                    </button>
                    <button
                      type="button"
                      onClick={() => openEdit(m)}
                      title="Edit monitor"
                      className="rounded-lg border border-[#232a37] p-1.5 text-[#9aa4b6] hover:text-white"
                    >
                      <Pencil className="h-3.5 w-3.5" />
                    </button>
                    <button
                      type="button"
                      onClick={() => handleDelete(m)}
                      title="Delete monitor"
                      className="rounded-lg border border-[#232a37] p-1.5 text-[#9aa4b6] hover:border-rose-500/40 hover:text-rose-300"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  </div>
                </div>

                {latestRun && (
                  <div className="mt-4 rounded-lg border border-[#1f2633] bg-[#0c0f15] p-4">
                    <div className="mb-2 flex items-center justify-between text-[11px] text-[#7c879b]">
                      <span className="font-semibold uppercase tracking-wide text-sky-300">
                        Latest Delta Update
                      </span>
                      <span>{new Date(latestRun.ran_at).toLocaleString()}</span>
                    </div>
                    <p className="text-xs leading-relaxed text-[#e2e8f0]">
                      {latestRun.delta_summary}
                    </p>

                    {latestRun.findings_json?.length > 0 && (
                      <div className="mt-3 space-y-2.5">
                        {latestRun.findings_json.map((f, idx) => (
                          <div
                            key={idx}
                            className="rounded-md border border-[#232a37] bg-[#11151d] p-3"
                          >
                            <div className="flex flex-wrap items-start justify-between gap-2">
                              <h4 className="text-xs font-semibold text-white">{f.headline}</h4>
                              <button
                                type="button"
                                onClick={() => sendToCouncil(m, f)}
                                className="inline-flex items-center gap-1 rounded-md border border-sky-500/30 bg-sky-500/10 px-2 py-0.5 text-[11px] font-medium text-sky-300 hover:bg-sky-500/20"
                              >
                                Send to Council
                                <ArrowUpRight className="h-3 w-3" />
                              </button>
                            </div>
                            <p className="mt-1 text-xs text-[#9aa4b6]">{f.detail}</p>
                            <p className="mt-1 text-[11px] text-[#cbd5e1]">
                              <span className="font-semibold text-[#9aa4b6]">Implication:</span>{' '}
                              {f.implication}
                            </p>
                            {f.citations?.length > 0 && (
                              <div className="mt-2 flex flex-wrap gap-1.5">
                                {f.citations.map((c) => (
                                  <a
                                    key={c.url}
                                    href={c.url}
                                    target="_blank"
                                    rel="noopener noreferrer"
                                    className="inline-flex items-center gap-1 rounded border border-[#2a3344] px-2 py-0.5 text-[10px] text-[#9aa4b6] hover:text-white"
                                  >
                                    {c.domain}
                                    <ExternalLink className="h-2.5 w-2.5" />
                                  </a>
                                ))}
                              </div>
                            )}
                          </div>
                        ))}
                      </div>
                    )}
                  </div>
                )}
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
