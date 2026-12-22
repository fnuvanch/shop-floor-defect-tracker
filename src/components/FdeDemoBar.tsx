"use client";

import React, { useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  RotateCcw,
  ArrowRight,
  ChevronDown,
  ChevronUp,
  X,
  Loader2,
  CheckCircle2,
  Play,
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
    description:
      "Line operators scan a station QR and submit structured NCRs with photo evidence in under 15 seconds — no login required.",
    href: "/inspect/workcenter-4",
    cta: "Open WC-04 Form",
    matchPrefix: "/inspect",
  },
  {
    step: "02",
    title: "Severity Rules & Escalation",
    description:
      "Scores at or above threshold dispatch shift-lead Twilio SMS threads plus outbound SAP QM OData and Slack webhooks.",
    href: "/alerts",
    cta: "Inspect SMS & ERP",
    matchPrefix: "/alerts",
  },
  {
    step: "03",
    title: "MRB Disposition & Write-Back",
    description:
      "Review CMM evidence, verify confidence-flagged tolerances, and approve Scrap or Rework costing to an immutable audit trail.",
    href: "/disposition",
    cta: "Open MRB Queue",
    matchPrefix: "/disposition",
  },
  {
    step: "04",
    title: "Ontology Tuning & P&L",
    description:
      "Adjust thresholds, labor rates, and plant baselines live — or switch customer white-label branding from the sidebar.",
    href: "/config",
    secondaryHref: "/",
    cta: "Ontology",
    secondaryCta: "CoQ Dashboard",
    matchPrefix: "/config",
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
      setErrorMsg(
        err instanceof Error ? err.message : "Failed to simulate critical escape"
      );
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
      setErrorMsg(
        err instanceof Error ? err.message : "Failed to reset demo dataset"
      );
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
    <div className="no-print border-b border-slate-200 bg-white">
      {/* Slim Clean Light-Mode Sandbox Strip */}
      <div className="mx-auto flex max-w-[1440px] flex-wrap items-center justify-between gap-2 px-4 py-2 sm:px-6 lg:px-8">
        <div className="flex items-center gap-2.5 min-w-0 text-xs">
          <span className="rounded-md border border-slate-200 bg-slate-50 px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wider text-slate-600 shrink-0">
            FDE Sandbox
          </span>
          <span className="hidden md:inline text-xs text-slate-500 truncate">
            Plant 04 sandbox · fires Twilio SMS escalation &amp; SAP QM sync
          </span>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => setTourOpen((v) => !v)}
            aria-expanded={tourOpen}
            className={`t-press t-focus inline-flex items-center gap-1 rounded-lg border px-2.5 py-1 text-xs font-medium cursor-pointer ${
              tourOpen
                ? "border-slate-300 bg-slate-100 text-slate-900"
                : "border-transparent text-slate-600 hover:bg-slate-100 hover:text-slate-900"
            }`}
          >
            4-Step Tour
            {tourOpen ? (
              <ChevronUp className="h-3.5 w-3.5 text-slate-400" />
            ) : (
              <ChevronDown className="h-3.5 w-3.5 text-slate-400" />
            )}
          </button>

          <button
            type="button"
            onClick={handleResetDemo}
            disabled={resetting || simulating}
            className="t-press t-focus inline-flex items-center gap-1.5 rounded-lg border border-transparent px-2.5 py-1 text-xs font-medium text-slate-600 hover:bg-slate-100 hover:text-slate-900 disabled:opacity-50 cursor-pointer"
          >
            <RotateCcw
              className={`h-3.5 w-3.5 text-slate-400 ${resetting ? "animate-spin" : ""}`}
            />
            {resetting ? "Resetting…" : "Reset Demo"}
          </button>

          <button
            type="button"
            onClick={handleSimulateCriticalEscape}
            disabled={simulating || resetting}
            className="t-press t-focus inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-2.5 py-1 text-xs font-semibold text-slate-700 hover:border-[var(--brand)] hover:bg-[var(--brand-soft)]/50 hover:text-[var(--brand-text)] disabled:opacity-50 cursor-pointer"
          >
            {simulating ? (
              <Loader2 className="h-3.5 w-3.5 animate-spin" />
            ) : (
              <Play className="h-3 w-3 text-[var(--brand)]" />
            )}
            {simulating ? "Simulating…" : "Simulate WC-04 Escape"}
          </button>
        </div>
      </div>

      {/* Inline Live Simulation Result Banner */}
      {simResult && (
        <div className="t-drawer-in border-t border-rose-200 bg-rose-50/75">
          <div className="mx-auto flex max-w-[1440px] flex-wrap items-center justify-between gap-3 px-4 py-2 sm:px-6 lg:px-8 text-xs">
            <div className="flex flex-wrap items-center gap-x-3.5 gap-y-1">
              <span className="inline-flex items-center gap-1.5 rounded-full border border-rose-200 bg-white px-2 py-0.5 text-[11px] font-semibold text-rose-800">
                <span className="h-1.5 w-1.5 rounded-full bg-rose-600 pulse-dot-stop" />
                Critical Escape Triggered
              </span>
              <span className="font-mono-num font-semibold text-slate-900">
                {simResult.defect.ticketNumber}
              </span>
              <span className="font-mono-num text-slate-600">
                Score {resolvedScore}/100
              </span>
              {simResult.smsAlert && (
                <span className="font-mono-num text-slate-500">
                  SMS {simResult.smsAlert.messageSid.slice(0, 14)}…
                </span>
              )}
              <span className="font-mono-num text-emerald-700 font-medium">
                SAP HTTP {sapWebhook?.httpStatus ?? 202}
                {webhookCount > 0 ? ` (${webhookCount} hooks)` : ""}
              </span>
            </div>

            <div className="flex items-center gap-2">
              <Link
                href={`/disposition?ticket=${encodeURIComponent(simResult.defect.ticketNumber)}`}
                className="t-press t-focus inline-flex items-center gap-1 rounded-lg px-2.5 py-1 text-xs font-semibold text-white"
                style={{ backgroundColor: "var(--brand)" }}
              >
                Review &amp; Disposition
                <ArrowRight className="h-3 w-3" />
              </Link>
              <Link
                href="/alerts"
                className="t-press t-focus rounded-lg border border-slate-300 bg-white px-2.5 py-1 text-xs font-medium text-slate-700 hover:bg-slate-50"
              >
                Inspect SMS &amp; ERP
              </Link>
              <button
                type="button"
                onClick={() => setSimResult(null)}
                aria-label="Dismiss simulation banner"
                className="t-press t-focus rounded p-1 text-slate-400 hover:bg-white hover:text-slate-700 cursor-pointer"
              >
                <X className="h-3.5 w-3.5" />
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Reset Confirmation */}
      {resetNotice && (
        <div className="t-drawer-in border-t border-emerald-200 bg-emerald-50">
          <div className="mx-auto flex max-w-[1440px] items-center justify-between gap-3 px-4 py-2 sm:px-6 lg:px-8 text-xs">
            <span className="inline-flex items-center gap-2 font-medium text-emerald-900">
              <CheckCircle2 className="h-4 w-4 text-emerald-600 shrink-0" />
              {resetNotice}
            </span>
            <button
              type="button"
              onClick={() => setResetNotice(null)}
              aria-label="Dismiss reset notice"
              className="t-press t-focus rounded p-1 text-emerald-700 hover:bg-emerald-100 cursor-pointer"
            >
              <X className="h-3.5 w-3.5" />
            </button>
          </div>
        </div>
      )}

      {/* Error */}
      {errorMsg && (
        <div className="t-drawer-in border-t border-rose-200 bg-rose-50">
          <div className="mx-auto flex max-w-[1440px] items-center justify-between gap-3 px-4 py-2 sm:px-6 lg:px-8 text-xs">
            <span className="font-medium text-rose-800">{errorMsg}</span>
            <button
              type="button"
              onClick={() => setErrorMsg(null)}
              aria-label="Dismiss error"
              className="t-press t-focus rounded p-1 text-rose-600 hover:bg-rose-100 cursor-pointer"
            >
              <X className="h-3.5 w-3.5" />
            </button>
          </div>
        </div>
      )}

      {/* Expandable 4-Step FDE Tour Drawer */}
      {tourOpen && (
        <div className="t-drawer-in border-t border-slate-200 bg-[#F8F9FB]">
          <div className="mx-auto max-w-[1440px] px-4 py-4 sm:px-6 lg:px-8">
            <div className="mb-3 flex items-center justify-between gap-2">
              <p className="text-xs font-medium text-slate-600">
                End-to-end walkthrough: shop-floor QR capture to gross-margin impact
              </p>
              <button
                type="button"
                onClick={() => setTourOpen(false)}
                className="t-press t-focus inline-flex items-center gap-1 rounded px-2 py-0.5 text-xs text-slate-500 hover:text-slate-900 cursor-pointer"
              >
                Close <X className="h-3 w-3" />
              </button>
            </div>

            <div className="grid gap-3 md:grid-cols-2 xl:grid-cols-4">
              {TOUR_STEPS.map((item) => {
                const isCurrent =
                  item.matchPrefix === "/config"
                    ? pathname === "/config" || pathname === "/"
                    : pathname.startsWith(item.matchPrefix);

                return (
                  <div
                    key={item.step}
                    className={`flex flex-col justify-between rounded-xl border bg-white p-4 transition-colors duration-150 ${
                      isCurrent
                        ? "border-[var(--brand)] ring-1 ring-[var(--brand)]/20"
                        : "border-slate-200"
                    }`}
                  >
                    <div>
                      <div className="flex items-center justify-between gap-2">
                        <span className="font-mono-num text-[11px] font-semibold text-slate-400">
                          STEP {item.step}
                        </span>
                        {isCurrent && (
                          <span
                            className="rounded-full px-2 py-0.5 text-[10px] font-semibold"
                            style={{
                              backgroundColor: "var(--brand-soft)",
                              color: "var(--brand-text)",
                            }}
                          >
                            Current
                          </span>
                        )}
                      </div>
                      <h3 className="mt-2 text-sm font-semibold text-slate-900">
                        {item.title}
                      </h3>
                      <p className="mt-1 text-xs leading-relaxed text-slate-600">
                        {item.description}
                      </p>
                    </div>

                    <div className="mt-3 flex flex-wrap items-center gap-2 pt-3 border-t border-slate-100">
                      <Link
                        href={item.href}
                        onClick={() => setTourOpen(false)}
                        className="t-press t-focus inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-1 text-xs font-semibold text-slate-800 hover:border-[var(--brand)] hover:text-[var(--brand-text)]"
                      >
                        {item.cta}
                        <ArrowRight className="h-3 w-3" />
                      </Link>
                      {"secondaryHref" in item && item.secondaryHref && (
                        <Link
                          href={item.secondaryHref}
                          onClick={() => setTourOpen(false)}
                          className="t-press t-focus rounded-lg px-2 py-1 text-xs font-medium text-slate-500 hover:text-slate-900"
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
