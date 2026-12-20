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
  ArrowUpRight,
  Clock,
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

function getAuditDotTone(eventType: string): {
  label: string;
  dotClass: string;
  tagClass: string;
} {
  switch (eventType) {
    case "SMS_DISPATCHED":
      return {
        label: "SMS DISPATCHED",
        dotClass: "bg-[#E5484D]",
        tagClass: "border-[#E5484D]/40 text-[#E5484D]",
      };
    case "SCORED":
      return {
        label: "SCORED",
        dotClass: "bg-[#E5A00D]",
        tagClass: "border-[#E5A00D]/40 text-[#E5A00D]",
      };
    case "DISPOSITIONED":
    case "SMS_ACKNOWLEDGED":
      return {
        label: eventType.replace(/_/g, " "),
        dotClass: "bg-[#30A46C]",
        tagClass: "border-[#30A46C]/40 text-[#30A46C]",
      };
    default:
      return {
        label: eventType.replace(/_/g, " "),
        dotClass: "bg-[#6B7280]",
        tagClass: "border-[#2A3140] text-[#9CA3AF]",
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
        `${selectedDefect.ticketNumber} assigned ${decision.replace(/_/g, "-")} (${formatCurrency(json.costImpact.totalCostImpact)} CoQ impact).`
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
    <div className="space-y-5 text-[#F3F4F6]">
      {/* Header */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between border-b border-[#1F2430] pb-4">
        <div>
          <h1 className="text-xl font-semibold tracking-tight text-[#F3F4F6]">
            Plant 04 / MRB Disposition
          </h1>
          <p className="mt-1 text-sm text-[#9CA3AF]">
            Assign Scrap, Rework, or Use-As-Is dispositions, compute Material + Labor cost impact, and audit NCR lineage.
          </p>
        </div>
        <div className="flex items-center gap-2">
          <Link
            href="/alerts"
            className="rounded border border-[#1F2430] bg-[#11141B] px-3 py-1.5 text-xs font-medium text-[#9CA3AF] hover:border-[#2A3140] hover:text-[#F3F4F6] transition-colors duration-150"
          >
            SMS &amp; ERP
          </Link>
          <Link
            href="/"
            className="inline-flex items-center gap-1 rounded border border-[#1F2430] bg-[#11141B] px-3 py-1.5 text-xs font-medium text-[#F3F4F6] hover:border-[#2A3140] transition-colors duration-150"
          >
            CoQ Rollup
            <ArrowUpRight className="h-3.5 w-3.5 text-[#6B7280]" />
          </Link>
        </div>
      </div>

      {toast && (
        <div className="flex items-center justify-between rounded border border-[#30A46C]/40 bg-[#30A46C]/10 px-4 py-2.5 text-xs text-[#F3F4F6]">
          <span className="flex items-center gap-2">
            <CheckCircle2 className="h-3.5 w-3.5 text-[#30A46C] shrink-0" />
            {toast}
          </span>
          <button
            type="button"
            onClick={() => setToast(null)}
            className="text-xs font-medium text-[#9CA3AF] hover:text-[#F3F4F6]"
          >
            Dismiss
          </button>
        </div>
      )}

      {/* Unified 4-Column Hairline Ledger Strip */}
      <div className="rounded border border-[#1F2430] bg-[#11141B] grid grid-cols-2 sm:grid-cols-4 divide-y sm:divide-y-0 sm:divide-x divide-[#1F2430]">
        <div className="px-4 py-3">
          <p className="font-mono-num text-[10px] uppercase tracking-wider text-[#6B7280]">
            Matching NCRs
          </p>
          <p className="mt-1 font-mono-num text-xl font-medium text-[#F3F4F6]">
            {queueSummary.count}
          </p>
        </div>
        <div className="px-4 py-3">
          <p className="font-mono-num text-[10px] uppercase tracking-wider text-[#6B7280]">
            Critical in View
          </p>
          <p
            className={`mt-1 font-mono-num text-xl font-medium ${
              queueSummary.critical > 0 ? "text-[#E5484D]" : "text-[#F3F4F6]"
            }`}
          >
            {queueSummary.critical}
          </p>
        </div>
        <div className="px-4 py-3">
          <p className="font-mono-num text-[10px] uppercase tracking-wider text-[#6B7280]">
            Pending Material At Risk
          </p>
          <p className="mt-1 font-mono-num text-xl font-medium text-[#F3F4F6]">
            {formatCurrency(queueSummary.exposure)}
          </p>
        </div>
        <div className="px-4 py-3">
          <p className="font-mono-num text-[10px] uppercase tracking-wider text-[#6B7280]">
            Realized CoQ (View)
          </p>
          <p className="mt-1 font-mono-num text-xl font-medium text-[#F3F4F6]">
            {formatCurrency(queueSummary.totalCoq)}
          </p>
        </div>
      </div>

      {/* Filter & Status Bar */}
      <div className="flex flex-col gap-3 rounded border border-[#1F2430] bg-[#11141B] px-3.5 py-2.5 lg:flex-row lg:items-center lg:justify-between">
        <div className="flex flex-wrap items-center gap-1">
          {STATUS_TABS.map((tab) => (
            <button
              key={tab.id}
              type="button"
              onClick={() => setStatusFilter(tab.id)}
              className={`rounded-[3px] px-2.5 py-1.5 text-xs font-medium transition-colors duration-150 ${
                statusFilter === tab.id
                  ? "bg-[#1F2430] text-[#F3F4F6] border-b-2 border-[#E5A00D]"
                  : "text-[#9CA3AF] hover:text-[#F3F4F6]"
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div className="relative flex-1 sm:w-60 sm:flex-none">
            <Search className="pointer-events-none absolute left-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-[#6B7280]" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search ticket, part, lot…"
              className="w-full rounded border border-[#1F2430] bg-[#0E1117] py-1.5 pl-8 pr-3 text-xs text-[#F3F4F6] placeholder:text-[#6B7280] focus:border-[#E5A00D] focus:outline-none"
            />
          </div>

          <select
            aria-label="Filter severity"
            value={severityFilter}
            onChange={(e) => setSeverityFilter(e.target.value)}
            className="rounded border border-[#1F2430] bg-[#0E1117] px-2.5 py-1.5 text-xs text-[#F3F4F6] focus:border-[#E5A00D] focus:outline-none"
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
            className="inline-flex items-center justify-center rounded border border-[#1F2430] bg-[#0E1117] p-1.5 text-[#9CA3AF] hover:border-[#2A3140] hover:text-[#F3F4F6] transition-colors duration-150"
          >
            <RefreshCw className={`h-3.5 w-3.5 ${loading ? "animate-spin" : ""}`} />
          </button>
        </div>
      </div>

      {/* Split Master-Detail Workbench */}
      <div className="grid gap-5 lg:grid-cols-12 items-start">
        {/* Left Queue List */}
        <div className="lg:col-span-5 rounded border border-[#1F2430] bg-[#11141B] overflow-hidden">
          <div className="border-b border-[#1F2430] bg-[#0E1117] px-4 py-2.5 flex items-center justify-between">
            <span className="font-mono-num text-[10px] uppercase tracking-wider text-[#9CA3AF]">
              Non-Conformance Queue ({defects.length})
            </span>
            <span className="font-mono-num text-[10px] text-[#6B7280]">
              Newest first
            </span>
          </div>

          <div className="divide-y divide-[#1F2430] max-h-[820px] overflow-y-auto tactical-scroll">
            {loading && defects.length === 0 ? (
              <div className="p-8 text-center text-xs text-[#6B7280]">
                Loading MRB queue…
              </div>
            ) : defects.length === 0 ? (
              <div className="p-8 text-center space-y-1.5">
                <p className="text-sm font-medium text-[#F3F4F6]">
                  No defects in this view
                </p>
                <p className="text-xs text-[#6B7280]">
                  Switch tabs to All Defects or clear search filters.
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
                    className={`w-full text-left px-4 py-3 transition-colors duration-150 border-l-2 ${
                      isSelected
                        ? "border-l-[#E5A00D] bg-[#161B26]"
                        : "border-l-transparent hover:bg-[#141821]"
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <div className="flex items-center gap-2">
                        <span className="font-mono-num text-xs font-medium text-[#F3F4F6]">
                          {item.ticketNumber}
                        </span>
                        <SeverityBadge
                          severity={item.severity}
                          score={item.severityScore}
                        />
                      </div>
                      <DispositionBadge status={item.dispositionStatus} />
                    </div>

                    <div className="mt-1.5 flex items-center justify-between gap-2">
                      <p className="text-xs text-[#D1D5DB] truncate">
                        <span className="font-mono-num text-[#9CA3AF]">
                          {item.part.partNumber}
                        </span>{" "}
                        — {item.part.name}
                      </p>
                      <span className="font-mono-num text-xs text-[#F3F4F6] shrink-0">
                        ×{item.quantityAffected}
                      </span>
                    </div>

                    <div className="mt-1 flex flex-wrap items-center justify-between gap-2 text-[11px] text-[#6B7280]">
                      <span className="font-mono-num">
                        {item.workCenter.code} · {getShiftLabel(item.shift)} ·{" "}
                        {getDefectTypeLabel(item.defectType)}
                      </span>
                      <span className="flex items-center gap-1.5">
                        {item.lineStopRequired && (
                          <span className="font-mono-num text-[10px] font-medium text-[#E5484D]">
                            STOP
                          </span>
                        )}
                        {item.photoUrl && <Camera className="h-3 w-3 text-[#6B7280]" />}
                        {item.smsAlerts.length > 0 && (
                          <BellRing className="h-3 w-3 text-[#E5484D]" />
                        )}
                        {item.totalCostImpact > 0 && (
                          <span className="font-mono-num text-[#E5484D]">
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

        {/* Right Detail Pane — Flat Hairline Sections (Zero Nested Cards) */}
        <div className="lg:col-span-7">
          {!selectedDefect ? (
            <div className="rounded border border-[#1F2430] bg-[#11141B] p-12 text-center text-sm text-[#6B7280]">
              Select a non-conformance record from the queue to review evidence and assign disposition.
            </div>
          ) : (
            <div className="rounded border border-[#1F2430] bg-[#11141B] divide-y divide-[#1F2430]">
              {/* (a) Header + 4-Column Metadata Strip */}
              <div>
                <div className="px-5 py-4 flex flex-wrap items-start justify-between gap-3">
                  <div>
                    <div className="flex flex-wrap items-center gap-2">
                      <h2 className="font-mono-num text-base font-semibold text-[#F3F4F6]">
                        {selectedDefect.ticketNumber}
                      </h2>
                      <SeverityBadge
                        severity={selectedDefect.severity}
                        score={selectedDefect.severityScore}
                      />
                      <DispositionBadge status={selectedDefect.dispositionStatus} />
                    </div>
                    <p className="mt-1 text-xs text-[#9CA3AF]">
                      Logged{" "}
                      <span className="font-mono-num text-[#D1D5DB]">
                        {formatShortDate(selectedDefect.createdAt)}
                      </span>{" "}
                      by <span className="text-[#F3F4F6]">{selectedDefect.operatorName}</span> ·{" "}
                      <span className="font-mono-num">{selectedDefect.workCenter.code}</span> (
                      {selectedDefect.workCenter.name}) · {getShiftLabel(selectedDefect.shift)}
                    </p>
                  </div>
                  {selectedDefect.lineStopRequired && (
                    <span className="rounded-[3px] border border-[#E5484D]/50 bg-[#E5484D]/15 px-2 py-0.5 font-mono-num text-[10px] font-medium uppercase tracking-wider text-[#E5484D]">
                      LINE STOP
                    </span>
                  )}
                </div>

                <div className="grid grid-cols-2 sm:grid-cols-4 border-t border-[#1F2430] divide-y sm:divide-y-0 sm:divide-x divide-[#1F2430] bg-[#0E1117]">
                  <div className="px-4 py-2.5">
                    <p className="font-mono-num text-[10px] uppercase tracking-wider text-[#6B7280]">
                      Part
                    </p>
                    <p className="mt-0.5 font-mono-num text-xs font-medium text-[#F3F4F6]">
                      {selectedDefect.part.partNumber}
                    </p>
                    <p className="text-[11px] text-[#9CA3AF] truncate">
                      {selectedDefect.part.name}
                    </p>
                  </div>
                  <div className="px-4 py-2.5">
                    <p className="font-mono-num text-[10px] uppercase tracking-wider text-[#6B7280]">
                      Qty / Lot
                    </p>
                    <p className="mt-0.5 font-mono-num text-xs font-medium text-[#F3F4F6]">
                      {selectedDefect.quantityAffected} pcs
                    </p>
                    <p className="font-mono-num text-[11px] text-[#9CA3AF]">
                      {selectedDefect.lotNumber}
                    </p>
                  </div>
                  <div className="px-4 py-2.5">
                    <p className="font-mono-num text-[10px] uppercase tracking-wider text-[#6B7280]">
                      Unit Material
                    </p>
                    <p className="mt-0.5 font-mono-num text-xs font-medium text-[#F3F4F6]">
                      {formatCurrency(selectedDefect.part.unitMaterialCost)}/pc
                    </p>
                    <p className="text-[11px] text-[#6B7280]">
                      {selectedDefect.part.criticalToSafety ? "CTS regulated" : "Standard"}
                    </p>
                  </div>
                  <div className="px-4 py-2.5">
                    <p className="font-mono-num text-[10px] uppercase tracking-wider text-[#6B7280]">
                      Station Rate
                    </p>
                    <p className="mt-0.5 font-mono-num text-xs font-medium text-[#F3F4F6]">
                      {formatCurrency(selectedDefect.workCenter.hourlyLaborRate)}/hr
                    </p>
                    <p className="text-[11px] text-[#6B7280]">
                      {selectedDefect.workCenter.shiftLeadName}
                    </p>
                  </div>
                </div>
              </div>

              {/* (b) Notes + Uncropped CMM Evidence Photo */}
              <div className="grid md:grid-cols-12 divide-y md:divide-y-0 md:divide-x divide-[#1F2430]">
                <div className="md:col-span-7 p-4 space-y-2">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-xs font-medium text-[#F3F4F6]">
                      {getDefectTypeLabel(selectedDefect.defectType)}
                    </span>
                    {selectedDefect.measurementDeviation && (
                      <span className="rounded-[3px] border border-[#E5A00D]/40 bg-[#E5A00D]/10 px-1.5 py-0.5 font-mono-num text-[10px] text-[#E5A00D]">
                        {selectedDefect.measurementDeviation}
                      </span>
                    )}
                  </div>
                  <p className="text-xs leading-relaxed text-[#9CA3AF]">
                    {selectedDefect.notes}
                  </p>
                </div>

                <div className="md:col-span-5 bg-[#0B0D11] p-2.5 flex items-center justify-center min-h-[180px]">
                  {selectedDefect.photoUrl ? (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img
                      src={selectedDefect.photoUrl}
                      alt={`Evidence for ${selectedDefect.ticketNumber}`}
                      className="max-h-[240px] h-full w-full object-contain"
                    />
                  ) : (
                    <div className="flex flex-col items-center justify-center py-6 text-center text-[#6B7280]">
                      <Camera className="h-5 w-5 mb-1.5 opacity-60" />
                      <p className="text-xs">No photo attached</p>
                    </div>
                  )}
                </div>
              </div>

              {/* (c) Inline Monospace Severity Factor List */}
              <div className="px-5 py-3 bg-[#0E1117]">
                <div className="flex flex-wrap items-center justify-between gap-2 mb-1.5">
                  <span className="font-mono-num text-[10px] uppercase tracking-wider text-[#6B7280]">
                    Severity Score Factors
                  </span>
                  <span className="font-mono-num text-xs text-[#F3F4F6]">
                    {selectedDefect.severityScore} / 100
                  </span>
                </div>
                <div className="flex flex-wrap items-center gap-x-4 gap-y-1 font-mono-num text-[11px] text-[#9CA3AF]">
                  {severityFactors.map((f, i) => (
                    <span key={i} className="inline-flex items-center gap-1">
                      <span>{f.label}</span>
                      <span className="text-[#E5A00D]">+{f.points}</span>
                    </span>
                  ))}
                </div>
              </div>

              {/* (d) Disposition Decision Form */}
              <form onSubmit={handleSaveDisposition} className="p-5 space-y-4">
                <div className="flex items-center justify-between">
                  <h3 className="text-xs font-medium uppercase tracking-wider text-[#9CA3AF]">
                    Assign MRB Disposition
                  </h3>
                  {selectedDefect.dispositionAt && (
                    <span className="inline-flex items-center gap-1 font-mono-num text-[11px] text-[#6B7280]">
                      <Clock className="h-3 w-3" />
                      Updated {formatShortDate(selectedDefect.dispositionAt)}
                    </span>
                  )}
                </div>

                {error && (
                  <div className="rounded border border-[#E5484D]/45 bg-[#E5484D]/10 px-3 py-2 text-xs text-[#FCA5A5]">
                    {error}
                  </div>
                )}

                {/* Crisp 3-Option Segmented Bar */}
                <div className="grid grid-cols-3 rounded border border-[#1F2430] divide-x divide-[#1F2430] bg-[#0E1117] overflow-hidden">
                  <button
                    type="button"
                    onClick={() => handleDecisionChange("SCRAP")}
                    className={`px-3 py-2.5 text-left transition-colors duration-150 ${
                      decision === "SCRAP"
                        ? "bg-[#E5484D]/15 text-[#F3F4F6] border-b-2 border-b-[#E5484D]"
                        : "text-[#9CA3AF] hover:text-[#F3F4F6]"
                    }`}
                  >
                    <p className="text-xs font-medium">Scrap</p>
                    <p className="text-[11px] text-[#6B7280]">Write off material</p>
                  </button>

                  <button
                    type="button"
                    onClick={() => handleDecisionChange("REWORK")}
                    className={`px-3 py-2.5 text-left transition-colors duration-150 ${
                      decision === "REWORK"
                        ? "bg-[#E5A00D]/15 text-[#F3F4F6] border-b-2 border-b-[#E5A00D]"
                        : "text-[#9CA3AF] hover:text-[#F3F4F6]"
                    }`}
                  >
                    <p className="text-xs font-medium">Rework</p>
                    <p className="text-[11px] text-[#6B7280]">Salvage via labor</p>
                  </button>

                  <button
                    type="button"
                    onClick={() => handleDecisionChange("USE_AS_IS")}
                    className={`px-3 py-2.5 text-left transition-colors duration-150 ${
                      decision === "USE_AS_IS"
                        ? "bg-[#30A46C]/15 text-[#F3F4F6] border-b-2 border-b-[#30A46C]"
                        : "text-[#9CA3AF] hover:text-[#F3F4F6]"
                    }`}
                  >
                    <p className="text-xs font-medium">Use-As-Is</p>
                    <p className="text-[11px] text-[#6B7280]">MRB concession</p>
                  </button>
                </div>

                {/* Compact Inputs */}
                <div className="grid gap-3 sm:grid-cols-2">
                  <div>
                    <label className="block text-[11px] text-[#9CA3AF] mb-1">
                      Dispositioning Shift Lead / Engineer
                    </label>
                    <input
                      type="text"
                      required
                      value={leadName}
                      onChange={(e) => setLeadName(e.target.value)}
                      className="w-full rounded border border-[#1F2430] bg-[#0E1117] px-3 py-2 text-xs text-[#F3F4F6] focus:border-[#E5A00D] focus:outline-none"
                    />
                  </div>
                  <div>
                    <label className="block text-[11px] text-[#9CA3AF] mb-1">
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
                      className="w-full rounded border border-[#1F2430] bg-[#0E1117] px-3 py-2 font-mono-num text-xs text-[#F3F4F6] focus:border-[#E5A00D] focus:outline-none"
                    />
                  </div>
                </div>

                <div>
                  <label className="block text-[11px] text-[#9CA3AF] mb-1">
                    Disposition Rationale / Containment Instructions
                  </label>
                  <textarea
                    rows={2}
                    value={dispositionNotes}
                    onChange={(e) => setDispositionNotes(e.target.value)}
                    placeholder="Document containment verification, rework routing, or concession approval…"
                    className="w-full rounded border border-[#1F2430] bg-[#0E1117] px-3 py-2 text-xs text-[#F3F4F6] placeholder:text-[#6B7280] focus:border-[#E5A00D] focus:outline-none"
                  />
                </div>

                {/* Flat 3-Column Cost Impact Readout */}
                {liveCostPreview && (
                  <div className="rounded border border-[#1F2430] bg-[#0E1117]">
                    <div className="grid grid-cols-3 divide-x divide-[#1F2430]">
                      <div className="px-3.5 py-2.5">
                        <p className="font-mono-num text-[10px] uppercase tracking-wider text-[#6B7280]">
                          Material
                        </p>
                        <p
                          className={`mt-0.5 font-mono-num text-sm font-medium ${
                            liveCostPreview.scrapMaterialCost > 0
                              ? "text-[#E5484D]"
                              : "text-[#9CA3AF]"
                          }`}
                        >
                          {formatCurrency(liveCostPreview.scrapMaterialCost)}
                        </p>
                      </div>
                      <div className="px-3.5 py-2.5">
                        <p className="font-mono-num text-[10px] uppercase tracking-wider text-[#6B7280]">
                          Labor
                        </p>
                        <p
                          className={`mt-0.5 font-mono-num text-sm font-medium ${
                            liveCostPreview.reworkLaborCost > 0
                              ? "text-[#E5A00D]"
                              : "text-[#9CA3AF]"
                          }`}
                        >
                          {formatCurrency(liveCostPreview.reworkLaborCost)}
                        </p>
                      </div>
                      <div className="px-3.5 py-2.5">
                        <p className="font-mono-num text-[10px] uppercase tracking-wider text-[#6B7280]">
                          Total CoQ
                        </p>
                        <p className="mt-0.5 font-mono-num text-sm font-semibold text-[#F3F4F6]">
                          {formatCurrency(liveCostPreview.totalCostImpact)}
                        </p>
                      </div>
                    </div>
                    <div className="border-t border-[#1F2430] px-3.5 py-1.5 font-mono-num text-[11px] text-[#6B7280]">
                      {liveCostPreview.formulaSummary}
                    </div>
                  </div>
                )}

                <button
                  type="submit"
                  disabled={saving}
                  className="w-full rounded bg-[#E5A00D] px-4 py-2.5 text-xs font-semibold text-[#0B0D11] hover:bg-[#F0AD1E] disabled:opacity-50 transition-colors duration-150"
                >
                  {saving
                    ? "Saving Disposition…"
                    : `Confirm ${decision.replace(/_/g, "-")} Disposition`}
                </button>
              </form>

              {/* (e) Clean Vertical Immutable Audit Trail */}
              <div className="p-5">
                <div className="flex items-center justify-between mb-4">
                  <h3 className="text-xs font-medium uppercase tracking-wider text-[#9CA3AF]">
                    Immutable NCR Audit Trail
                  </h3>
                  <span className="font-mono-num text-[10px] text-[#6B7280]">
                    ISO 9001 / IATF 16949 · {auditTrail.length}{" "}
                    {auditTrail.length === 1 ? "event" : "events"}
                  </span>
                </div>

                {auditTrail.length === 0 ? (
                  <p className="py-4 text-xs text-[#6B7280]">
                    No audit trail events recorded for {selectedDefect.ticketNumber}.
                  </p>
                ) : (
                  <ol className="relative space-y-3 before:absolute before:left-[5px] before:top-2 before:bottom-2 before:w-px before:bg-[#1F2430]">
                    {auditTrail.map((ev) => {
                      const meta = getAuditDotTone(ev.eventType);
                      return (
                        <li key={ev.id} className="relative pl-5">
                          <span
                            className={`absolute left-0 top-1.5 h-[11px] w-[11px] rounded-full border-2 border-[#11141B] ${meta.dotClass}`}
                          />
                          <div className="flex flex-wrap items-center justify-between gap-2">
                            <div className="flex flex-wrap items-center gap-2">
                              <span
                                className={`rounded-[3px] border px-1.5 py-0.5 font-mono-num text-[10px] uppercase tracking-wider ${meta.tagClass}`}
                              >
                                {meta.label}
                              </span>
                              <span className="text-xs font-medium text-[#F3F4F6]">
                                {ev.actor}
                              </span>
                            </div>
                            <span className="font-mono-num text-[11px] text-[#6B7280]">
                              {formatShortDate(ev.createdAt)}
                            </span>
                          </div>
                          <p className="mt-1 text-xs text-[#9CA3AF] leading-relaxed">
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
