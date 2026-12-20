"use client";

import React, { useCallback, useEffect, useMemo, useState } from "react";
import { useSearchParams } from "next/navigation";
import Link from "next/link";
import {
  Search,
  Trash2,
  Wrench,
  CheckCircle2,
  Camera,
  BellRing,
  Calculator,
  Clock,
  RefreshCw,
  AlertOctagon,
  SlidersHorizontal,
  ShieldCheck,
  FileText,
  Gauge,
  Webhook,
  CheckCheck,
  ClipboardList,
  ArrowUpRight,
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
  { id: "ALL", label: "All Defects" },
  { id: "SCRAP", label: "Scrap" },
  { id: "REWORK", label: "Rework" },
  { id: "USE_AS_IS", label: "Use-As-Is" },
];

function getAuditStepMeta(eventType: string): {
  label: string;
  icon: React.ComponentType<{ className?: string }>;
  nodeClass: string;
  badgeClass: string;
} {
  switch (eventType) {
    case "LOGGED":
      return {
        label: "LOGGED",
        icon: FileText,
        nodeClass: "border-sky-500/50 bg-sky-500/15 text-sky-300",
        badgeClass: "border-sky-500/30 bg-sky-500/10 text-sky-300",
      };
    case "SCORED":
      return {
        label: "SCORED",
        icon: Gauge,
        nodeClass: "border-amber-500/50 bg-amber-500/15 text-amber-300",
        badgeClass: "border-amber-500/30 bg-amber-500/10 text-amber-300",
      };
    case "SMS_DISPATCHED":
      return {
        label: "SMS DISPATCHED",
        icon: BellRing,
        nodeClass: "border-rose-500/50 bg-rose-500/15 text-rose-300",
        badgeClass: "border-rose-500/30 bg-rose-500/10 text-rose-300",
      };
    case "SMS_ACKNOWLEDGED":
      return {
        label: "SMS ACKNOWLEDGED",
        icon: CheckCheck,
        nodeClass: "border-emerald-500/50 bg-emerald-500/15 text-emerald-300",
        badgeClass: "border-emerald-500/30 bg-emerald-500/10 text-emerald-300",
      };
    case "ERP_SYNCED":
      return {
        label: "ERP SYNCED",
        icon: Webhook,
        nodeClass: "border-violet-500/50 bg-violet-500/15 text-violet-300",
        badgeClass: "border-violet-500/30 bg-violet-500/10 text-violet-300",
      };
    case "DISPOSITIONED":
      return {
        label: "DISPOSITIONED",
        icon: ShieldCheck,
        nodeClass: "border-emerald-500/50 bg-emerald-500/15 text-emerald-300",
        badgeClass: "border-emerald-500/30 bg-emerald-500/10 text-emerald-300",
      };
    default:
      return {
        label: eventType.replace(/_/g, " "),
        icon: ClipboardList,
        nodeClass: "border-slate-600 bg-slate-800 text-slate-300",
        badgeClass: "border-slate-700 bg-slate-800/80 text-slate-300",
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

  // Sync disposition editor whenever selected defect changes
  useEffect(() => {
    if (!selectedDefect) return;
    setError(null);
    if (selectedDefect.dispositionStatus !== "PENDING") {
      setDecision(selectedDefect.dispositionStatus);
      setLeadName(
        selectedDefect.dispositionBy ||
          `${selectedDefect.workCenter.shiftLeadName} (Shift Lead)`
      );
      setReworkMinutes(selectedDefect.reworkMinutes);
      setDispositionNotes(selectedDefect.dispositionNotes || "");
    } else {
      const defaultDecision =
        selectedDefect.defectType === "STRUCTURAL_CRACK"
          ? "SCRAP"
          : selectedDefect.defectType === "COSMETIC"
            ? "USE_AS_IS"
            : "REWORK";
      setDecision(defaultDecision);
      setLeadName(`${selectedDefect.workCenter.shiftLeadName} (Shift Lead)`);
      setReworkMinutes(
        defaultDecision === "REWORK"
          ? selectedDefect.part.standardReworkMinutes *
              selectedDefect.quantityAffected
          : defaultDecision === "SCRAP"
            ? 15
            : 0
      );
      setDispositionNotes("");
    }
  }, [selectedDefect]);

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
        `${selectedDefect.ticketNumber} marked as ${decision.replace(/_/g, "-")} (${formatCurrency(json.costImpact.totalCostImpact)} CoQ impact).`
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
    let critical = 0;
    let totalCoq = 0;
    let exposure = 0;
    for (const d of defects) {
      if (d.severity === "CRITICAL") critical++;
      totalCoq += d.totalCostImpact;
      if (d.dispositionStatus === "PENDING") {
        exposure += d.quantityAffected * d.part.unitMaterialCost;
      }
    }
    return { count: defects.length, critical, totalCoq, exposure };
  }, [defects]);

  const auditTrail = selectedDefect?.auditEvents ?? [];

  return (
    <div className="space-y-5 text-slate-100">
      {/* Header */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <p className="text-[11px] font-bold uppercase tracking-[0.16em] text-amber-400">
            Material Review Board (MRB)
          </p>
          <h1 className="mt-1 text-2xl font-bold tracking-tight text-white">
            Shift Lead Disposition Workbench
          </h1>
          <p className="mt-1 text-sm text-slate-400">
            Triage non-conformances, assign Scrap / Rework / Use-As-Is dispositions, calculate Material + Labor P&amp;L impact, and verify the immutable NCR audit trail.
          </p>
        </div>
        <div className="flex items-center gap-2">
          <Link
            href="/alerts"
            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-800 bg-[#0E1524] px-3.5 py-2 text-xs font-semibold text-slate-300 hover:border-slate-700 hover:text-white transition-colors"
          >
            SMS &amp; ERP Hub
          </Link>
          <Link
            href="/"
            className="inline-flex items-center gap-1.5 rounded-lg border border-amber-500/30 bg-amber-500/10 px-3.5 py-2 text-xs font-semibold text-amber-300 hover:bg-amber-500/20 transition-colors"
          >
            View CoQ Rollup
            <ArrowUpRight className="h-3.5 w-3.5" />
          </Link>
        </div>
      </div>

      {toast && (
        <div className="flex items-center justify-between rounded-xl border border-emerald-500/40 bg-emerald-500/10 px-4 py-3 text-sm font-medium text-emerald-200">
          <span className="flex items-center gap-2">
            <CheckCircle2 className="h-4 w-4 text-emerald-400 shrink-0" />
            {toast}
          </span>
          <button
            type="button"
            onClick={() => setToast(null)}
            className="text-xs font-bold text-emerald-300 hover:text-emerald-100"
          >
            Dismiss
          </button>
        </div>
      )}

      {/* Filter & Status Bar */}
      <div className="flex flex-col gap-3 rounded-xl border border-slate-800 bg-[#0E1524] p-3.5 lg:flex-row lg:items-center lg:justify-between">
        <div className="flex flex-wrap items-center gap-1.5">
          {STATUS_TABS.map((tab) => (
            <button
              key={tab.id}
              type="button"
              onClick={() => setStatusFilter(tab.id)}
              className={`rounded-lg px-3 py-1.5 text-xs font-semibold transition-colors ${
                statusFilter === tab.id
                  ? "bg-amber-500 text-slate-950 shadow-xs"
                  : "bg-[#070B14] text-slate-400 border border-slate-800 hover:border-slate-700 hover:text-slate-200"
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div className="relative flex-1 sm:w-64 sm:flex-none">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-slate-500" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search ticket, part, lot…"
              className="w-full rounded-lg border border-slate-800 bg-[#070B14] py-1.5 pl-8 pr-3 text-xs text-slate-100 placeholder:text-slate-500 focus:border-amber-500/60 focus:outline-none"
            />
          </div>

          <div className="inline-flex items-center gap-1.5 rounded-lg border border-slate-800 bg-[#070B14] px-2.5 py-1.5">
            <SlidersHorizontal className="h-3.5 w-3.5 text-slate-500" />
            <select
              aria-label="Filter severity"
              value={severityFilter}
              onChange={(e) => setSeverityFilter(e.target.value)}
              className="bg-transparent text-xs font-medium text-slate-200 focus:outline-none"
            >
              <option value="ALL" className="bg-[#0E1524]">
                All Severities
              </option>
              <option value="CRITICAL" className="bg-[#0E1524]">
                Critical
              </option>
              <option value="MAJOR" className="bg-[#0E1524]">
                Major
              </option>
              <option value="MINOR" className="bg-[#0E1524]">
                Minor
              </option>
            </select>
          </div>

          <button
            type="button"
            onClick={loadDefects}
            aria-label="Refresh MRB queue"
            className="inline-flex items-center gap-1 rounded-lg border border-slate-800 bg-[#070B14] px-2.5 py-1.5 text-xs font-semibold text-slate-300 hover:border-slate-700 hover:text-white transition-colors"
          >
            <RefreshCw className={`h-3.5 w-3.5 ${loading ? "animate-spin" : ""}`} />
          </button>
        </div>
      </div>

      {/* Summary Strip */}
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
        <div className="rounded-xl border border-slate-800 bg-[#0E1524] px-4 py-3">
          <p className="text-[11px] font-semibold uppercase tracking-wider text-slate-400">
            Matching Items
          </p>
          <p className="mt-1 font-mono-num text-xl font-bold text-slate-100">
            {queueSummary.count}
          </p>
        </div>
        <div className="rounded-xl border border-slate-800 bg-[#0E1524] px-4 py-3">
          <p className="text-[11px] font-semibold uppercase tracking-wider text-slate-400">
            Critical in View
          </p>
          <p className="mt-1 font-mono-num text-xl font-bold text-rose-400">
            {queueSummary.critical}
          </p>
        </div>
        <div className="rounded-xl border border-slate-800 bg-[#0E1524] px-4 py-3">
          <p className="text-[11px] font-semibold uppercase tracking-wider text-slate-400">
            Pending Material At Risk
          </p>
          <p className="mt-1 font-mono-num text-xl font-bold text-amber-400">
            {formatCurrency(queueSummary.exposure)}
          </p>
        </div>
        <div className="rounded-xl border border-slate-800 bg-[#0E1524] px-4 py-3">
          <p className="text-[11px] font-semibold uppercase tracking-wider text-slate-400">
            Realized CoQ (In View)
          </p>
          <p className="mt-1 font-mono-num text-xl font-bold text-sky-400">
            {formatCurrency(queueSummary.totalCoq)}
          </p>
        </div>
      </div>

      {/* Split Master-Detail Workbench */}
      <div className="grid gap-6 lg:grid-cols-12 items-start">
        {/* Left Queue List */}
        <div className="lg:col-span-5 rounded-xl border border-slate-800 bg-[#0E1524] overflow-hidden">
          <div className="border-b border-slate-800 px-4 py-3 flex items-center justify-between bg-[#070B14]/70">
            <span className="text-xs font-bold uppercase tracking-wider text-slate-300">
              Non-Conformance Queue ({defects.length})
            </span>
            <span className="text-[11px] text-slate-500">Newest first</span>
          </div>

          <div className="divide-y divide-slate-800/80 max-h-[840px] overflow-y-auto">
            {loading && defects.length === 0 ? (
              <div className="p-8 text-center text-xs text-slate-400">
                Loading MRB queue…
              </div>
            ) : defects.length === 0 ? (
              <div className="p-8 text-center space-y-2">
                <CheckCircle2 className="mx-auto h-8 w-8 text-emerald-400" />
                <p className="text-sm font-semibold text-slate-200">
                  No defects in this view
                </p>
                <p className="text-xs text-slate-400">
                  Try switching tabs to &ldquo;All Defects&rdquo; or clearing search filters.
                </p>
              </div>
            ) : (
              defects.map((item) => {
                const isSelected = item.id === selectedId;
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => setSelectedId(item.id)}
                    className={`w-full text-left px-4 py-3.5 transition-colors border-l-2 ${
                      isSelected
                        ? "border-l-amber-400 bg-slate-800/75 text-white"
                        : "border-l-transparent hover:bg-slate-800/35 text-slate-200"
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <div className="flex items-center gap-2">
                        <span className="font-mono-num text-xs font-bold text-slate-100">
                          {item.ticketNumber}
                        </span>
                        <SeverityBadge
                          severity={item.severity}
                          score={item.severityScore}
                        />
                      </div>
                      <DispositionBadge status={item.dispositionStatus} />
                    </div>

                    <div className="mt-2 flex items-center justify-between gap-2">
                      <p className="text-xs font-semibold truncate text-slate-200">
                        {item.part.partNumber} — {item.part.name}
                      </p>
                      <span className="font-mono-num text-xs font-bold shrink-0 text-amber-300">
                        ×{item.quantityAffected}
                      </span>
                    </div>

                    <div className="mt-1.5 flex flex-wrap items-center justify-between gap-2 text-[11px] text-slate-400">
                      <span>
                        {item.workCenter.code} • {getShiftLabel(item.shift)} •{" "}
                        {getDefectTypeLabel(item.defectType)}
                      </span>
                      <span className="flex items-center gap-1.5">
                        {item.lineStopRequired && (
                          <span className="rounded bg-rose-500/20 px-1.5 py-0.5 text-[10px] font-bold text-rose-300">
                            STOP
                          </span>
                        )}
                        {item.photoUrl && <Camera className="h-3 w-3 text-slate-400" />}
                        {item.smsAlerts.length > 0 && (
                          <BellRing className="h-3 w-3 text-rose-400" />
                        )}
                        {item.totalCostImpact > 0 && (
                          <span className="font-mono-num font-bold text-rose-300">
                            {formatCurrency(item.totalCostImpact)}
                          </span>
                        )}
                      </span>
                    </div>
                  </button>
                );
              })
            )}
          </div>
        </div>

        {/* Right Detail, Disposition Form & Immutable Audit Trail */}
        <div className="lg:col-span-7 space-y-5">
          {!selectedDefect ? (
            <div className="rounded-xl border border-slate-800 bg-[#0E1524] p-12 text-center text-sm text-slate-400">
              Select a non-conformance record from the queue to review evidence, assign disposition, and inspect its audit trail.
            </div>
          ) : (
            <div className="rounded-xl border border-slate-800 bg-[#0E1524] overflow-hidden">
              {/* Record Header */}
              <div className="border-b border-slate-800 bg-[#070B14]/80 px-5 py-4 flex flex-wrap items-start justify-between gap-3">
                <div>
                  <div className="flex flex-wrap items-center gap-2">
                    <h2 className="font-mono-num text-lg font-bold text-white">
                      {selectedDefect.ticketNumber}
                    </h2>
                    <SeverityBadge
                      severity={selectedDefect.severity}
                      score={selectedDefect.severityScore}
                      size="md"
                    />
                    <DispositionBadge status={selectedDefect.dispositionStatus} />
                  </div>
                  <p className="mt-1.5 text-xs text-slate-400">
                    Logged {formatShortDate(selectedDefect.createdAt)} by{" "}
                    <strong className="text-slate-200">
                      {selectedDefect.operatorName}
                    </strong>{" "}
                    • {selectedDefect.workCenter.code} ({selectedDefect.workCenter.name}) •{" "}
                    {getShiftLabel(selectedDefect.shift)}
                  </p>
                </div>
                {selectedDefect.lineStopRequired && (
                  <span className="inline-flex items-center gap-1.5 rounded-lg border border-rose-500/50 bg-rose-500/20 px-2.5 py-1 text-xs font-bold text-rose-200">
                    <AlertOctagon className="h-3.5 w-3.5 text-rose-400" />
                    LINE STOP
                  </span>
                )}
              </div>

              <div className="p-5 space-y-5">
                {/* Part & Evidence Grid */}
                <div className="grid gap-4 md:grid-cols-12">
                  <div className="md:col-span-7 space-y-3">
                    <div className="grid grid-cols-2 gap-3 rounded-xl border border-slate-800 bg-[#070B14] p-3.5 text-xs">
                      <div>
                        <p className="text-slate-500">Part Number</p>
                        <p className="font-mono-num font-bold text-slate-100">
                          {selectedDefect.part.partNumber}
                        </p>
                        <p className="text-slate-400">{selectedDefect.part.name}</p>
                      </div>
                      <div>
                        <p className="text-slate-500">Affected Qty / Lot</p>
                        <p className="font-mono-num font-bold text-slate-100">
                          {selectedDefect.quantityAffected} pcs
                        </p>
                        <p className="font-mono-num text-slate-400">
                          {selectedDefect.lotNumber}
                        </p>
                      </div>
                      <div>
                        <p className="text-slate-500">Unit Material Cost</p>
                        <p className="font-mono-num font-bold text-emerald-300">
                          {formatCurrency(selectedDefect.part.unitMaterialCost)}/pc
                        </p>
                      </div>
                      <div>
                        <p className="text-slate-500">Work Center Labor Rate</p>
                        <p className="font-mono-num font-bold text-amber-300">
                          {formatCurrency(selectedDefect.workCenter.hourlyLaborRate)}/hr
                        </p>
                      </div>
                    </div>

                    <div className="rounded-xl border border-slate-800 bg-[#070B14] p-3.5">
                      <div className="flex items-center justify-between gap-2 text-xs mb-1.5">
                        <span className="font-bold text-slate-100">
                          {getDefectTypeLabel(selectedDefect.defectType)}
                        </span>
                        {selectedDefect.measurementDeviation && (
                          <span className="rounded border border-amber-500/35 bg-amber-500/15 px-2 py-0.5 font-mono-num text-[11px] font-bold text-amber-300">
                            {selectedDefect.measurementDeviation}
                          </span>
                        )}
                      </div>
                      <p className="text-xs leading-relaxed text-slate-300">
                        {selectedDefect.notes}
                      </p>
                    </div>

                    {/* Severity Breakdown */}
                    <div className="rounded-xl border border-slate-800 bg-[#070B14] p-3">
                      <p className="text-[11px] font-bold uppercase tracking-wider text-slate-400 mb-2">
                        Severity Score Factors ({selectedDefect.severityScore}/100)
                      </p>
                      <div className="flex flex-wrap gap-1.5">
                        {severityFactors.map((f, i) => (
                          <span
                            key={i}
                            className="inline-flex items-center gap-1 rounded-md border border-slate-800 bg-[#0E1524] px-2 py-0.5 text-[11px] text-slate-300"
                          >
                            <span>{f.label}</span>
                            <strong className="font-mono-num text-amber-300">
                              +{f.points}
                            </strong>
                          </span>
                        ))}
                      </div>
                    </div>
                  </div>

                  {/* Photo Evidence */}
                  <div className="md:col-span-5">
                    <div className="h-full min-h-[200px] overflow-hidden rounded-xl border border-slate-800 bg-[#070B14] flex items-center justify-center p-2">
                      {selectedDefect.photoUrl ? (
                        // eslint-disable-next-line @next/next/no-img-element
                        <img
                          src={selectedDefect.photoUrl}
                          alt={`Evidence for ${selectedDefect.ticketNumber}`}
                          className="max-h-[280px] h-full w-full object-contain"
                        />
                      ) : (
                        <div className="flex h-full flex-col items-center justify-center p-6 text-center text-slate-500">
                          <Camera className="h-7 w-7 mb-2 opacity-60" />
                          <p className="text-xs font-medium">No photo attached</p>
                        </div>
                      )}
                    </div>
                  </div>
                </div>

                {/* Disposition Decision Form */}
                <form
                  onSubmit={handleSaveDisposition}
                  className="rounded-2xl border border-slate-700/80 bg-[#070B14]/90 p-4 space-y-4"
                >
                  <div className="flex items-center justify-between">
                    <h3 className="text-sm font-bold text-white">
                      Assign MRB Disposition
                    </h3>
                    {selectedDefect.dispositionAt && (
                      <span className="inline-flex items-center gap-1 text-[11px] text-slate-400">
                        <Clock className="h-3 w-3" />
                        Updated {formatShortDate(selectedDefect.dispositionAt)}
                      </span>
                    )}
                  </div>

                  {error && (
                    <div className="rounded-lg border border-rose-500/40 bg-rose-500/15 px-3 py-2 text-xs font-medium text-rose-200">
                      {error}
                    </div>
                  )}

                  {/* 3 Disposition Options */}
                  <div className="grid grid-cols-3 gap-2.5">
                    <button
                      type="button"
                      onClick={() => handleDecisionChange("SCRAP")}
                      className={`rounded-xl border p-3 text-left transition-all ${
                        decision === "SCRAP"
                          ? "border-rose-500 bg-rose-500/15 text-rose-200 ring-1 ring-rose-500/50"
                          : "border-slate-800 bg-[#0E1524] text-slate-300 hover:border-slate-700"
                      }`}
                    >
                      <Trash2
                        className={`h-4 w-4 mb-1.5 ${
                          decision === "SCRAP" ? "text-rose-400" : "text-slate-500"
                        }`}
                      />
                      <p className="text-xs font-bold">Scrap</p>
                      <p className="text-[11px] opacity-75">Write off material</p>
                    </button>

                    <button
                      type="button"
                      onClick={() => handleDecisionChange("REWORK")}
                      className={`rounded-xl border p-3 text-left transition-all ${
                        decision === "REWORK"
                          ? "border-amber-500 bg-amber-500/15 text-amber-200 ring-1 ring-amber-500/50"
                          : "border-slate-800 bg-[#0E1524] text-slate-300 hover:border-slate-700"
                      }`}
                    >
                      <Wrench
                        className={`h-4 w-4 mb-1.5 ${
                          decision === "REWORK" ? "text-amber-400" : "text-slate-500"
                        }`}
                      />
                      <p className="text-xs font-bold">Rework</p>
                      <p className="text-[11px] opacity-75">Salvage via labor</p>
                    </button>

                    <button
                      type="button"
                      onClick={() => handleDecisionChange("USE_AS_IS")}
                      className={`rounded-xl border p-3 text-left transition-all ${
                        decision === "USE_AS_IS"
                          ? "border-emerald-500 bg-emerald-500/15 text-emerald-200 ring-1 ring-emerald-500/50"
                          : "border-slate-800 bg-[#0E1524] text-slate-300 hover:border-slate-700"
                      }`}
                    >
                      <CheckCircle2
                        className={`h-4 w-4 mb-1.5 ${
                          decision === "USE_AS_IS"
                            ? "text-emerald-400"
                            : "text-slate-500"
                        }`}
                      />
                      <p className="text-xs font-bold">Use-As-Is</p>
                      <p className="text-[11px] opacity-75">MRB concession</p>
                    </button>
                  </div>

                  {/* Lead Name + Labor Minutes */}
                  <div className="grid gap-3 sm:grid-cols-2">
                    <div>
                      <label className="block text-xs font-semibold text-slate-300 mb-1">
                        Dispositioning Shift Lead / Engineer
                      </label>
                      <input
                        type="text"
                        required
                        value={leadName}
                        onChange={(e) => setLeadName(e.target.value)}
                        className="w-full rounded-lg border border-slate-800 bg-[#0E1524] px-3 py-2 text-xs font-medium text-slate-100 focus:border-amber-500/60 focus:outline-none"
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-semibold text-slate-300 mb-1">
                        {decision === "REWORK"
                          ? "Rework Labor Time (minutes)"
                          : decision === "SCRAP"
                            ? "Scrap Triage / Teardown (minutes)"
                            : "MRB Review Time (minutes)"}
                      </label>
                      <input
                        type="number"
                        min={0}
                        max={10000}
                        value={reworkMinutes}
                        onChange={(e) =>
                          setReworkMinutes(Math.max(0, Number(e.target.value) || 0))
                        }
                        className="w-full rounded-lg border border-slate-800 bg-[#0E1524] px-3 py-2 font-mono-num text-xs font-bold text-slate-100 focus:border-amber-500/60 focus:outline-none"
                      />
                    </div>
                  </div>

                  <div>
                    <label className="block text-xs font-semibold text-slate-300 mb-1">
                      MRB Disposition Rationale / Containment Instructions
                    </label>
                    <textarea
                      rows={2}
                      value={dispositionNotes}
                      onChange={(e) => setDispositionNotes(e.target.value)}
                      placeholder="Document containment verification, rework routing, or concession approval…"
                      className="w-full rounded-lg border border-slate-800 bg-[#0E1524] px-3 py-2 text-xs text-slate-100 placeholder:text-slate-500 focus:border-amber-500/60 focus:outline-none"
                    />
                  </div>

                  {/* Live Automatic Cost Impact Calculator */}
                  {liveCostPreview && (
                    <div className="rounded-xl border border-slate-800 bg-[#0E1524] p-4">
                      <div className="flex items-center gap-2 text-xs font-semibold text-amber-400 mb-2.5">
                        <Calculator className="h-4 w-4" />
                        Automatic Material + Labor CoQ Impact
                      </div>
                      <div className="grid grid-cols-3 gap-3 text-xs">
                        <div className="rounded-lg bg-[#070B14] p-2.5 border border-slate-800">
                          <p className="text-slate-400 text-[11px]">Material Cost</p>
                          <p className="mt-0.5 font-mono-num text-sm font-bold text-rose-400">
                            {formatCurrency(liveCostPreview.scrapMaterialCost)}
                          </p>
                        </div>
                        <div className="rounded-lg bg-[#070B14] p-2.5 border border-slate-800">
                          <p className="text-slate-400 text-[11px]">Labor Cost</p>
                          <p className="mt-0.5 font-mono-num text-sm font-bold text-amber-400">
                            {formatCurrency(liveCostPreview.reworkLaborCost)}
                          </p>
                        </div>
                        <div className="rounded-lg bg-[#070B14] p-2.5 border border-sky-500/30">
                          <p className="text-slate-300 text-[11px]">Total P&amp;L Hit</p>
                          <p className="mt-0.5 font-mono-num text-base font-bold text-white">
                            {formatCurrency(liveCostPreview.totalCostImpact)}
                          </p>
                        </div>
                      </div>
                      <p className="mt-2.5 font-mono-num text-[11px] text-slate-400">
                        Formula: {liveCostPreview.formulaSummary}
                      </p>
                    </div>
                  )}

                  <button
                    type="submit"
                    disabled={saving}
                    className="w-full rounded-xl bg-amber-500 px-4 py-3 text-sm font-bold text-slate-950 hover:bg-amber-400 disabled:opacity-50 transition-colors"
                  >
                    {saving
                      ? "Saving Disposition & Updating CoQ…"
                      : `Confirm ${decision.replace(/_/g, "-")} Disposition`}
                  </button>
                </form>

                {/* Immutable NCR Audit Trail */}
                <div className="rounded-2xl border border-slate-800 bg-[#070B14] p-4">
                  <div className="flex items-center justify-between gap-2 pb-3 border-b border-slate-800/80">
                    <div className="flex items-center gap-2">
                      <ShieldCheck className="h-4 w-4 text-emerald-400" />
                      <h3 className="text-xs font-bold uppercase tracking-wider text-slate-200">
                        Immutable NCR Audit Trail
                      </h3>
                    </div>
                    <span className="rounded-full border border-slate-700 bg-[#0E1524] px-2.5 py-0.5 font-mono-num text-[10px] font-semibold text-slate-400">
                      ISO 9001 / IATF 16949 • {auditTrail.length}{" "}
                      {auditTrail.length === 1 ? "event" : "events"}
                    </span>
                  </div>

                  {auditTrail.length === 0 ? (
                    <div className="py-6 text-center text-xs text-slate-500">
                      No audit trail events recorded yet for {selectedDefect.ticketNumber}.
                    </div>
                  ) : (
                    <ol className="mt-4 relative space-y-4 before:absolute before:left-[13px] before:top-2 before:bottom-2 before:w-px before:bg-slate-800">
                      {auditTrail.map((ev) => {
                        const meta = getAuditStepMeta(ev.eventType);
                        const StepIcon = meta.icon;
                        return (
                          <li key={ev.id} className="relative pl-9">
                            <span
                              className={`absolute left-0 top-0.5 flex h-7 w-7 items-center justify-center rounded-full border ${meta.nodeClass}`}
                            >
                              <StepIcon className="h-3.5 w-3.5" />
                            </span>
                            <div className="rounded-xl border border-slate-800/90 bg-[#0E1524] px-3.5 py-2.5">
                              <div className="flex flex-wrap items-center justify-between gap-2">
                                <div className="flex flex-wrap items-center gap-2">
                                  <span
                                    className={`rounded border px-1.5 py-0.5 font-mono-num text-[10px] font-bold uppercase tracking-wide ${meta.badgeClass}`}
                                  >
                                    {meta.label}
                                  </span>
                                  <span className="text-xs font-semibold text-slate-200">
                                    {ev.actor}
                                  </span>
                                </div>
                                <span className="font-mono-num text-[11px] text-slate-500">
                                  {formatShortDate(ev.createdAt)}
                                </span>
                              </div>
                              <p className="mt-1 text-xs leading-relaxed text-slate-400">
                                {ev.summary}
                              </p>
                            </div>
                          </li>
                        );
                      })}
                    </ol>
                  )}
                </div>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
