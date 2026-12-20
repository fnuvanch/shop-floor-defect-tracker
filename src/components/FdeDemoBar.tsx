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
  Check,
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
      "Operators scan a cell QR code under overhead lighting and log structured NCRs with photo evidence in under 15 seconds.",
    href: "/inspect/workcenter-4",
    cta: "Open WC-04 Form",
    matchPrefix: "/inspect",
  },
  {
    step: "02",
    title: "Severity Rules & Escalation",
    description:
      "Scores at or above threshold trigger shift-lead Twilio SMS paging plus outbound SAP QM OData and Slack webhooks.",
    href: "/alerts",
    cta: "SMS & ERP Hub",
    matchPrefix: "/alerts",
  },
  {
    step: "03",
    title: "MRB Costing & Audit Trail",
    description:
      "Engineers disposition Scrap, Rework, or Use-As-Is with live BOM and labor costing recorded to an immutable audit trail.",
    href: "/disposition",
    cta: "MRB Queue",
    matchPrefix: "/disposition",
  },
  {
    step: "04",
    title: "Ontology Tuning & P&L",
    description:
      "Adjust severity thresholds, labor rates, and plant revenue baselines live, then verify basis-point margin impact.",
    href: "/config",
    secondaryHref: "/",
    cta: "Ontology",
    secondaryCta: "CoQ Ledger",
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
    <div className="no-print border-b border-[var(--border-subtle)] bg-[var(--bg-recessed)]">
      {/* Calm h-10 Hairline Utility Strip */}
      <div className="mx-auto flex min-h-10 max-w-[1440px] flex-wrap items-center justify-between gap-2 px-4 py-1.5 sm:px-6 lg:px-8">
        <div className="flex items-center gap-3 min-w-0 text-xs">
          <span className="font-mono-num text-[11px] uppercase tracking-wider text-[var(--text-muted)]">
            Sandbox
          </span>
          <span className="h-3 w-px bg-[var(--border-subtle)] hidden sm:inline-block" />
          <span className="hidden sm:inline text-xs text-[var(--text-muted)] truncate">
            Plant 04 live simulation — trigger CNC escape, Twilio SMS, and SAP QM dispatch
          </span>
        </div>

        <div className="flex flex-wrap items-center gap-1.5">
          <button
            type="button"
            onClick={() => setTourOpen((v) => !v)}
            aria-expanded={tourOpen}
            className={`inline-flex items-center gap-1 rounded px-2.5 py-1 text-xs transition-colors duration-150 cursor-pointer border ${
              tourOpen
                ? "border-[var(--border-strong)] bg-[var(--bg-surface)] text-[var(--text-primary)]"
                : "border-transparent text-[var(--text-secondary)] hover:border-[var(--border-subtle)] hover:text-[var(--text-primary)]"
            }`}
          >
            4-Step Tour
            {tourOpen ? (
              <ChevronUp className="h-3.5 w-3.5 opacity-70" />
            ) : (
              <ChevronDown className="h-3.5 w-3.5 opacity-70" />
            )}
          </button>

          <button
            type="button"
            onClick={handleResetDemo}
            disabled={resetting || simulating}
            className="inline-flex items-center gap-1.5 rounded border border-transparent px-2.5 py-1 text-xs text-[var(--text-secondary)] transition-colors duration-150 hover:border-[var(--border-subtle)] hover:text-[var(--text-primary)] disabled:opacity-50 cursor-pointer"
          >
            <RotateCcw
              className={`h-3.5 w-3.5 opacity-75 ${resetting ? "animate-spin" : ""}`}
            />
            {resetting ? "Resetting" : "Reset Demo"}
          </button>

          <span className="h-3.5 w-px bg-[var(--border-subtle)] mx-0.5 hidden sm:inline-block" />

          <button
            type="button"
            onClick={handleSimulateCriticalEscape}
            disabled={simulating || resetting}
            className="inline-flex items-center gap-1.5 rounded border border-[#E5A00D]/55 bg-[#E5A00D]/10 px-2.5 py-1 text-xs font-medium text-[#E5A00D] transition-colors duration-150 hover:bg-[#E5A00D]/20 disabled:opacity-50 cursor-pointer"
          >
            {simulating && <Loader2 className="h-3 w-3 animate-spin" />}
            {simulating ? "Simulating WC-04" : "Simulate WC-04 Escape"}
          </button>
        </div>
      </div>

      {/* Inline Live Simulation Result Strip */}
      {simResult && (
        <div className="border-t border-[var(--border-subtle)] bg-[var(--bg-surface)]">
          <div className="mx-auto flex max-w-[1440px] flex-wrap items-center justify-between gap-3 border-l-2 border-[#E5484D] px-4 py-2 sm:px-6 lg:px-8 text-xs">
            <div className="flex flex-wrap items-center gap-x-4 gap-y-1">
              <span className="inline-flex items-center gap-1.5 font-mono-num text-[11px] font-medium uppercase tracking-wider text-[#E5484D]">
                <span className="h-1.5 w-1.5 rounded-full bg-[#E5484D] pulse-dot-stop" />
                Critical Escape
              </span>
              <span className="font-mono-num font-medium text-[var(--text-primary)]">
                {simResult.defect.ticketNumber}
              </span>
              <span className="font-mono-num text-[var(--text-secondary)]">
                Score {resolvedScore}/100
              </span>
              {simResult.smsAlert && (
                <span className="font-mono-num text-[var(--text-muted)]">
                  SMS {simResult.smsAlert.messageSid.slice(0, 14)}…
                </span>
              )}
              <span className="font-mono-num text-[var(--text-muted)]">
                SAP HTTP {sapWebhook?.httpStatus ?? 202}
                {webhookCount > 0 ? ` (${webhookCount} hooks)` : ""}
              </span>
            </div>

            <div className="flex items-center gap-2">
              <Link
                href={`/disposition?ticket=${encodeURIComponent(simResult.defect.ticketNumber)}`}
                className="inline-flex items-center gap-1 rounded border border-[#E5A00D]/55 bg-[#E5A00D]/10 px-2 py-0.5 text-xs font-medium text-[#E5A00D] transition-colors duration-150 hover:bg-[#E5A00D]/20"
              >
                Review &amp; Disposition
                <ArrowRight className="h-3 w-3" />
              </Link>
              <Link
                href="/alerts"
                className="rounded border border-[var(--border-subtle)] px-2 py-0.5 text-xs text-[var(--text-secondary)] transition-colors duration-150 hover:border-[var(--border-strong)] hover:text-[var(--text-primary)]"
              >
                Inspect SMS &amp; ERP
              </Link>
              <button
                type="button"
                onClick={() => setSimResult(null)}
                aria-label="Dismiss simulation banner"
                className="rounded p-1 text-[var(--text-muted)] hover:text-[var(--text-primary)] cursor-pointer"
              >
                <X className="h-3.5 w-3.5" />
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Reset Confirmation Strip */}
      {resetNotice && (
        <div className="border-t border-[var(--border-subtle)] bg-[var(--bg-surface)]">
          <div className="mx-auto flex max-w-[1440px] items-center justify-between gap-3 px-4 py-2 sm:px-6 lg:px-8 text-xs">
            <span className="inline-flex items-center gap-2 text-[var(--text-secondary)]">
              <Check className="h-3.5 w-3.5 text-[#30A46C] shrink-0" />
              {resetNotice}
            </span>
            <button
              type="button"
              onClick={() => setResetNotice(null)}
              aria-label="Dismiss reset notice"
              className="rounded p-1 text-[var(--text-muted)] hover:text-[var(--text-primary)] cursor-pointer"
            >
              <X className="h-3.5 w-3.5" />
            </button>
          </div>
        </div>
      )}

      {/* Error Strip */}
      {errorMsg && (
        <div className="border-t border-[var(--border-subtle)] bg-[var(--bg-surface)]">
          <div className="mx-auto flex max-w-[1440px] items-center justify-between gap-3 border-l-2 border-[#E5484D] px-4 py-2 sm:px-6 lg:px-8 text-xs">
            <span className="text-[#F87171]">{errorMsg}</span>
            <button
              type="button"
              onClick={() => setErrorMsg(null)}
              aria-label="Dismiss error"
              className="rounded p-1 text-[var(--text-muted)] hover:text-[var(--text-primary)] cursor-pointer"
            >
              <X className="h-3.5 w-3.5" />
            </button>
          </div>
        </div>
      )}

      {/* Expandable 4-Step FDE Walkthrough — Unified 4-Column Hairline Ledger */}
      {tourOpen && (
        <div className="border-t border-[var(--border-subtle)] bg-[var(--bg-canvas)]">
          <div className="mx-auto max-w-[1440px] px-4 py-4 sm:px-6 lg:px-8">
            <div className="mb-3 flex items-center justify-between gap-2">
              <p className="text-xs text-[var(--text-muted)]">
                End-to-end operational loop — shop floor capture to plant gross margin
              </p>
              <button
                type="button"
                onClick={() => setTourOpen(false)}
                className="inline-flex items-center gap-1 rounded px-2 py-0.5 text-xs text-[var(--text-muted)] hover:text-[var(--text-primary)] cursor-pointer"
              >
                Close <X className="h-3 w-3" />
              </button>
            </div>

            <div className="grid rounded border border-[var(--border-subtle)] bg-[var(--bg-surface)] md:grid-cols-2 xl:grid-cols-4 divide-y md:divide-y-0 md:divide-x divide-[var(--border-subtle)]">
              {TOUR_STEPS.map((item) => {
                const isCurrent =
                  item.matchPrefix === "/config"
                    ? pathname === "/config" || pathname === "/"
                    : pathname.startsWith(item.matchPrefix);

                return (
                  <div
                    key={item.step}
                    className={`flex flex-col justify-between p-4 ${
                      isCurrent ? "bg-[var(--bg-surface-elevated)]/60" : ""
                    }`}
                  >
                    <div>
                      <div className="flex items-center justify-between gap-2">
                        <span className="font-mono-num text-[11px] text-[var(--text-muted)]">
                          STEP {item.step}
                        </span>
                        {isCurrent && (
                          <span className="font-mono-num text-[10px] uppercase tracking-wider text-[#E5A00D]">
                            Current
                          </span>
                        )}
                      </div>
                      <h3 className="mt-2 text-sm font-medium text-[var(--text-primary)]">
                        {item.title}
                      </h3>
                      <p className="mt-1 text-xs leading-relaxed text-[var(--text-secondary)]">
                        {item.description}
                      </p>
                    </div>

                    <div className="mt-3 flex flex-wrap items-center gap-2 pt-3 border-t border-[var(--border-subtle)]">
                      <Link
                        href={item.href}
                        onClick={() => setTourOpen(false)}
                        className="inline-flex items-center gap-1 rounded border border-[var(--border-strong)] px-2 py-1 text-xs font-medium text-[var(--text-primary)] transition-colors duration-150 hover:border-[#E5A00D]/60 hover:text-[#E5A00D]"
                      >
                        {item.cta}
                        <ArrowRight className="h-3 w-3" />
                      </Link>
                      {"secondaryHref" in item && item.secondaryHref && (
                        <Link
                          href={item.secondaryHref}
                          onClick={() => setTourOpen(false)}
                          className="rounded px-2 py-1 text-xs text-[var(--text-muted)] transition-colors duration-150 hover:text-[var(--text-primary)]"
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
