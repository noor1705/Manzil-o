'use client';
export const dynamic = 'force-dynamic';

import { useState, useEffect, useRef, useCallback } from 'react';
import {
  Bot, RefreshCw, Play, ChevronDown, ChevronUp,
  CheckCircle2, AlertTriangle, XCircle, Loader2,
  Search, Zap, MessageSquare, Radio, TrendingUp, Shield, ArrowUpDown,
} from 'lucide-react';
import Link from 'next/link';
import { api, type AgentLogEntry } from '@/lib/api';
import TopBar from '@/components/ui/TopBar';
import { useRequireAuth } from '@/lib/useRequireAuth';
import Toast from '@/components/ui/Toast';

// ── Agent metadata registry ──────────────────────────────────────────────────

const AGENT_META: Record<string, {
  label: string;
  icon: React.ReactNode;
  layer: string;
  description: string;
  color: string;
}> = {
  'Intent Agent': {
    label: 'Intent Agent',
    icon: <Search size={16} />,
    layer: 'Layer 1 — NLU',
    description: 'Parses customer natural-language messages into structured search filters. Runs guardrail injection checks before every LLM call.',
    color: 'bg-info-container text-on-info-container',
  },
  'Sourcing Agent': {
    label: 'Sourcing Agent',
    icon: <Zap size={16} />,
    layer: 'Layer 2 — Data',
    description: 'Searches Zameen.com and Property.com.pk via Olostep. Scrapes, parses, and pre-filters listings in code — no LLM needed.',
    color: 'bg-light-secondary-container text-light-on-secondary-container',
  },
  'Outreach Agent': {
    label: 'Outreach Agent',
    icon: <MessageSquare size={16} />,
    layer: 'Layer 3 — Action',
    description: 'Writes the outreach message on the customer\'s behalf and creates the inquiry record. Template-first; LLM only for special requirements.',
    color: 'bg-warning-container text-on-warning-container',
  },
  'Listener Agent': {
    label: 'Listener Agent',
    icon: <Radio size={16} />,
    layer: 'Layer 4 — Poll',
    description: 'Polls every 10s for pending inquiries past the reply delay. Calls the AI Lister Reply Agent (Gemini) to generate a contextual reply and triggers the Relay Agent.',
    color: 'bg-light-surface-container-high text-light-on-surface',
  },
  'Relay Agent': {
    label: 'Relay Agent',
    icon: <ArrowUpDown size={16} />,
    layer: 'Layer 5 — Delivery',
    description: 'Formats and delivers messages to WhatsApp via Whapi.Cloud. In demo mode, prints the formatted message to the server console.',
    color: 'bg-success-container text-on-success-container',
  },
  'Market Intel Agent': {
    label: 'Market Intel Agent',
    icon: <TrendingUp size={16} />,
    layer: 'Layer 6 — Intel',
    description: 'Scrapes competitor listings via Olostep, computes price statistics in code, and caches results. Powers the Market Fit panel.',
    color: 'bg-light-tertiary-container text-light-on-tertiary-container',
  },
  'Admin Digest Agent': {
    label: 'Digest Agent',
    icon: <Bot size={16} />,
    layer: 'Layer 7 — Aggregation',
    description: 'Aggregates listing and inquiry data into dashboard-ready JSON. Pure code — no LLM calls.',
    color: 'bg-light-surface-container text-light-on-surface-variant',
  },
};

const STATUS_CFG = {
  success:  { icon: <CheckCircle2 size={14} />, cls: 'bg-success-container text-on-success-container',   label: 'Success'  },
  fallback: { icon: <AlertTriangle size={14} />, cls: 'bg-warning-container text-on-warning-container',   label: 'Fallback' },
  error:    { icon: <XCircle size={14} />,        cls: 'bg-light-error-container text-light-on-error-container', label: 'Error'   },
  pending:  { icon: <Loader2 size={14} className="animate-spin" />, cls: 'bg-info-container text-on-info-container', label: 'Running' },
};

// ── Trigger button configs ───────────────────────────────────────────────────

