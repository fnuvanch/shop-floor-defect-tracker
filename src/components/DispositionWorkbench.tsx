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
}

const STATUS_TABS: Array<{ id: string; label: string }> = [
  { id: "PENDING", label: "Pending MRB" },
  { id: "ALL", label: "All Defects" },
  { id: "SCRAP", label: "Scrap" },
  { id: "REWORK", label: "Rework" },
  { id: "USE_AS_IS", label: "Use-As-Is" },
];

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
      // Suggest sensible default based on defect type & severity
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

  return (
    <div className="space-y-5">
      {/* Header */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <p className="text-xs font-semibold uppercase tracking-wider text-slate-500">
            Material Review Board (MRB)
          </p>
          <h1 className="mt-0.5 text-2xl font-bold tracking-tight text-slate-900">
            Shift Lead Disposition Workbench
          </h1>
          <p className="mt-1 text-sm text-slate-600">
            Review shop-floor defects, assign Scrap / Rework / Use-As-Is dispositions, and automatically calculate Material + Labor P&amp;L cost impact.
          </p>
        </div>
        <div className="flex items-center gap-2">
          <Link
            href="/"
            className="rounded-lg border border-slate-200 bg-white px-3.5 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50"
          >
            View CoQ Rollup →
          </Link>
        </div>
      </div>

      {toast && (
        <div className="flex items-center justify-between rounded-xl border border-emerald-300 bg-emerald-50 px-4 py-3 text-sm font-medium text-emerald-800">
          <span className="flex items-center gap-2">
            <CheckCircle2 className="h-4 w-4 text-emerald-600" />
            {toast}
          </span>
          <button
            type="button"
            onClick={() => setToast(null)}
            className="text-xs font-bold text-emerald-700 hover:underline"
          >
            Dismiss
          </button>
        </div>
      )}

      {/* Filter & Status Bar */}
      <div className="flex flex-col gap-3 rounded-xl border border-slate-200 bg-white p-3.5 shadow-xs lg:flex-row lg:items-center lg:justify-between">
        <div className="flex flex-wrap items-center gap-1.5">
          {STATUS_TABS.map((tab) => (
            <button
              key={tab.id}
              type="button"
              onClick={() => setStatusFilter(tab.id)}
              className={`rounded-lg px-3 py-1.5 text-xs font-semibold transition-colors ${
                statusFilter === tab.id
                  ? "bg-slate-900 text-white"
                  : "bg-slate-100 text-slate-600 hover:bg-slate-200"
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div className="relative flex-1 sm:w-64 sm:flex-none">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-slate-400" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search ticket, part, lot…"
              className="w-full rounded-lg border border-slate-200 bg-slate-50 py-1.5 pl-8 pr-3 text-xs text-slate-900 focus:border-slate-900 focus:bg-white focus:outline-none"
            />
          </div>

          <div className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-2.5 py-1.5">
            <SlidersHorizontal className="h-3.5 w-3.5 text-slate-400" />
            <select
              aria-label="Filter severity"
              value={severityFilter}
              onChange={(e) => setSeverityFilter(e.target.value)}
              className="bg-transparent text-xs font-medium text-slate-700 focus:outline-none"
            >
              <option value="ALL">All Severities</option>
              <option value="CRITICAL">Critical</option>
              <option value="MAJOR">Major</option>
              <option value="MINOR">Minor</option>
            </select>
          </div>

          <button
            type="button"
            onClick={loadDefects}
            className="inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50"
          >
            <RefreshCw className={`h-3.5 w-3.5 ${loading ? "animate-spin" : ""}`} />
          </button>
        </div>
      </div>

      {/* Summary Strip */}
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
        <div className="rounded-xl border border-slate-200 bg-white px-4 py-3">
          <p className="text-[11px] font-semibold uppercase text-slate-500">
            Matching Items
          </p>
          <p className="mt-0.5 font-mono-num text-xl font-bold text-slate-900">
            {queueSummary.count}
          </p>
        </div>
        <div className="rounded-xl border border-slate-200 bg-white px-4 py-3">
          <p className="text-[11px] font-semibold uppercase text-slate-500">
            Critical in View
          </p>
          <p className="mt-0.5 font-mono-num text-xl font-bold text-red-600">
            {queueSummary.critical}
          </p>
        </div>
        <div className="rounded-xl border border-slate-200 bg-white px-4 py-3">
          <p className="text-[11px] font-semibold uppercase text-slate-500">
            Pending Material At Risk
          </p>
          <p className="mt-0.5 font-mono-num text-xl font-bold text-amber-700">
            {formatCurrency(queueSummary.exposure)}
          </p>
        </div>
        <div className="rounded-xl border border-slate-200 bg-white px-4 py-3">
          <p className="text-[11px] font-semibold uppercase text-slate-500">
            Realized CoQ (In View)
          </p>
          <p className="mt-0.5 font-mono-num text-xl font-bold text-slate-900">
            {formatCurrency(queueSummary.totalCoq)}
          </p>
        </div>
      </div>

      {/* Split Master-Detail Workbench */}
      <div className="grid gap-6 lg:grid-cols-12 items-start">
        {/* Left Queue List */}
        <div className="lg:col-span-5 rounded-xl border border-slate-200 bg-white shadow-xs overflow-hidden">
          <div className="border-b border-slate-100 px-4 py-3 flex items-center justify-between bg-slate-50/70">
            <span className="text-xs font-bold uppercase tracking-wider text-slate-600">
              Non-Conformance Queue ({defects.length})
            </span>
            <span className="text-[11px] text-slate-500">Newest first</span>
          </div>

          <div className="divide-y divide-slate-100 max-h-[720px] overflow-y-auto">
            {loading && defects.length === 0 ? (
              <div className="p-8 text-center text-xs text-slate-500">
                Loading MRB queue…
              </div>
            ) : defects.length === 0 ? (
              <div className="p-8 text-center space-y-2">
                <CheckCircle2 className="mx-auto h-8 w-8 text-emerald-500" />
                <p className="text-sm font-semibold text-slate-800">
                  No defects in this view
                </p>
                <p className="text-xs text-slate-500">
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
                    className={`w-full text-left px-4 py-3.5 transition-colors ${
                      isSelected
                        ? "bg-slate-900 text-white"
                        : "hover:bg-slate-50 text-slate-900"
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <div className="flex items-center gap-2">
                        <span className="font-mono-num text-xs font-bold">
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
                      <p
                        className={`text-xs font-semibold truncate ${
                          isSelected ? "text-slate-100" : "text-slate-800"
                        }`}
                      >
                        {item.part.partNumber} — {item.part.name}
                      </p>
                      <span
                        className={`font-mono-num text-xs font-bold shrink-0 ${
                          isSelected ? "text-amber-300" : "text-slate-700"
                        }`}
                      >
                        ×{item.quantityAffected}
                      </span>
                    </div>

                    <div
                      className={`mt-1.5 flex flex-wrap items-center justify-between gap-2 text-[11px] ${
                        isSelected ? "text-slate-400" : "text-slate-500"
                      }`}
                    >
                      <span>
                        {item.workCenter.code} • {getShiftLabel(item.shift)} •{" "}
                        {getDefectTypeLabel(item.defectType)}
                      </span>
                      <span className="flex items-center gap-1.5">
                        {item.photoUrl && <Camera className="h-3 w-3" />}
                        {item.smsAlerts.length > 0 && (
                          <BellRing className="h-3 w-3 text-red-400" />
                        )}
                        {item.totalCostImpact > 0 && (
                          <span
                            className={`font-mono-num font-bold ${
                              isSelected ? "text-rose-300" : "text-rose-600"
                            }`}
                          >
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

        {/* Right Detail & Disposition Action Panel */}
        <div className="lg:col-span-7">
          {!selectedDefect ? (
            <div className="rounded-xl border border-slate-200 bg-white p-12 text-center text-sm text-slate-500">
              Select a non-conformance record from the queue to review evidence and assign disposition.
            </div>
          ) : (
            <div className="rounded-xl border border-slate-200 bg-white shadow-xs overflow-hidden">
              {/* Record Header */}
              <div className="border-b border-slate-200 bg-slate-50 px-5 py-4 flex flex-wrap items-start justify-between gap-3">
                <div>
                  <div className="flex flex-wrap items-center gap-2">
                    <h2 className="font-mono-num text-lg font-bold text-slate-900">
                      {selectedDefect.ticketNumber}
                    </h2>
                    <SeverityBadge
                      severity={selectedDefect.severity}
                      score={selectedDefect.severityScore}
                      size="md"
                    />
                    <DispositionBadge status={selectedDefect.dispositionStatus} />
                  </div>
                  <p className="mt-1 text-xs text-slate-600">
                    Logged {formatShortDate(selectedDefect.createdAt)} by{" "}
                    <strong>{selectedDefect.operatorName}</strong> •{" "}
                    {selectedDefect.workCenter.code} ({selectedDefect.workCenter.name}) •{" "}
                    {getShiftLabel(selectedDefect.shift)}
                  </p>
                </div>
                {selectedDefect.lineStopRequired && (
                  <span className="inline-flex items-center gap-1 rounded-lg bg-red-600 px-2.5 py-1 text-xs font-bold text-white">
                    <AlertOctagon className="h-3.5 w-3.5" />
                    LINE STOP
                  </span>
                )}
              </div>

              <div className="p-5 space-y-5">
                {/* Part & Evidence Grid */}
                <div className="grid gap-4 md:grid-cols-12">
                  <div className="md:col-span-7 space-y-3">
                    <div className="grid grid-cols-2 gap-3 rounded-xl border border-slate-200 bg-slate-50/70 p-3.5 text-xs">
                      <div>
                        <p className="text-slate-500">Part Number</p>
                        <p className="font-mono-num font-bold text-slate-900">
                          {selectedDefect.part.partNumber}
                        </p>
                        <p className="text-slate-600">{selectedDefect.part.name}</p>
                      </div>
                      <div>
                        <p className="text-slate-500">Affected Qty / Lot</p>
                        <p className="font-mono-num font-bold text-slate-900">
                          {selectedDefect.quantityAffected} pcs
                        </p>
                        <p className="font-mono-num text-slate-600">
                          {selectedDefect.lotNumber}
                        </p>
                      </div>
                      <div>
                        <p className="text-slate-500">Unit Material Cost</p>
                        <p className="font-mono-num font-bold text-slate-900">
                          {formatCurrency(selectedDefect.part.unitMaterialCost)}/pc
                        </p>
                      </div>
                      <div>
                        <p className="text-slate-500">Work Center Labor Rate</p>
                        <p className="font-mono-num font-bold text-slate-900">
                          {formatCurrency(selectedDefect.workCenter.hourlyLaborRate)}/hr
                        </p>
                      </div>
                    </div>

                    <div className="rounded-xl border border-slate-200 p-3.5">
                      <div className="flex items-center justify-between text-xs mb-1">
                        <span className="font-bold text-slate-800">
                          {getDefectTypeLabel(selectedDefect.defectType)}
                        </span>
                        {selectedDefect.measurementDeviation && (
                          <span className="rounded bg-amber-100 px-2 py-0.5 font-mono-num text-[11px] font-bold text-amber-900">
                            {selectedDefect.measurementDeviation}
                          </span>
                        )}
                      </div>
                      <p className="text-xs leading-relaxed text-slate-700">
                        {selectedDefect.notes}
                      </p>
                    </div>

                    {/* Severity Breakdown */}
                    <div className="rounded-xl border border-slate-200 bg-slate-50/60 p-3">
                      <p className="text-[11px] font-bold uppercase tracking-wider text-slate-500 mb-1.5">
                        Severity Score Factors ({selectedDefect.severityScore}/100)
                      </p>
                      <div className="flex flex-wrap gap-1.5">
                        {severityFactors.map((f, i) => (
                          <span
                            key={i}
                            className="inline-flex items-center gap-1 rounded-md border border-slate-200 bg-white px-2 py-0.5 text-[11px] text-slate-700"
                          >
                            <span>{f.label}</span>
                            <strong className="font-mono-num text-slate-900">
                              +{f.points}
                            </strong>
                          </span>
                        ))}
                      </div>
                    </div>
                  </div>

                  {/* Photo Evidence */}
                  <div className="md:col-span-5">
                    <div className="h-full min-h-[190px] overflow-hidden rounded-xl border border-slate-200 bg-slate-900 flex flex-col justify-between">
                      {selectedDefect.photoUrl ? (
                        // eslint-disable-next-line @next/next/no-img-element
                        <img
                          src={selectedDefect.photoUrl}
                          alt={`Evidence for ${selectedDefect.ticketNumber}`}
                          className="h-full w-full object-cover"
                        />
                      ) : (
                        <div className="flex h-full flex-col items-center justify-center p-6 text-center text-slate-400">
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
                  className="rounded-2xl border-2 border-slate-200 bg-slate-50/80 p-4 space-y-4"
                >
                  <div className="flex items-center justify-between">
                    <h3 className="text-sm font-bold text-slate-900">
                      Assign MRB Disposition
                    </h3>
                    {selectedDefect.dispositionAt && (
                      <span className="inline-flex items-center gap-1 text-[11px] text-slate-500">
                        <Clock className="h-3 w-3" />
                        Last updated {formatShortDate(selectedDefect.dispositionAt)}
                      </span>
                    )}
                  </div>

                  {error && (
                    <div className="rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-xs font-medium text-red-700">
                      {error}
                    </div>
                  )}

                  {/* 3 Disposition Options */}
                  <div className="grid grid-cols-3 gap-2.5">
                    <button
                      type="button"
                      onClick={() => handleDecisionChange("SCRAP")}
                      className={`rounded-xl border-2 p-3 text-left transition-all ${
                        decision === "SCRAP"
                          ? "border-rose-600 bg-rose-50 text-rose-900 shadow-xs"
                          : "border-slate-200 bg-white text-slate-700 hover:border-slate-300"
                      }`}
                    >
                      <Trash2
                        className={`h-4 w-4 mb-1.5 ${
                          decision === "SCRAP" ? "text-rose-600" : "text-slate-400"
                        }`}
                      />
                      <p className="text-xs font-bold">Scrap</p>
                      <p className="text-[11px] opacity-80">Write off material</p>
                    </button>

                    <button
                      type="button"
                      onClick={() => handleDecisionChange("REWORK")}
                      className={`rounded-xl border-2 p-3 text-left transition-all ${
                        decision === "REWORK"
                          ? "border-amber-500 bg-amber-50 text-amber-950 shadow-xs"
                          : "border-slate-200 bg-white text-slate-700 hover:border-slate-300"
                      }`}
                    >
                      <Wrench
                        className={`h-4 w-4 mb-1.5 ${
                          decision === "REWORK" ? "text-amber-600" : "text-slate-400"
                        }`}
                      />
                      <p className="text-xs font-bold">Rework</p>
                      <p className="text-[11px] opacity-80">Salvage via labor</p>
                    </button>

                    <button
                      type="button"
                      onClick={() => handleDecisionChange("USE_AS_IS")}
                      className={`rounded-xl border-2 p-3 text-left transition-all ${
                        decision === "USE_AS_IS"
                          ? "border-emerald-600 bg-emerald-50 text-emerald-900 shadow-xs"
                          : "border-slate-200 bg-white text-slate-700 hover:border-slate-300"
                      }`}
                    >
                      <CheckCircle2
                        className={`h-4 w-4 mb-1.5 ${
                          decision === "USE_AS_IS"
                            ? "text-emerald-600"
                            : "text-slate-400"
                        }`}
                      />
                      <p className="text-xs font-bold">Use-As-Is</p>
                      <p className="text-[11px] opacity-80">MRB concession</p>
                    </button>
                  </div>

                  {/* Lead Name + Labor Minutes */}
                  <div className="grid gap-3 sm:grid-cols-2">
                    <div>
                      <label className="block text-xs font-semibold text-slate-700 mb-1">
                        Dispositioning Shift Lead / Engineer
                      </label>
                      <input
                        type="text"
                        required
                        value={leadName}
                        onChange={(e) => setLeadName(e.target.value)}
                        className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs font-medium text-slate-900 focus:border-slate-900 focus:outline-none"
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-semibold text-slate-700 mb-1">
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
                        className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 font-mono-num text-xs font-bold text-slate-900 focus:border-slate-900 focus:outline-none"
                      />
                    </div>
                  </div>

                  <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1">
                      MRB Disposition Rationale / Containment Instructions
                    </label>
                    <textarea
                      rows={2}
                      value={dispositionNotes}
                      onChange={(e) => setDispositionNotes(e.target.value)}
                      placeholder="Document containment verification, rework routing, or concession approval…"
                      className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs text-slate-900 focus:border-slate-900 focus:outline-none"
                    />
                  </div>

                  {/* Live Automatic Cost Impact Calculator */}
                  {liveCostPreview && (
                    <div className="rounded-xl bg-slate-950 p-4 text-white">
                      <div className="flex items-center gap-2 text-xs font-semibold text-amber-400 mb-2.5">
                        <Calculator className="h-4 w-4" />
                        Automatic Material + Labor CoQ Impact
                      </div>
                      <div className="grid grid-cols-3 gap-3 text-xs">
                        <div className="rounded-lg bg-slate-900 p-2.5 border border-slate-800">
                          <p className="text-slate-400 text-[11px]">Material Cost</p>
                          <p className="mt-0.5 font-mono-num text-sm font-bold text-rose-400">
                            {formatCurrency(liveCostPreview.scrapMaterialCost)}
                          </p>
                        </div>
                        <div className="rounded-lg bg-slate-900 p-2.5 border border-slate-800">
                          <p className="text-slate-400 text-[11px]">Labor Cost</p>
                          <p className="mt-0.5 font-mono-num text-sm font-bold text-amber-400">
                            {formatCurrency(liveCostPreview.reworkLaborCost)}
                          </p>
                        </div>
                        <div className="rounded-lg bg-slate-900 p-2.5 border border-slate-700">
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
                    className="w-full rounded-xl bg-slate-900 px-4 py-3 text-sm font-bold text-white hover:bg-slate-800 disabled:opacity-50 transition-colors"
                  >
                    {saving
                      ? "Saving Disposition & Updating CoQ…"
                      : `Confirm ${decision.replace(/_/g, "-")} Disposition`}
                  </button>
                </form>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
