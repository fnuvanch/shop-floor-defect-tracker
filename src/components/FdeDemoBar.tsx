"use client";

import React, { useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  Zap,
  Compass,
  RotateCcw,
  CheckCircle2,
  AlertOctagon,
  ArrowRight,
  ChevronDown,
  ChevronUp,
  X,
  MessageSquareText,
  Webhook,
  Loader2,
  Smartphone,
  BellRing,
  ClipboardCheck,
  Sliders,
} from "lucide-react";

interface SimulateResponse {
  scenario?: string;
  defect: {
    id: string;
    ticketNumber: string;
    severity: string;
    severityScore: number;
    workCenter?: { code: string; name: string };
    part?: { partNumber: string; name: string };
  };
  severityResult?: {
    score: number;
    severity: string;
  };
  smsAlert?: {
    messageSid: string;
    recipientName: string;
    recipientPhone: string;
    status: string;
  } | null;
  webhooks?: Array<{
    id: string;
    targetSystem: string;
    httpStatus: number;
    latencyMs: number;
  }>;
}

interface ResetResponse {
  ok: boolean;
  summary?: {
    workCenters: number;
    parts: number;
    defects: number;
    alerts: number;
    webhooks: number;
  };
}

const TOUR_STEPS = [
  {
    step: "01",
    title: "Zero-Login QR Intake",
    subtitle: "High-Visibility Daylight Kiosk",
    description:
      "Line operators scan a cell QR code under bright overhead lighting and log a structured defect with photo in under 15 seconds — no login friction.",
    href: "/inspect/workcenter-4",
    cta: "Open WC-04 Form",
    matchPrefix: "/inspect",
    icon: Smartphone,
    accent: "text-amber-400 border-amber-500/30 bg-amber-500/10",
  },
  {
    step: "02",
    title: "Automated Severity + Twilio/SAP",
    subtitle: "Deterministic Rules & Webhooks",
    description:
      "Defects scoring >= 70 trigger instant shift-lead Twilio SMS paging plus outbound SAP QM OData and Ops Slack webhook payloads.",
    href: "/alerts",
    cta: "Inspect SMS & ERP",
    matchPrefix: "/alerts",
    icon: BellRing,
    accent: "text-rose-400 border-rose-500/30 bg-rose-500/10",
  },
  {
    step: "03",
    title: "MRB Costing & Audit Trail",
    subtitle: "Scrap vs. Rework Financial Math",
    description:
      "Quality engineers review photos, disposition Scrap/Rework/Use-As-Is with live BOM + labor costing, and record immutable ISO 9001 audit timelines.",
    href: "/disposition",
    cta: "Open MRB Queue",
    matchPrefix: "/disposition",
    icon: ClipboardCheck,
    accent: "text-sky-400 border-sky-500/30 bg-sky-500/10",
  },
  {
    step: "04",
    title: "Live Ontology Tuning & P&L Rollup",
    subtitle: "Zero-Code Rules & Margin Impact",
    description:
      "Configure severity weights, labor rates, part costs, and plant revenue baselines live — then watch basis-point gross margin erosion update on the CoQ dashboard.",
    href: "/config",
    secondaryHref: "/",
    cta: "Tune Ontology",
    secondaryCta: "View P&L",
    matchPrefix: "/config",
    icon: Sliders,
    accent: "text-emerald-400 border-emerald-500/30 bg-emerald-500/10",
  },
] as const;