const TRIGGERS = [
  {
    id: 'market_intel',
    label: 'Run Market Intel Agent',
    description: 'Refresh competitor pricing for DHA Phase 6',
    icon: <TrendingUp size={15} />,
    agent: 'market_intel',
    payload: { area: 'DHA Phase 6' },
  },
  {
    id: 'listener_check',
    label: 'Run Listener Agent',
    description: 'Poll for pending inquiries and schedule replies',
    icon: <Radio size={15} />,
    agent: 'listener_check',
    payload: {},
  },
];

// ── Page ─────────────────────────────────────────────────────────────────────

export default function AgentsPage() {
 const { loading: authLoading } = useRequireAuth(['dealer']);
  const [logs, setLogs] = useState<AgentLogEntry[]>([]);
  const [loading, setLoading] = useState(true);
  const [expanded, setExpanded] = useState<Set<string>>(new Set());
  const [triggering, setTriggering] = useState<string | null>(null);
  const [toast, setToast] = useState<{ message: string; type: 'success' | 'error' } | null>(null);
  const [autoRefresh, setAutoRefresh] = useState(true);
  const intervalRef = useRef<ReturnType<typeof setInterval> | null>(null);

  const fetchLogs = useCallback(async () => {
    try {
      const data = await api.admin.agentLogs();
      setLogs(data);
    } catch {
      // non-fatal
    } finally {
      setLoading(false);
    }
  }, []);

 useEffect(() => {
  const timer = setTimeout(() => {
    void fetchLogs();
  }, 0);

  return () => clearTimeout(timer);
}, [fetchLogs]);

  useEffect(() => {
    if (autoRefresh) {
      intervalRef.current = setInterval(fetchLogs, 3000);
    } else {
      if (intervalRef.current) clearInterval(intervalRef.current);
    }
    return () => { if (intervalRef.current) clearInterval(intervalRef.current); };
  }, [autoRefresh, fetchLogs]);

  function toggleExpand(id: string) {
  setExpanded(prev => {
    const next = new Set(prev);

    if (next.has(id)) {
      next.delete(id);
    } else {
      next.add(id);
    }

    return next;
  });
}

  async function triggerAgent(t: typeof TRIGGERS[0]) {
    setTriggering(t.id);
    try {
      const res = await api.admin.triggerAgent(t.agent, t.payload);
      setToast({ message: res.result || 'Agent triggered.', type: 'success' });
      await fetchLogs();
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : 'Trigger failed.';
      setToast({ message: msg, type: 'error' });
    } finally {
      setTriggering(null);
    }
  }

  if (authLoading) return null;

  // Count by status
  const counts = logs.reduce((acc, l) => {
    acc[l.status] = (acc[l.status] || 0) + 1;
    return acc;
  }, {} as Record<string, number>);

  return (
    <div className="min-h-screen flex flex-col luminous-bg">
      <TopBar variant="dealer" />

      <main className="mx-auto flex w-full max-w-6xl flex-1 flex-col gap-gutter-xl px-gutter-lg py-gutter-xl">

        {/* Header */}
        <section className="flex flex-wrap items-start justify-between gap-gutter-md">
          <div className="flex flex-col gap-gutter-xs">
            <div className="flex items-center gap-gutter-sm">
              <Bot size={24} className="text-light-primary" />
              <h1 className="font-headline text-display-lg-mobile md:text-headline-lg text-light-on-surface">
                Agent Activity
              </h1>
            </div>
            <p className="font-body text-body-md text-light-on-surface-variant">
              Every agent call logged in real time — inputs, outputs, latency, and fallbacks.
            </p>
          </div>
          <div className="flex items-center gap-gutter-sm">
            <button type="button"
              onClick={() => setAutoRefresh(v => !v)}
              className={`inline-flex items-center gap-gutter-xs rounded-full border px-gutter-md py-gutter-sm font-label text-label-md transition-colors ${
                autoRefresh
                  ? 'border-success/40 bg-success-container text-on-success-container'
                  : 'border-light-outline-variant bg-light-surface-container-lowest text-light-on-surface-variant'
              }`}>
              <Radio size={14} className={autoRefresh ? 'animate-pulse' : ''} />
              {autoRefresh ? 'Live' : 'Paused'}
            </button>
            <button type="button" onClick={fetchLogs}
              className="inline-flex items-center gap-gutter-xs rounded-full border border-light-outline-variant bg-light-surface-container-lowest px-gutter-md py-gutter-sm font-label text-label-md text-light-on-surface transition-colors hover:bg-light-surface-container-low">
              <RefreshCw size={14} />
              Refresh
            </button>
          </div>
        </section>

        {/* Architecture summary + status bar */}
        <section className="grid grid-cols-1 gap-gutter-md lg:grid-cols-12">

          {/* Left — 8 cols: Agent registry */}
          <div className="lg:col-span-8 flex flex-col gap-gutter-md">

            {/* Status summary pills */}
            <div className="flex flex-wrap gap-gutter-sm">
              <span className="font-label text-label-md text-light-on-surface-variant self-center">
                {logs.length} calls logged
              </span>
              {Object.entries(counts).map(([status, n]) => {
                const cfg = STATUS_CFG[status as keyof typeof STATUS_CFG] || STATUS_CFG.pending;
                return (
                  <span key={status} className={`inline-flex items-center gap-gutter-xs rounded-full px-gutter-sm py-gutter-xs font-label text-label-md ${cfg.cls}`}>
                    {cfg.icon}{n} {cfg.label}
                  </span>
                );
              })}
            </div>

            {/* Log entries */}
            {loading ? (
              <div className="glass-panel rounded-lg border border-light-outline-variant p-gutter-xl text-center">
                <p className="font-body text-body-md text-light-on-surface-variant">Loading agent logs…</p>
              </div>
            ) : logs.length === 0 ? (
              <div className="glass-panel rounded-lg border border-light-outline-variant p-gutter-xl flex flex-col items-center gap-gutter-md text-center">
                <Bot size={32} className="text-light-on-surface-variant" />
                <p className="font-body text-body-md text-light-on-surface-variant">
                  No agent activity yet. Use the customer search to trigger the pipeline — entries appear here in real time.
                </p>
                <Link href="/chat"
                  className="inline-flex items-center gap-gutter-xs rounded-full bg-light-primary px-gutter-lg py-gutter-sm font-label text-label-lg text-light-on-primary transition-colors hover:bg-light-primary-container">
                  Open customer search
                </Link>
              </div>
            ) : (
              <div className="flex flex-col gap-gutter-sm">
                {logs.map(entry => {
                  const meta = AGENT_META[entry.agent] || {
                    label: entry.agent, icon: <Bot size={16} />, layer: '', description: '', color: 'bg-light-surface-container text-light-on-surface',
                  };
                  const statusCfg = STATUS_CFG[entry.status] || STATUS_CFG.pending;
                  const isOpen = expanded.has(entry.id);
                  const ms = entry.latency_ms;
                  const latencyStr = ms >= 1000 ? `${(ms / 1000).toFixed(1)}s` : `${ms}ms`;

                  return (
                    <div key={entry.id}
                      className="glass-subcard rounded-lg border border-light-outline-variant overflow-hidden">
                      {/* Row */}
                      <div className="flex items-start gap-gutter-md p-gutter-md">
                        {/* Agent badge */}
                        <span className={`mt-0.5 flex shrink-0 items-center gap-gutter-xs rounded-full px-gutter-sm py-gutter-xs font-label text-label-md ${meta.color}`}>
                          {meta.icon}
                          <span className="hidden sm:inline">{meta.label}</span>
                        </span>

                        {/* Content */}
                        <div className="flex-1 min-w-0 flex flex-col gap-gutter-xs">
                          <div className="flex flex-wrap items-center justify-between gap-gutter-sm">
                            <p className="font-label text-label-md text-light-on-surface truncate">
                              {entry.input_summary}
                            </p>
                            <div className="flex items-center gap-gutter-sm shrink-0">
                              <span className={`inline-flex items-center gap-gutter-xs rounded-full px-gutter-sm py-gutter-xs font-label text-label-md ${statusCfg.cls}`}>
                                {statusCfg.icon}{statusCfg.label}
                              </span>
                              <span className="font-mono text-label-sm text-light-on-surface-variant tabular-nums">
                                {latencyStr}
                              </span>
                            </div>
                          </div>
                          <p className="font-body text-body-md text-light-on-surface-variant">
                            {entry.output_summary}
                          </p>
                          <div className="flex items-center justify-between gap-gutter-sm">
                            <span className="font-mono text-label-sm tabular-nums text-light-on-surface-variant">
                              {new Date(entry.timestamp).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', second: '2-digit' })}
                              {' · '}{meta.layer}
                            </span>
                            {entry.detail && (
                              <button type="button" onClick={() => toggleExpand(entry.id)}
                                className="inline-flex items-center gap-gutter-xs font-label text-label-md text-light-primary hover:underline">
                                {isOpen ? <><ChevronUp size={13} />Hide output</> : <><ChevronDown size={13} />View output</>}
                              </button>
                            )}
                          </div>
                        </div>
                      </div>

                      {/* Expanded detail */}
                      {isOpen && entry.detail && (
                        <div className="border-t border-light-outline-variant bg-light-surface-container/60 px-gutter-md py-gutter-sm">
                          <pre className="whitespace-pre-wrap font-mono text-label-md text-light-on-surface overflow-x-auto max-h-48">
                            {entry.detail}
                          </pre>
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
            )}
          </div>

          {/* Right — 4 cols: Architecture + Trigger buttons */}
          <div className="lg:col-span-4 flex flex-col gap-gutter-md">

            {/* Manual trigger panel */}
            <section className="glass-panel rounded-lg border border-light-outline-variant p-gutter-lg shadow-sm flex flex-col gap-gutter-md">
              <div className="flex items-center gap-gutter-sm">
                <Play size={16} className="text-light-primary" />
                <h2 className="font-headline text-headline-md text-light-on-surface">Trigger Agents</h2>
              </div>
              <p className="font-body text-body-md text-light-on-surface-variant">
                Run any agent manually from this console.
              </p>
              <div className="flex flex-col gap-gutter-sm">
                {TRIGGERS.map(t => (
                  <button key={t.id} type="button" onClick={() => triggerAgent(t)}
                    disabled={triggering === t.id}
                    className="glass-subcard flex items-start gap-gutter-sm rounded-lg border border-light-outline-variant p-gutter-sm text-left transition-all hover:border-light-primary hover:bg-light-surface-container-low disabled:opacity-50">
                    <span className="mt-0.5 shrink-0 flex items-center justify-center h-7 w-7 rounded-full bg-light-primary-container text-light-on-primary-container">
                      {triggering === t.id ? <Loader2 size={14} className="animate-spin" /> : t.icon}
                    </span>
                    <div className="flex flex-col gap-gutter-xs">
                      <p className="font-label text-label-lg text-light-on-surface">{t.label}</p>
                      <p className="font-body text-body-md text-light-on-surface-variant">{t.description}</p>
                    </div>
                  </button>
                ))}
              </div>
            </section>

            {/* Architecture layers */}
            <section className="glass-panel rounded-lg border border-light-outline-variant p-gutter-lg shadow-sm flex flex-col gap-gutter-md">
              <div className="flex items-center gap-gutter-sm">
                <Shield size={16} className="text-light-primary" />
                <h2 className="font-headline text-headline-md text-light-on-surface">Architecture</h2>
              </div>
              <div className="flex flex-col gap-gutter-sm">
                {Object.values(AGENT_META).map(a => (
                  <div key={a.label} className="flex items-start gap-gutter-sm">
                    <span className={`mt-0.5 flex shrink-0 items-center gap-gutter-xs rounded-full px-gutter-sm py-gutter-xs font-label text-label-sm ${a.color}`}>
                      {a.icon}
                    </span>
                    <div>
                      <p className="font-label text-label-md text-light-on-surface">{a.label}
                        <span className="ml-gutter-xs font-body text-label-sm text-light-on-surface-variant">— {a.layer}</span>
                      </p>
                      <p className="font-body text-body-md text-light-on-surface-variant text-pretty">{a.description}</p>
                    </div>
                  </div>
                ))}
              </div>
            </section>

          </div>
        </section>
      </main>

      {toast && <Toast message={toast.message} type={toast.type} onClose={() => setToast(null)} />}
    </div>
  );
}
