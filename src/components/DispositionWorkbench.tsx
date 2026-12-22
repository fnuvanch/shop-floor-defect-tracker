"use client";

import React, { useCallback, useEffect, useMemo, useState } from "react";
import { useSearchParams } from "next/navigation";
import Link from "next/link";
import {
  Search,
  CheckCircle2,
  Camera,
  BellRing,
  RefreshCw,
  Clock,
  Sparkles,
  ShieldAlert,
  Check,
  Pencil,
  RotateCcw,
  Plus,
} from "lucide-react";
import {
  getDefectTypeLabel,
  getShiftLabel,
  type DispositionStatus,
} from "@/lib/constants";
import { calculateDispositionCost } from "@/lib/cost-engine";
import { formatCurrency, formatShortDate } from "@/lib/format";
import type { SeverityFactor } from "@/lib/severity-engine";
import { DispositionBadge, SeverityBadge } from "./Badges";

interface AuditEventItem {
  id: string;
  eventType: string;
  actor: string;
  summary: string;
  metadataJson?: string;
  createdAt: string;
}

interface DefectItem {
  id: string;
  ticketNumber: string;
  lotNumber: string;
  operatorName: string;
  shift: string;
  defectType: string;
  quantityAffected: number;
  measurementDeviation: string | null;
  safetyImpact: boolean;
  lineStopRequired: boolean;
  notes: string;
  photoUrl: string | null;
  severityScore: number;
  severity: string;
  severityRationale: string;
  dispositionStatus: DispositionStatus;
  dispositionBy: string | null;
  dispositionAt: string | null;
  dispositionNotes: string | null;
  reworkMinutes: number;
  scrapMaterialCost: number;
  reworkLaborCost: number;
  totalCostImpact: number;
  createdAt: string;
  workCenter: {
    id: string;
    slug: string;
    code: string;
    name: string;
    department: string;
    hourlyLaborRate: number;
    shiftLeadName: string;
    shiftLeadPhone: string;
  };
  part: {
    id: string;
    partNumber: string;
    name: string;
    customer: string;
    unitMaterialCost: number;
    standardReworkMinutes: number;
    criticalToSafety: boolean;
  };
  smsAlerts: Array<{
    id: string;
    recipientName: string;
    recipientPhone: string;
    messageSid: string;
    status: string;
    acknowledgedAt: string | null;
  }>;
  auditEvents?: AuditEventItem[];
}

const STATUS_TABS: Array<{ id: string; label: string }> = [
  { id: "PENDING", label: "Pending MRB" },
  { id: "ALL", label: "All" },
  { id: "SCRAP", label: "Scrap" },
  { id: "REWORK", label: "Rework" },
  { id: "USE_AS_IS", label: "Use-As-Is" },
];

function getAuditProvenance(eventType: string): {
  tag: string;
  dotClass: string;
  pillClass: string;
} {
  switch (eventType) {
    case "LOGGED":
      return {
        tag: "SHOP FLOOR QR",
        dotClass: "bg-slate-400",
        pillClass: "bg-slate-100 text-slate-700 border-slate-200",
      };
    case "SCORED":
      return {
        tag: "RULES ENGINE",
        dotClass: "bg-amber-500",
        pillClass: "bg-amber-50 text-amber-800 border-amber-200",
      };
    case "SMS_DISPATCHED":
      return {
        tag: "TWILIO SMS",
        dotClass: "bg-rose-500",
        pillClass: "bg-rose-50 text-rose-800 border-rose-200",
      };
    case "SMS_ACKNOWLEDGED":
      return {
        tag: "TWILIO SMS",
        dotClass: "bg-emerald-500",
        pillClass: "bg-emerald-50 text-emerald-800 border-emerald-200",
      };
    case "ERP_SYNCED":
      return {
        tag: "FROM SAP QM",
        dotClass: "bg-indigo-500",
        pillClass: "bg-indigo-50 text-indigo-800 border-indigo-200",
      };
    case "DISPOSITIONED":
      return {
        tag: "MRB APPROVED",
        dotClass: "bg-emerald-600",
        pillClass: "bg-emerald-50 text-emerald-800 border-emerald-200",
      };
    default:
      return {
        tag: eventType.replace(/_/g, " "),
        dotClass: "bg-slate-400",
        pillClass: "bg-slate-100 text-slate-700 border-slate-200",
      };
  }
}