export function FdeDemoBar() {
  const pathname = usePathname();
  const [simulating, setSimulating] = useState(false);
  const [resetting, setResetting] = useState(false);
  const [tourOpen, setTourOpen] = useState(false);
  const [simResult, setSimResult] = useState<SimulateResponse | null>(null);
  const [resetNotice, setResetNotice] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  async function handleSimulateCriticalEscape() {
    setSimulating(true);
    setErrorMsg(null);
    setResetNotice(null);
    try {
      const res = await fetch("/api/demo/simulate", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ scenario: "CRITICAL_CNC_ESCAPE" }),
      });
      if (!res.ok) {
        const body = await res.json().catch(() => ({}));
        throw new Error(body.error || `Simulation failed (HTTP ${res.status})`);
      }
      const data = (await res.json()) as SimulateResponse;
      setSimResult(data);
      window.dispatchEvent(new CustomEvent("qa102:refresh"));
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : "Failed to simulate critical escape");
    } finally {
      setSimulating(false);
    }
  }

  async function handleResetDemo() {
    setResetting(true);
    setErrorMsg(null);
    setSimResult(null);
    try {
      const res = await fetch("/api/demo/reset", {
        method: "POST",
      });
      if (!res.ok) {
        const body = await res.json().catch(() => ({}));
        throw new Error(body.error || `Reset failed (HTTP ${res.status})`);
      }
      const data = (await res.json()) as ResetResponse;
      const defectsCount = data.summary?.defects;
      setResetNotice(
        defectsCount
          ? `30-day Plant 04 baseline restored (${defectsCount} NCRs, ${data.summary?.alerts ?? 0} alerts, ${data.summary?.webhooks ?? 0} webhooks).`
          : "30-day Plant 04 demo dataset restored."
      );
      window.dispatchEvent(new CustomEvent("qa102:refresh"));
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : "Failed to reset demo dataset");
    } finally {
      setResetting(false);
    }
  }

  const sapWebhook = simResult?.webhooks?.find((w) =>
    w.targetSystem.toUpperCase().includes("SAP")
  );
  const webhookCount = simResult?.webhooks?.length ?? 0;
  const resolvedScore =
    simResult?.severityResult?.score ?? simResult?.defect.severityScore;

  return (
    <div className="no-print border-b border-[var(--border-subtle)] bg-[var(--bg-surface)]/95 backdrop-blur-sm">
      {/* Primary Tactical Simulator Bar */}
      <div className="mx-auto flex max-w-[1440px] flex-wrap items-center justify-between gap-3 px-4 py-2 sm:px-6 lg:px-8">
        <div className="flex items-center gap-2.5 min-w-0">
          <span className="inline-flex items-center gap-1.5 rounded-md border border-cyan-500/30 bg-cyan-500/10 px-2 py-0.5 text-[10px] font-bold uppercase tracking-widest text-cyan-400">
            <Zap className="h-3 w-3" />
            FDE Live Simulator
          </span>
          <span className="hidden xl:inline text-xs text-[var(--text-muted)] truncate">
            Test real-time CNC escape detection, automated Twilio SMS + SAP QM dispatch, and P&amp;L recalculation.
          </span>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={handleSimulateCriticalEscape}
            disabled={simulating || resetting}
            className="inline-flex items-center gap-1.5 rounded-lg border border-rose-500/45 bg-rose-600 px-3 py-1.5 text-xs font-semibold text-white shadow-sm shadow-rose-950/50 transition-all hover:bg-rose-500 active:scale-[0.99] disabled:opacity-60 cursor-pointer"
          >
            {simulating ? (
              <Loader2 className="h-3.5 w-3.5 animate-spin" />
            ) : (
              <AlertOctagon className="h-3.5 w-3.5" />
            )}
            {simulating ? "Simulating WC-04..." : "Simulate Critical Escape (WC-04)"}
          </button>

          <button
            type="button"
            onClick={() => setTourOpen((v) => !v)}
            aria-expanded={tourOpen}
            className={`inline-flex items-center gap-1.5 rounded-lg border px-3 py-1.5 text-xs font-semibold transition-colors cursor-pointer ${
              tourOpen
                ? "border-cyan-500/50 bg-cyan-500/15 text-cyan-300"
                : "border-[var(--border-subtle)] bg-[var(--bg-recessed)] text-[var(--text-secondary)] hover:border-[var(--border-strong)] hover:text-[var(--text-primary)]"
            }`}
          >
            <Compass className="h-3.5 w-3.5 text-cyan-400" />
            4-Step FDE Tour
            {tourOpen ? (
              <ChevronUp className="h-3.5 w-3.5 opacity-75" />
            ) : (
              <ChevronDown className="h-3.5 w-3.5 opacity-75" />
            )}
          </button>

          <button
            type="button"
            onClick={handleResetDemo}
            disabled={resetting || simulating}
            className="inline-flex items-center gap-1.5 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-recessed)] px-3 py-1.5 text-xs font-semibold text-[var(--text-secondary)] transition-colors hover:border-[var(--border-strong)] hover:text-[var(--text-primary)] disabled:opacity-60 cursor-pointer"
          >
            <RotateCcw className={`h-3.5 w-3.5 ${resetting ? "animate-spin" : ""}`} />
            {resetting ? "Resetting..." : "Reset 30D Demo"}
          </button>
        </div>
      </div>

      {/* Inline Live Simulation Result Toast */}
      {simResult && (
        <div className="border-t border-rose-500/25 bg-rose-950/35">
          <div className="mx-auto flex max-w-[1440px] flex-wrap items-center justify-between gap-3 px-4 py-2.5 sm:px-6 lg:px-8">
            <div className="flex flex-wrap items-center gap-x-4 gap-y-1.5 text-xs">
              <span className="inline-flex items-center gap-1.5 font-bold text-rose-300">
                <span className="h-2 w-2 rounded-full bg-red-500 pulse-dot-crimson" />
                CRITICAL ESCAPE TRIGGERED
              </span>
              <span className="rounded border border-rose-500/30 bg-rose-500/15 px-2 py-0.5 font-mono-num font-bold text-rose-200">
                {simResult.defect.ticketNumber}
              </span>
              <span className="text-slate-200">
                Severity:{" "}
                <strong className="font-mono-num text-rose-300">
                  {resolvedScore}/100 ({simResult.defect.severity})
                </strong>
              </span>
              {simResult.smsAlert && (
                <span className="inline-flex items-center gap-1 text-slate-300">
                  <MessageSquareText className="h-3.5 w-3.5 text-amber-400" />
                  Twilio SID:{" "}
                  <code className="font-mono-num text-amber-300">
                    {simResult.smsAlert.messageSid.slice(0, 16)}…
                  </code>
                </span>
              )}
              <span className="inline-flex items-center gap-1 text-slate-300">
                <Webhook className="h-3.5 w-3.5 text-emerald-400" />
                SAP ERP:{" "}
                <strong className="font-mono-num text-emerald-300">
                  HTTP {sapWebhook?.httpStatus ?? 202}
                </strong>
                {webhookCount > 0 && (
                  <span className="text-slate-400">
                    ({webhookCount} webhook{webhookCount > 1 ? "s" : ""})
                  </span>
                )}
              </span>
            </div>

            <div className="flex items-center gap-2">
              <Link
                href={`/disposition?ticket=${encodeURIComponent(simResult.defect.ticketNumber)}`}
                className="inline-flex items-center gap-1 rounded-md bg-amber-400 px-2.5 py-1 text-xs font-bold text-slate-950 transition-colors hover:bg-amber-300"
              >
                Review &amp; Disposition
                <ArrowRight className="h-3.5 w-3.5" />
              </Link>
              <Link
                href="/alerts"
                className="inline-flex items-center gap-1 rounded-md border border-slate-600 bg-slate-900/80 px-2.5 py-1 text-xs font-semibold text-slate-200 transition-colors hover:border-slate-400 hover:text-white"
              >
                Inspect SMS/Webhook
              </Link>
              <button
                type="button"
                onClick={() => setSimResult(null)}
                aria-label="Dismiss simulation banner"
                className="rounded p-1 text-slate-400 hover:bg-slate-800 hover:text-white cursor-pointer"
              >
                <X className="h-3.5 w-3.5" />
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Reset Confirmation Toast */}
      {resetNotice && (
        <div className="border-t border-emerald-500/25 bg-emerald-950/30">
          <div className="mx-auto flex max-w-[1440px] items-center justify-between gap-3 px-4 py-2 sm:px-6 lg:px-8 text-xs">
            <span className="inline-flex items-center gap-2 font-medium text-emerald-300">
              <CheckCircle2 className="h-4 w-4 shrink-0" />
              {resetNotice}
            </span>
            <button
              type="button"
              onClick={() => setResetNotice(null)}
              aria-label="Dismiss reset notice"
              className="rounded p-1 text-emerald-300/70 hover:bg-emerald-900/40 hover:text-emerald-200 cursor-pointer"
            >
              <X className="h-3.5 w-3.5" />
            </button>
          </div>
        </div>
      )}

      {/* Error Toast */}
      {errorMsg && (
        <div className="border-t border-red-500/30 bg-red-950/40">
          <div className="mx-auto flex max-w-[1440px] items-center justify-between gap-3 px-4 py-2 sm:px-6 lg:px-8 text-xs">
            <span className="font-medium text-red-300">{errorMsg}</span>
            <button
              type="button"
              onClick={() => setErrorMsg(null)}
              aria-label="Dismiss error"
              className="rounded p-1 text-red-300/70 hover:bg-red-900/40 hover:text-red-200 cursor-pointer"
            >
              <X className="h-3.5 w-3.5" />
            </button>
          </div>
        </div>
      )}

      {/* Expandable 4-Step FDE Interactive Tour Drawer */}
      {tourOpen && (
        <div className="border-t border-[var(--border-subtle)] bg-[var(--bg-recessed)]/95">
          <div className="mx-auto max-w-[1440px] px-4 py-4 sm:px-6 lg:px-8">
            <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
              <div>
                <p className="text-xs font-bold uppercase tracking-wider text-cyan-400">
                  4-Step Forward Deployed Engineer Walkthrough
                </p>
                <p className="text-xs text-[var(--text-muted)]">
                  End-to-end operational loop from shop-floor defect capture to executive gross margin visibility.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setTourOpen(false)}
                className="inline-flex items-center gap-1 rounded-md border border-[var(--border-subtle)] px-2 py-1 text-[11px] font-medium text-[var(--text-muted)] hover:text-[var(--text-primary)] cursor-pointer"
              >
                Close Tour <X className="h-3 w-3" />
              </button>
            </div>

            <div className="grid gap-3 md:grid-cols-2 xl:grid-cols-4">
              {TOUR_STEPS.map((item) => {
                const Icon = item.icon;
                const isCurrent =
                  item.matchPrefix === "/config"
                    ? pathname === "/config" || pathname === "/"
                    : pathname.startsWith(item.matchPrefix);

                return (
                  <div
                    key={item.step}
                    className={`flex flex-col justify-between rounded-xl border p-3.5 transition-all ${
                      isCurrent
                        ? "border-cyan-500/50 bg-[var(--bg-surface)] shadow-sm"
                        : "border-[var(--border-subtle)] bg-[var(--bg-surface)]/80 hover:border-[var(--border-strong)]"
                    }`}
                  >
                    <div>
                      <div className="flex items-center justify-between gap-2">
                        <span
                          className={`inline-flex items-center gap-1.5 rounded-md border px-2 py-0.5 font-mono-num text-[11px] font-bold ${item.accent}`}
                        >
                          <Icon className="h-3 w-3" />
                          STEP {item.step}
                        </span>
                        {isCurrent && (
                          <span className="rounded bg-cyan-500/15 px-1.5 py-0.5 text-[10px] font-bold uppercase tracking-wider text-cyan-400">
                            Active
                          </span>
                        )}
                      </div>
                      <h3 className="mt-2.5 text-sm font-bold text-[var(--text-primary)]">
                        {item.title}
                      </h3>
                      <p className="text-[11px] font-medium text-[var(--text-muted)]">
                        {item.subtitle}
                      </p>
                      <p className="mt-1.5 text-xs leading-relaxed text-[var(--text-secondary)]">
                        {item.description}
                      </p>
                    </div>

                    <div className="mt-3 flex flex-wrap items-center gap-2 pt-2 border-t border-[var(--border-subtle)]">
                      <Link
                        href={item.href}
                        onClick={() => setTourOpen(false)}
                        className="inline-flex items-center gap-1 rounded-md bg-cyan-500/15 border border-cyan-500/35 px-2.5 py-1 text-xs font-semibold text-cyan-300 hover:bg-cyan-500/25 transition-colors"
                      >
                        {item.cta}
                        <ArrowRight className="h-3 w-3" />
                      </Link>
                      {"secondaryHref" in item && item.secondaryHref && (
                        <Link
                          href={item.secondaryHref}
                          onClick={() => setTourOpen(false)}
                          className="inline-flex items-center gap-1 rounded-md border border-[var(--border-subtle)] px-2.5 py-1 text-xs font-semibold text-[var(--text-secondary)] hover:border-[var(--border-strong)] hover:text-[var(--text-primary)] transition-colors"
                        >
                          {item.secondaryCta}
                        </Link>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