export function DispositionWorkbench() {
  const searchParams = useSearchParams();
  const initialTicket = searchParams.get("ticket") || "";

  const [defects, setDefects] = useState<DefectItem[]>([]);
  const [loading, setLoading] = useState<boolean>(true);
  const [statusFilter, setStatusFilter] = useState<string>(
    initialTicket ? "ALL" : "PENDING"
  );
  const [severityFilter, setSeverityFilter] = useState<string>("ALL");
  const [search, setSearch] = useState<string>(initialTicket);
  const [selectedId, setSelectedId] = useState<string | null>(null);

  // Disposition form state
  const [decision, setDecision] = useState<"SCRAP" | "REWORK" | "USE_AS_IS">("REWORK");
  const [leadName, setLeadName] = useState<string>("Marcus Vance (QA Lead)");
  const [reworkMinutes, setReworkMinutes] = useState<number>(30);
  const [dispositionNotes, setDispositionNotes] = useState<string>("");
  const [saving, setSaving] = useState<boolean>(false);
  const [toast, setToast] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  // Confidence-Flagged Extraction UI state (per-defect verification)
  const [verifiedExtractions, setVerifiedExtractions] = useState<Record<string, string>>({});
  const [editingExtraction, setEditingExtraction] = useState<boolean>(false);
  const [extractionDraft, setExtractionDraft] = useState<string>("");

  // Sync URL ?ticket= param when navigating from FDE Demo Bar or Alerts
  useEffect(() => {
    const ticketParam = searchParams.get("ticket");
    if (ticketParam) {
      setStatusFilter("ALL");
      setSearch(ticketParam);
    }
  }, [searchParams]);

  const loadDefects = useCallback(async () => {
    setLoading(true);
    try {
      const params = new URLSearchParams({ limit: "250" });
      if (statusFilter !== "ALL") params.set("dispositionStatus", statusFilter);
      if (severityFilter !== "ALL") params.set("severity", severityFilter);
      if (search.trim()) params.set("search", search.trim());

      const res = await fetch(`/api/defects?${params.toString()}`, {
        cache: "no-store",
      });
      if (!res.ok) throw new Error("Failed to load defect queue");
      const json = (await res.json()) as { defects: DefectItem[] };
      setDefects(json.defects);
      setSelectedId((prev) => {
        if (prev && json.defects.some((d) => d.id === prev)) return prev;
        return json.defects[0]?.id ?? null;
      });
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to load queue");
    } finally {
      setLoading(false);
    }
  }, [statusFilter, severityFilter, search]);

  useEffect(() => {
    loadDefects();
  }, [loadDefects]);

  useEffect(() => {
    const onRefresh = () => {
      loadDefects();
    };
    window.addEventListener("qa102:refresh", onRefresh);
    return () => window.removeEventListener("qa102:refresh", onRefresh);
  }, [loadDefects]);

  const selectedDefect = useMemo(
    () => defects.find((d) => d.id === selectedId) ?? null,
    [defects, selectedId]
  );

  const resetFormForDefect = useCallback((d: DefectItem) => {
    setError(null);
    setEditingExtraction(false);
    setExtractionDraft(d.measurementDeviation || "+0.14mm OOT (CMM OCR)");
    if (d.dispositionStatus !== "PENDING") {
      setDecision(d.dispositionStatus);
      setLeadName(
        d.dispositionBy || `${d.workCenter.shiftLeadName} (Shift Lead)`
      );
      setReworkMinutes(d.reworkMinutes);
      setDispositionNotes(d.dispositionNotes || "");
    } else {
      const defaultDecision =
        d.defectType === "STRUCTURAL_CRACK"
          ? "SCRAP"
          : d.defectType === "COSMETIC"
            ? "USE_AS_IS"
            : "REWORK";
      setDecision(defaultDecision);
      setLeadName(`${d.workCenter.shiftLeadName} (Shift Lead)`);
      setReworkMinutes(
        defaultDecision === "REWORK"
          ? d.part.standardReworkMinutes * d.quantityAffected
          : defaultDecision === "SCRAP"
            ? 15
            : 0
      );
      setDispositionNotes("");
    }
  }, []);

  useEffect(() => {
    if (!selectedDefect) return;
    resetFormForDefect(selectedDefect);
  }, [selectedDefect, resetFormForDefect]);

  function handleDecisionChange(next: "SCRAP" | "REWORK" | "USE_AS_IS") {
    setDecision(next);
    if (!selectedDefect) return;
    if (next === "REWORK") {
      setReworkMinutes(
        selectedDefect.part.standardReworkMinutes *
          selectedDefect.quantityAffected
      );
    } else if (next === "SCRAP") {
      setReworkMinutes(15);
    } else {
      setReworkMinutes(0);
    }
  }

  const liveCostPreview = useMemo(() => {
    if (!selectedDefect) return null;
    return calculateDispositionCost({
      dispositionStatus: decision,
      quantityAffected: selectedDefect.quantityAffected,
      unitMaterialCost: selectedDefect.part.unitMaterialCost,
      hourlyLaborRate: selectedDefect.workCenter.hourlyLaborRate,
      reworkMinutes,
    });
  }, [selectedDefect, decision, reworkMinutes]);

  // Dynamic AI Recommendation comparing Rework labor cost vs Scrap write-off
  const aiRecommendation = useMemo(() => {
    if (!selectedDefect) return null;
    const stdReworkMins =
      selectedDefect.part.standardReworkMinutes * selectedDefect.quantityAffected;
    const reworkEval = calculateDispositionCost({
      dispositionStatus: "REWORK",
      quantityAffected: selectedDefect.quantityAffected,
      unitMaterialCost: selectedDefect.part.unitMaterialCost,
      hourlyLaborRate: selectedDefect.workCenter.hourlyLaborRate,
      reworkMinutes: stdReworkMins,
    });
    const scrapEval = calculateDispositionCost({
      dispositionStatus: "SCRAP",
      quantityAffected: selectedDefect.quantityAffected,
      unitMaterialCost: selectedDefect.part.unitMaterialCost,
      hourlyLaborRate: selectedDefect.workCenter.hourlyLaborRate,
      reworkMinutes: 15,
    });

    const isSafetySensitive =
      selectedDefect.safetyImpact ||
      selectedDefect.part.criticalToSafety ||
      selectedDefect.defectType === "STRUCTURAL_CRACK";

    const savings = scrapEval.totalCostImpact - reworkEval.totalCostImpact;
    if (isSafetySensitive && selectedDefect.defectType === "STRUCTURAL_CRACK") {
      return {
        tone: "amber" as const,
        recommendedAction: "SCRAP" as const,
        recommendedMinutes: 15,
        headline: "Safety / CTS Containment Advisory",
        body: `Structural fracture on ${selectedDefect.part.partNumber} (${selectedDefect.part.criticalToSafety ? "CTS part" : "safety flagged"}). Recommend Scrap (${formatCurrency(scrapEval.totalCostImpact)}) and full lot quarantine rather than salvage.`,
      };
    }

    if (savings > 0) {
      return {
        tone: isSafetySensitive ? ("amber" as const) : ("emerald" as const),
        recommendedAction: "REWORK" as const,
        recommendedMinutes: stdReworkMins,
        headline: isSafetySensitive
          ? "CTS Verification Required · Rework Economical"
          : "Cost-Optimal MRB Recommendation",
        body: `Recommended: Rework (${stdReworkMins}m) saves ${formatCurrency(savings)} vs. Scrap write-off (${formatCurrency(reworkEval.totalCostImpact)} vs. ${formatCurrency(scrapEval.totalCostImpact)}).${
          isSafetySensitive ? " Requires CTS post-rework CMM sign-off." : ""
        }`,
      };
    }

    return {
      tone: "emerald" as const,
      recommendedAction: "SCRAP" as const,
      recommendedMinutes: 15,
      headline: "Cost-Optimal MRB Recommendation",
      body: `Recommended: Scrap write-off (${formatCurrency(scrapEval.totalCostImpact)}) saves ${formatCurrency(Math.abs(savings))} compared to ${stdReworkMins}m rework labor (${formatCurrency(reworkEval.totalCostImpact)}).`,
    };
  }, [selectedDefect]);

  const severityFactors: SeverityFactor[] = useMemo(() => {
    if (!selectedDefect) return [];
    try {
      return JSON.parse(selectedDefect.severityRationale) as SeverityFactor[];
    } catch {
      return [];
    }
  }, [selectedDefect]);

  async function handleSaveDisposition(e: React.FormEvent) {
    e.preventDefault();
    if (!selectedDefect) return;
    setSaving(true);
    setError(null);
    setToast(null);

    try {
      const res = await fetch(`/api/defects/${selectedDefect.id}/disposition`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          dispositionStatus: decision,
          dispositionBy: leadName.trim() || "Shift Lead",
          dispositionNotes: dispositionNotes.trim(),
          reworkMinutes,
        }),
      });
      const json = await res.json();
      if (!res.ok) {
        throw new Error(json.error || "Failed to save disposition");
      }
      setToast(
        `${selectedDefect.ticketNumber} approved as ${decision.replace(/_/g, "-")} (${formatCurrency(json.costImpact.totalCostImpact)} CoQ synced to SAP QM).`
      );
      await loadDefects();
      window.dispatchEvent(new CustomEvent("qa102:refresh"));
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to save disposition");
    } finally {
      setSaving(false);
    }
  }

  const queueSummary = useMemo(() => {
    let pending = 0;
    let critical = 0;
    let lineStops = 0;
    let totalCoq = 0;
    let exposure = 0;
    for (const d of defects) {
      if (d.dispositionStatus === "PENDING") {
        pending++;
        exposure += d.quantityAffected * d.part.unitMaterialCost;
      }
      if (d.severity === "CRITICAL") critical++;
      if (d.lineStopRequired) lineStops++;
      totalCoq += d.totalCostImpact;
    }
    return { count: defects.length, pending, critical, lineStops, totalCoq, exposure };
  }, [defects]);

  const auditTrail = selectedDefect?.auditEvents ?? [];
  const displayedExtraction = selectedDefect
    ? verifiedExtractions[selectedDefect.id] ??
      selectedDefect.measurementDeviation ??
      "+0.14mm OOT (CMM OCR)"
    : "";
  const isExtractionVerified = selectedDefect
    ? Boolean(verifiedExtractions[selectedDefect.id])
    : false;

  return (
    <div className="space-y-6 text-slate-900">
      {/* Page Header Bar */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h1 className="font-display-serif text-2xl sm:text-[28px] font-normal tracking-tight text-slate-900">
            MRB Disposition Queue
          </h1>
          <p className="mt-1 text-sm text-slate-600">
            <span className="font-mono-num font-medium text-slate-900">
              {queueSummary.pending}
            </span>{" "}
            pending MRB ·{" "}
            <span className="font-mono-num font-medium text-rose-700">
              {queueSummary.lineStops}
            </span>{" "}
            line {queueSummary.lineStops === 1 ? "stop" : "stops"} ·{" "}
            <span className="font-mono-num font-medium text-slate-900">
              {formatCurrency(queueSummary.exposure, true)}
            </span>{" "}
            material at risk
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div className="relative flex-1 sm:w-56 sm:flex-none">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-slate-400" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search ticket, part, lot…"
              className="w-full rounded-lg border border-slate-200 bg-white py-2 pl-8 pr-3 text-xs text-slate-900 placeholder:text-slate-400 focus:border-[var(--brand,#D97706)] focus:outline-none"
            />
          </div>
          <Link
            href="/inspect/workcenter-4"
            className="inline-flex items-center gap-1.5 rounded-lg bg-[var(--brand,#D97706)] px-3.5 py-2 text-xs font-semibold text-white hover:bg-[var(--brand-hover,#B45309)] shadow-xs cursor-pointer t-press t-focus"
          >
            <Plus className="h-3.5 w-3.5" />
            Log NCR
          </Link>
        </div>
      </div>

      {toast && (
        <div className="flex items-center justify-between gap-3 rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-xs font-medium text-emerald-900 t-drawer-in">
          <span className="flex items-center gap-2">
            <CheckCircle2 className="h-4 w-4 text-emerald-600 shrink-0" />
            {toast}
          </span>
          <button
            type="button"
            onClick={() => setToast(null)}
            className="text-xs font-semibold text-emerald-700 hover:underline shrink-0 cursor-pointer t-focus rounded"
          >
            Dismiss
          </button>
        </div>
      )}

      {/* 3-Zone Master-Detail Split: Zone B (Center) + Zone C (Right Drawer) */}
      <div className="flex flex-col xl:flex-row gap-6 items-start">
        {/* ZONE B: Center Workspace */}
        <div className="flex-1 min-w-0 w-full space-y-5">
          {/* 4-Card KPI Strip */}
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
            <div className="rounded-xl border border-slate-200 bg-white p-4">
              <p className="micro-label">
                Pending MRB
              </p>
              <p className="mt-1.5 font-mono-num text-2xl font-bold text-slate-900">
                {queueSummary.pending}
              </p>
              <p className="mt-1 text-xs text-slate-500">
                {queueSummary.count} matching records
              </p>
            </div>

            <div className="rounded-xl border border-slate-200 bg-white p-4">
              <p className="micro-label">
                Critical / Stops
              </p>
              <p
                className={`mt-1.5 font-mono-num text-2xl font-bold ${
                  queueSummary.critical > 0 ? "text-rose-600" : "text-slate-900"
                }`}
              >
                {queueSummary.critical}
              </p>
              <p className="mt-1 text-xs text-slate-500">
                {queueSummary.lineStops} active line stops
              </p>
            </div>

            <div className="rounded-xl border border-slate-200 bg-white p-4">
              <p className="micro-label">
                Material At Risk
              </p>
              <p className="mt-1.5 font-mono-num text-2xl font-bold text-slate-900">
                {formatCurrency(queueSummary.exposure, true)}
              </p>
              <p className="mt-1 text-xs text-slate-500">
                Unresolved scrap exposure
              </p>
            </div>

            <div className="rounded-xl border border-slate-200 bg-white p-4">
              <p className="micro-label">
                Realized CoQ
              </p>
              <p className="mt-1.5 font-mono-num text-2xl font-bold text-slate-900">
                {formatCurrency(queueSummary.totalCoq, true)}
              </p>
              <p className="mt-1 text-xs text-slate-500">
                Material + labor in view
              </p>
            </div>
          </div>

          {/* Master Queue Table Card */}
          <div className="rounded-xl border border-slate-200 bg-white overflow-hidden">
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-200 px-4 py-3.5">
              <div className="flex items-center gap-2">
                <h2 className="text-sm font-semibold text-slate-900">
                  Non-conformance queue
                </h2>
                <span className="rounded-full bg-slate-100 px-2 py-0.5 font-mono-num text-[11px] font-medium text-slate-600">
                  {defects.length}
                </span>
              </div>
              <span className="text-[11px] font-medium text-slate-500">
                Select an NCR to review &amp; stage
              </span>
            </div>

            {/* Filter Pills Bar */}
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 bg-slate-50/70 px-4 py-2.5">
              <div className="flex flex-wrap items-center gap-1.5">
                {STATUS_TABS.map((tab) => (
                  <button
                    key={tab.id}
                    type="button"
                    aria-pressed={statusFilter === tab.id}
                    onClick={() => setStatusFilter(tab.id)}
                    className={`rounded-full px-3 py-1 text-xs font-medium cursor-pointer t-press t-focus ${
                      statusFilter === tab.id
                        ? "bg-[var(--brand-soft,#FEF3C7)] text-[var(--brand-text,#92400E)] border border-[var(--brand-border,#FDE68A)]"
                        : "bg-white text-slate-600 border border-slate-200 hover:bg-slate-100"
                    }`}
                  >
                    {tab.label}
                  </button>
                ))}
              </div>

              <div className="flex items-center gap-2">
                <select
                  aria-label="Filter severity"
                  value={severityFilter}
                  onChange={(e) => setSeverityFilter(e.target.value)}
                  className="rounded-lg border border-slate-200 bg-white px-2.5 py-1 text-xs font-medium text-slate-700 cursor-pointer t-focus"
                >
                  <option value="ALL">All Severities</option>
                  <option value="CRITICAL">Critical</option>
                  <option value="MAJOR">Major</option>
                  <option value="MINOR">Minor</option>
                </select>

                <button
                  type="button"
                  onClick={loadDefects}
                  aria-label="Refresh MRB queue"
                  className="rounded-lg border border-slate-200 bg-white p-1.5 text-slate-500 hover:bg-slate-50 hover:text-slate-900 cursor-pointer t-press t-focus"
                >
                  <RefreshCw className={`h-3.5 w-3.5 ${loading ? "animate-spin" : ""}`} />
                </button>
              </div>
            </div>

            {/* Selectable Rows */}
            <div className="divide-y divide-slate-100 max-h-[780px] overflow-y-auto saas-scroll" role="listbox" aria-label="Non-conformance queue">
              {loading && defects.length === 0 ? (
                <div className="p-10 text-center text-xs text-slate-500">
                  Loading MRB queue…
                </div>
              ) : defects.length === 0 ? (
                <div className="p-10 text-center space-y-1.5">
                  <CheckCircle2 className="mx-auto h-7 w-7 text-emerald-500" />
                  <p className="text-sm font-semibold text-slate-900">
                    No defects match this filter
                  </p>
                  <p className="text-xs text-slate-500">
                    Switch to All or clear the search query to inspect closed records.
                  </p>
                </div>
              ) : (
                defects.map((item) => {
                  const isSelected = item.id === selectedId;
                  return (
                    <button
                      key={item.id}
                      type="button"
                      role="option"
                      aria-selected={isSelected}
                      onClick={() => setSelectedId(item.id)}
                      className={`w-full text-left px-4 py-3.5 flex items-start gap-3 border-l-[3px] cursor-pointer t-press t-focus ${
                        isSelected
                          ? "border-l-[var(--brand,#D97706)] bg-[var(--brand-soft,#FEF3C7)]/40"
                          : "border-l-transparent hover:bg-slate-50"
                      }`}
                    >
                      {/* Selection Checkbox Indicator */}
                      <span
                        className={`mt-0.5 flex h-4 w-4 shrink-0 items-center justify-center rounded border ${
                          isSelected
                            ? "border-[var(--brand,#D97706)] bg-[var(--brand,#D97706)] text-white"
                            : "border-slate-300 bg-white"
                        }`}
                      >
                        {isSelected && <Check className="h-3 w-3" />}
                      </span>

                      <div className="flex-1 min-w-0">
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <div className="flex flex-wrap items-center gap-2">
                            <span className="font-mono-num text-xs font-semibold text-slate-900">
                              {item.ticketNumber}
                            </span>
                            <SeverityBadge
                              severity={item.severity}
                              score={item.severityScore}
                              surface="light"
                            />
                            {item.lineStopRequired && (
                              <span className="text-[11px] font-bold text-rose-600">
                                LINE STOP · {item.workCenter.code}
                              </span>
                            )}
                          </div>
                          <DispositionBadge
                            status={item.dispositionStatus}
                            surface="light"
                          />
                        </div>

                        <div className="mt-1.5 flex items-center justify-between gap-2">
                          <p className="text-xs font-medium text-slate-800 truncate">
                            <span className="font-mono-num text-slate-500">
                              {item.part.partNumber}
                            </span>{" "}
                            — {item.part.name}
                          </p>
                          <span className="font-mono-num text-xs font-semibold text-slate-900 shrink-0">
                            ×{item.quantityAffected}
                          </span>
                        </div>

                        <div className="mt-1 flex flex-wrap items-center justify-between gap-2 text-[11px] text-slate-500">
                          <span>
                            {item.workCenter.code} · {getShiftLabel(item.shift)} ·{" "}
                            {getDefectTypeLabel(item.defectType)} ·{" "}
                            <span className="font-mono-num">
                              {formatShortDate(item.createdAt)}
                            </span>
                          </span>
                          <span className="flex items-center gap-2">
                            {item.photoUrl && <Camera className="h-3 w-3 text-slate-400" />}
                            {item.smsAlerts.length > 0 && (
                              <BellRing className="h-3 w-3 text-rose-500" />
                            )}
                            {item.totalCostImpact > 0 ? (
                              <span className="font-mono-num font-semibold text-rose-600">
                                {formatCurrency(item.totalCostImpact)}
                              </span>
                            ) : (
                              <span className="font-mono-num text-slate-500">
                                {formatCurrency(
                                  item.quantityAffected * item.part.unitMaterialCost
                                )}{" "}
                                at risk
                              </span>
                            )}
                          </span>
                        </div>
                      </div>
                    </button>
                  );
                })
              )}
            </div>
          </div>
        </div>

        {/* ZONE C: Right-Hand Context & Action Drawer */}
        <div className="w-full xl:w-[400px] shrink-0">
          {!selectedDefect ? (
            <div className="rounded-xl border border-slate-200 bg-white p-10 text-center text-sm text-slate-500">
              Select a non-conformance from the queue to inspect evidence and stage an MRB disposition.
            </div>
          ) : (
            <div key={selectedDefect.id} className="space-y-4 t-panel-swap">
              {/* Card 1: Evidence & Provenance */}
              <div className="rounded-xl border border-slate-200 bg-white p-4 space-y-3.5">
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <p className="text-[10px] font-semibold uppercase tracking-wider text-slate-400">
                      FROM SHOP FLOOR QR · {selectedDefect.workCenter.code}
                    </p>
                    <h2 className="mt-0.5 font-mono-num text-base font-bold text-slate-900">
                      {selectedDefect.ticketNumber}
                    </h2>
                    <p className="text-xs text-slate-500">
                      {selectedDefect.operatorName} · {formatShortDate(selectedDefect.createdAt)}
                    </p>
                  </div>
                  <div className="flex flex-col items-end gap-1">
                    <SeverityBadge
                      severity={selectedDefect.severity}
                      score={selectedDefect.severityScore}
                      surface="light"
                    />
                    <DispositionBadge
                      status={selectedDefect.dispositionStatus}
                      surface="light"
                    />
                  </div>
                </div>

                {/* Uncropped CMM Photo */}
                <div className="rounded-lg border border-slate-200 bg-slate-50 p-2 flex items-center justify-center min-h-[168px]">
                  {selectedDefect.photoUrl ? (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img
                      src={selectedDefect.photoUrl}
                      alt={`Evidence for ${selectedDefect.ticketNumber}`}
                      className="max-h-[210px] w-full object-contain"
                    />
                  ) : (
                    <div className="flex flex-col items-center justify-center py-6 text-slate-400">
                      <Camera className="h-5 w-5 mb-1" />
                      <span className="text-xs">No inspection photo attached</span>
                    </div>
                  )}
                </div>

                {/* 3 Mini Metric Cards */}
                <div className="grid grid-cols-3 gap-2">
                  <div className="rounded-lg border border-slate-200 bg-slate-50/70 p-2.5">
                    <p className="text-[10px] font-semibold uppercase tracking-wider text-slate-500">
                      Severity
                    </p>
                    <p className="mt-0.5 font-mono-num text-sm font-bold text-slate-900">
                      {selectedDefect.severityScore}/100
                    </p>
                  </div>
                  <div className="rounded-lg border border-slate-200 bg-slate-50/70 p-2.5">
                    <p className="text-[10px] font-semibold uppercase tracking-wider text-slate-500">
                      Exposure
                    </p>
                    <p className="mt-0.5 font-mono-num text-sm font-bold text-rose-700">
                      {formatCurrency(
                        selectedDefect.quantityAffected *
                          selectedDefect.part.unitMaterialCost,
                        true
                      )}
                    </p>
                  </div>
                  <div className="rounded-lg border border-slate-200 bg-slate-50/70 p-2.5">
                    <p className="text-[10px] font-semibold uppercase tracking-wider text-slate-500">
                      Station Rate
                    </p>
                    <p className="mt-0.5 font-mono-num text-sm font-bold text-slate-900">
                      ${selectedDefect.workCenter.hourlyLaborRate}/hr
                    </p>
                  </div>
                </div>

                {/* Confidence-Flagged Extraction */}
                <div
                  className={`rounded-lg border p-3 space-y-2 transition-colors duration-200 ${
                    isExtractionVerified
                      ? "border-emerald-200 bg-emerald-50/45"
                      : "border-amber-200/80 bg-amber-50/35"
                  }`}
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-[10px] font-semibold uppercase tracking-wider text-slate-500">
                      Gauge / CMM Extraction
                    </span>
                    {isExtractionVerified ? (
                      <span className="inline-flex items-center gap-1 rounded-full border border-emerald-200 bg-emerald-50 px-2 py-0.5 text-[10px] font-semibold text-emerald-800 t-score-pop">
                        <Check className="h-3 w-3" />
                        Verified
                      </span>
                    ) : (
                      <span className="rounded-full border border-amber-200 bg-amber-50 px-2 py-0.5 text-[10px] font-semibold text-amber-800">
                        88% confidence · review
                      </span>
                    )}
                  </div>

                  {editingExtraction ? (
                    <div className="flex items-center gap-1.5">
                      <input
                        type="text"
                        value={extractionDraft}
                        onChange={(e) => setExtractionDraft(e.target.value)}
                        className="flex-1 rounded-md border border-slate-300 bg-white px-2.5 py-1 font-mono-num text-xs text-slate-900 t-focus"
                      />
                      <button
                        type="button"
                        onClick={() => {
                          setVerifiedExtractions((prev) => ({
                            ...prev,
                            [selectedDefect.id]:
                              extractionDraft.trim() || displayedExtraction,
                          }));
                          setEditingExtraction(false);
                        }}
                        className="rounded-md bg-[var(--brand,#D97706)] px-2.5 py-1 text-xs font-semibold text-white cursor-pointer t-press t-focus"
                      >
                        Save
                      </button>
                    </div>
                  ) : (
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-mono-num text-xs font-semibold text-slate-900">
                        {displayedExtraction}
                      </span>
                      <div className="flex items-center gap-1">
                        {!isExtractionVerified && (
                          <button
                            type="button"
                            onClick={() =>
                              setVerifiedExtractions((prev) => ({
                                ...prev,
                                [selectedDefect.id]: displayedExtraction,
                              }))
                            }
                            className="inline-flex items-center gap-1 rounded-md border border-emerald-200 bg-emerald-50 px-2 py-0.5 text-[11px] font-semibold text-emerald-800 hover:bg-emerald-100 cursor-pointer t-press t-focus"
                          >
                            <Check className="h-3 w-3" />
                            Accept
                          </button>
                        )}
                        <button
                          type="button"
                          onClick={() => {
                            setExtractionDraft(displayedExtraction);
                            setEditingExtraction(true);
                          }}
                          className="inline-flex items-center gap-1 rounded-md border border-slate-200 bg-white px-2 py-0.5 text-[11px] font-medium text-slate-600 hover:bg-slate-100 cursor-pointer t-press t-focus"
                        >
                          <Pencil className="h-3 w-3" />
                          Edit
                        </button>
                      </div>
                    </div>
                  )}
                </div>

                {/* Operator Notes + Severity Factors */}
                <div className="space-y-1.5">
                  <p className="text-xs font-semibold text-slate-800">
                    {getDefectTypeLabel(selectedDefect.defectType)} · Lot{" "}
                    <span className="font-mono-num">{selectedDefect.lotNumber}</span>
                  </p>
                  <p className="text-xs leading-relaxed text-slate-600">
                    {selectedDefect.notes}
                  </p>
                  <div className="flex flex-wrap gap-1.5 pt-1">
                    {severityFactors.map((f, idx) => (
                      <span
                        key={idx}
                        className="inline-flex items-center gap-1 rounded-md border border-slate-200 bg-slate-50 px-2 py-0.5 text-[11px] text-slate-600"
                      >
                        {f.label}
                        <strong className="font-mono-num text-slate-900">
                          +{f.points}
                        </strong>
                      </span>
                    ))}
                  </div>
                </div>
              </div>

              {/* Card 2: AI Recommendation Callout */}
              {aiRecommendation && (
                <div
                  className={`rounded-xl border p-4 space-y-2 ${
                    aiRecommendation.tone === "amber"
                      ? "border-amber-200 bg-amber-50 text-amber-950"
                      : "border-emerald-200 bg-emerald-50 text-emerald-950"
                  }`}
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="inline-flex items-center gap-1.5 text-xs font-semibold">
                      {aiRecommendation.tone === "amber" ? (
                        <ShieldAlert className="h-4 w-4 text-amber-700" />
                      ) : (
                        <Sparkles className="h-4 w-4 text-emerald-700" />
                      )}
                      {aiRecommendation.headline}
                    </span>
                    <button
                      type="button"
                      onClick={() => {
                        setDecision(aiRecommendation.recommendedAction);
                        setReworkMinutes(aiRecommendation.recommendedMinutes);
                      }}
                      className={`rounded-md border px-2 py-0.5 text-[11px] font-semibold cursor-pointer t-press t-focus ${
                        aiRecommendation.tone === "amber"
                          ? "border-amber-300 bg-white/80 text-amber-900 hover:bg-white"
                          : "border-emerald-300 bg-white/80 text-emerald-900 hover:bg-white"
                      }`}
                    >
                      Apply
                    </button>
                  </div>
                  <p className="text-xs leading-relaxed opacity-90">
                    {aiRecommendation.body}
                  </p>
                </div>
              )}

              {/* Card 3: Staged Write-Back Disposition Card */}
              <form
                onSubmit={handleSaveDisposition}
                className="rounded-xl border border-slate-200 bg-white p-4 space-y-3.5"
              >
                <div className="flex items-center justify-between gap-2">
                  <h3 className="text-sm font-semibold text-slate-900">
                    Disposition write-back
                  </h3>
                  <span
                    title="Staged for SAP QM write-back"
                    aria-label="Staged for SAP QM write-back"
                    className="rounded-full border border-indigo-200 bg-indigo-50 px-2.5 py-0.5 text-[10px] font-semibold uppercase tracking-wider text-indigo-700"
                  >
                    Staged · SAP QM
                  </span>
                </div>

                {error && (
                  <div className="rounded-lg border border-rose-200 bg-rose-50 px-3 py-2 text-xs font-medium text-rose-700 t-drawer-in">
                    {error}
                  </div>
                )}

                {/* 3 Disposition Options */}
                <div className="grid grid-cols-3 gap-2">
                  <button
                    type="button"
                    aria-pressed={decision === "SCRAP"}
                    onClick={() => handleDecisionChange("SCRAP")}
                    className={`rounded-lg border p-2.5 text-left cursor-pointer t-press t-focus ${
                      decision === "SCRAP"
                        ? "border-rose-300 bg-rose-50 text-rose-900 ring-1 ring-rose-300"
                        : "border-slate-200 bg-white text-slate-700 hover:bg-slate-50"
                    }`}
                  >
                    <p className="text-xs font-semibold">Scrap</p>
                    <p className="text-[10px] opacity-75">Write off mat.</p>
                  </button>
                  <button
                    type="button"
                    aria-pressed={decision === "REWORK"}
                    onClick={() => handleDecisionChange("REWORK")}
                    className={`rounded-lg border p-2.5 text-left cursor-pointer t-press t-focus ${
                      decision === "REWORK"
                        ? "border-amber-300 bg-amber-50 text-amber-950 ring-1 ring-amber-300"
                        : "border-slate-200 bg-white text-slate-700 hover:bg-slate-50"
                    }`}
                  >
                    <p className="text-xs font-semibold">Rework</p>
                    <p className="text-[10px] opacity-75">Salvage labor</p>
                  </button>
                  <button
                    type="button"
                    aria-pressed={decision === "USE_AS_IS"}
                    onClick={() => handleDecisionChange("USE_AS_IS")}
                    className={`rounded-lg border p-2.5 text-left cursor-pointer t-press t-focus ${
                      decision === "USE_AS_IS"
                        ? "border-emerald-300 bg-emerald-50 text-emerald-900 ring-1 ring-emerald-300"
                        : "border-slate-200 bg-white text-slate-700 hover:bg-slate-50"
                    }`}
                  >
                    <p className="text-xs font-semibold">Use-As-Is</p>
                    <p className="text-[10px] opacity-75">Concession</p>
                  </button>
                </div>

                <div className="grid grid-cols-2 gap-2.5">
                  <div>
                    <label className="block text-[11px] font-medium text-slate-600 mb-1">
                      Approving Lead
                    </label>
                    <input
                      type="text"
                      required
                      value={leadName}
                      onChange={(e) => setLeadName(e.target.value)}
                      className="w-full rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs text-slate-900 focus:border-[var(--brand,#D97706)] focus:outline-none"
                    />
                  </div>
                  <div>
                    <label className="block text-[11px] font-medium text-slate-600 mb-1">
                      Labor (min)
                    </label>
                    <input
                      type="number"
                      min={0}
                      max={10000}
                      value={reworkMinutes}
                      onChange={(e) =>
                        setReworkMinutes(Math.max(0, Number(e.target.value) || 0))
                      }
                      className="w-full rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 font-mono-num text-xs font-semibold text-slate-900 focus:border-[var(--brand,#D97706)] focus:outline-none"
                    />
                  </div>
                </div>

                <div>
                  <label className="block text-[11px] font-medium text-slate-600 mb-1">
                    Containment &amp; MRB Notes
                  </label>
                  <textarea
                    rows={2}
                    value={dispositionNotes}
                    onChange={(e) => setDispositionNotes(e.target.value)}
                    placeholder="Containment steps, rework routing, or sign-off notes…"
                    className="w-full rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs text-slate-900 placeholder:text-slate-400 focus:border-[var(--brand,#D97706)] focus:outline-none"
                  />
                </div>

                {/* Live Cost Impact Summary */}
                {liveCostPreview && (
                  <div className="rounded-lg border border-slate-200 bg-slate-50 p-3 space-y-2">
                    <div className="grid grid-cols-3 gap-2 text-xs">
                      <div>
                        <p className="text-[10px] font-semibold uppercase text-slate-500">
                          Material
                        </p>
                        <p className="font-mono-num font-bold text-rose-700">
                          {formatCurrency(liveCostPreview.scrapMaterialCost)}
                        </p>
                      </div>
                      <div>
                        <p className="text-[10px] font-semibold uppercase text-slate-500">
                          Labor
                        </p>
                        <p className="font-mono-num font-bold text-amber-700">
                          {formatCurrency(liveCostPreview.reworkLaborCost)}
                        </p>
                      </div>
                      <div>
                        <p className="text-[10px] font-semibold uppercase text-slate-500">
                          Total CoQ
                        </p>
                        <p
                          key={liveCostPreview.totalCostImpact}
                          className="inline-block font-mono-num font-bold text-slate-900 t-score-pop"
                        >
                          {formatCurrency(liveCostPreview.totalCostImpact)}
                        </p>
                      </div>
                    </div>
                    <p className="font-mono-num text-[10px] text-slate-500 border-t border-slate-200 pt-1.5">
                      {liveCostPreview.formulaSummary}
                    </p>
                  </div>
                )}

                {selectedDefect.dispositionAt && (
                  <p className="inline-flex items-center gap-1 text-[11px] text-slate-500">
                    <Clock className="h-3 w-3" />
                    Last synced {formatShortDate(selectedDefect.dispositionAt)}
                  </p>
                )}

                {/* Paired Footer Actions */}
                <div className="flex items-center gap-2 pt-1">
                  <button
                    type="button"
                    onClick={() => resetFormForDefect(selectedDefect)}
                    className="inline-flex items-center justify-center gap-1 rounded-lg border border-slate-200 bg-white px-3.5 py-2.5 text-xs font-semibold text-slate-700 hover:bg-slate-50 cursor-pointer t-press t-focus"
                  >
                    <RotateCcw className="h-3.5 w-3.5" />
                    Reset
                  </button>
                  <button
                    type="submit"
                    disabled={saving}
                    className="flex-1 rounded-lg bg-[var(--brand,#D97706)] px-4 py-2.5 text-xs font-semibold text-white hover:bg-[var(--brand-hover,#B45309)] disabled:opacity-50 shadow-xs cursor-pointer t-press t-focus"
                  >
                    {saving ? "Writing back to SAP QM…" : "Approve disposition"}
                  </button>
                </div>
              </form>

              {/* Card 4: Immutable Audit Trail */}
              <div className="rounded-xl border border-slate-200 bg-white p-4">
                <div className="flex items-center justify-between mb-3">
                  <h3 className="micro-label">
                    Immutable Audit Trail
                  </h3>
                  <span className="font-mono-num text-[11px] text-slate-400">
                    {auditTrail.length} events
                  </span>
                </div>

                {auditTrail.length === 0 ? (
                  <p className="text-xs text-slate-500">
                    No audit events recorded yet.
                  </p>
                ) : (
                  <ol className="relative space-y-3 before:absolute before:left-[5px] before:top-2 before:bottom-2 before:w-px before:bg-slate-200">
                    {auditTrail.map((ev, idx) => {
                      const prov = getAuditProvenance(ev.eventType);
                      const isLatest = idx === auditTrail.length - 1;
                      return (
                        <li key={ev.id} className="relative pl-5">
                          <span
                            className={`absolute left-0 top-1.5 h-[11px] w-[11px] rounded-full border-2 border-white ${prov.dotClass} ${
                              isLatest ? "ring-4 ring-[var(--brand-soft,#FEF3C7)]" : ""
                            }`}
                          />
                          <div className="flex flex-wrap items-center justify-between gap-1.5">
                            <span
                              className={`rounded-full border px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wide ${prov.pillClass}`}
                            >
                              {prov.tag}
                            </span>
                            <span className="font-mono-num text-[10px] text-slate-400">
                              {formatShortDate(ev.createdAt)}
                            </span>
                          </div>
                          <p className="mt-1 text-xs font-medium text-slate-800">
                            {ev.actor}
                          </p>
                          <p className="text-[11px] leading-relaxed text-slate-500">
                            {ev.summary}
                          </p>
                        </li>
                      );
                    })}
                  </ol>
                )}
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
