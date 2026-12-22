"use client";

import React, { useCallback, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import {
  ResponsiveContainer,
  BarChart,
  Bar,
  Cell,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  Legend,
} from "recharts";
import {
  RefreshCw,
  CheckCircle2,
  ArrowRight,
  Download,
  FileJson,
  Sliders,
  Sparkles,
  X,
  TrendingDown,
  AlertTriangle,
} from "lucide-react";
import { formatCurrency, formatDayLabel, formatNumber, formatShortDate } from "@/lib/format";
import { SHIFTS } from "@/lib/constants";
import { useBrandTheme } from "@/lib/brand-theme";
import { SeverityBadge } from "./Badges";
import { PlantFloorMap, type FloorCellMetric } from "./PlantFloorMap";

interface WorkCenterOption {
  id: string;
  code: string;
  name: string;
  slug: string;
  department: string;
  hourlyLaborRate?: number;
  shiftLeadName?: string;
}

interface PlantConfigSummary {
  plantName: string;
  monthlyRevenue: number;
  standardCogsRatio: number;
  criticalThreshold: number;
  majorThreshold: number;
}

interface AlertRow {
  id: string;
  recipientName: string;
  recipientPhone: string;
  provider: string;
  messageSid: string;
  messageBody: string;
  status: string;
  acknowledgedBy: string | null;
  acknowledgedAt: string | null;
  createdAt: string;
  defectLog: {
    id: string;
    ticketNumber: string;
    severityScore: number;
    workCenter: { code: string; name: string };
    part: { partNumber: string; name: string };
  };
}

interface DashboardResponse {
  periodDays: number;
  plantConfig?: PlantConfigSummary;
  kpis: {
    totalDefects: number;
    totalUnitsAffected: number;
    criticalCount: number;
    majorCount: number;
    minorCount: number;
    pendingCount: number;
    scrapCount: number;
    reworkCount: number;
    useAsIsCount: number;
    lineStopCount: number;
    totalScrapCost: number;
    totalReworkLaborCost: number;
    totalCoq: number;
    pendingMaterialExposure: number;
    annualizedCoqRunRate: number;
  };
  pnl: {
    periodRevenue: number;
    standardCogs: number;
    standardGrossProfit: number;
    standardGrossMarginPct: number;
    scrapMaterialWriteOff: number;
    reworkLaborVariance: number;
    totalCoqImpact: number;
    netGrossProfit: number;
    netGrossMarginPct: number;
    coqPctOfRevenue: number;
    marginErosionBps: number;
  };
  charts: {
    dailyTrend: Array<{
      date: string;
      scrapCost: number;
      reworkCost: number;
      totalCost: number;
      defectCount: number;
      criticalCount: number;
    }>;
    byDefectType: Array<{
      defectType: string;
      label: string;
      count: number;
      units: number;
      scrapCost: number;
      reworkCost: number;
      totalCost: number;
    }>;
    byShift: Array<{
      shift: string;
      label: string;
      count: number;
      criticalCount: number;
      scrapCost: number;
      reworkCost: number;
      totalCost: number;
    }>;
    byWorkCenter: Array<{
      workCenterId: string;
      code: string;
      name: string;
      slug: string;
      department: string;
      count: number;
      criticalCount: number;
      scrapCost: number;
      reworkCost: number;
      totalCost: number;
    }>;
  };
  floorCells?: FloorCellMetric[];
  topCostlyParts: Array<{
    partNumber: string;
    name: string;
    customer: string;
    count: number;
    units: number;
    totalCost: number;
  }>;
  workCenters: WorkCenterOption[];
  recentAlerts: AlertRow[];
}

interface TooltipPayloadEntry {
  name?: string;
  value?: number;
  color?: string;
  dataKey?: string;
  payload?: {
    scrapCost?: number;
    reworkCost?: number;
    totalCost?: number;
    defectCount?: number;
    count?: number;
    criticalCount?: number;
    code?: string;
    name?: string;
  };
}

interface CoqChartTooltipProps {
  active?: boolean;
  payload?: TooltipPayloadEntry[];
  label?: string;
  mode?: "daily" | "breakdown";
  brandColor: string;
  resolveLabel?: (rawLabel: string, entry?: TooltipPayloadEntry) => string;
}

function CoqChartTooltip({
  active,
  payload,
  label,
  mode = "breakdown",
  brandColor,
  resolveLabel,
}: CoqChartTooltipProps) {
  if (!active || !payload || payload.length === 0) return null;

  const first = payload[0];
  const row = first.payload;
  const heading = resolveLabel
    ? resolveLabel(String(label ?? ""), first)
    : String(label ?? "");

  if (mode === "daily" && row) {
    const scrap = row.scrapCost ?? 0;
    const rework = row.reworkCost ?? 0;
    const total = row.totalCost ?? Number(first.value ?? 0);
    const count = row.defectCount ?? 0;
    const crits = row.criticalCount ?? 0;

    return (
      <div className="min-w-[190px] rounded-lg border border-slate-200 bg-white px-3 py-2.5 text-xs shadow-md">
        <div className="flex items-center justify-between gap-3 border-b border-slate-100 pb-1.5">
          <span className="font-semibold text-slate-900">{heading}</span>
          <span className="font-mono-num text-[11px] text-slate-500">
            {count} NCR{count === 1 ? "" : "s"}
            {crits > 0 ? ` · ${crits} crit` : ""}
          </span>
        </div>
        <div className="mt-2 space-y-1">
          <div className="flex items-center justify-between gap-4">
            <span className="inline-flex items-center gap-1.5 text-slate-600">
              <span className="h-2 w-2 rounded-full bg-rose-600" />
              Scrap
            </span>
            <span className="font-mono-num font-medium text-slate-900">
              {formatCurrency(scrap)}
            </span>
          </div>
          <div className="flex items-center justify-between gap-4">
            <span className="inline-flex items-center gap-1.5 text-slate-600">
              <span
                className="h-2 w-2 rounded-full"
                style={{ backgroundColor: brandColor }}
              />
              Rework
            </span>
            <span className="font-mono-num font-medium text-slate-900">
              {formatCurrency(rework)}
            </span>
          </div>
          <div className="flex items-center justify-between gap-4 border-t border-slate-100 pt-1.5">
            <span className="font-semibold text-slate-700">Total CoQ</span>
            <span className="font-mono-num font-bold text-slate-900">
              {formatCurrency(total)}
            </span>
          </div>
        </div>
      </div>
    );
  }

  const total = payload.reduce((acc, item) => acc + Number(item.value ?? 0), 0);

  return (
    <div className="min-w-[175px] rounded-lg border border-slate-200 bg-white px-3 py-2.5 text-xs shadow-md">
      <p className="border-b border-slate-100 pb-1.5 font-semibold text-slate-900">
        {heading}
      </p>
      <div className="mt-1.5 space-y-1">
        {payload.map((entry) => (
          <div
            key={String(entry.dataKey ?? entry.name)}
            className="flex items-center justify-between gap-4"
          >
            <span className="inline-flex items-center gap-1.5 text-slate-600">
              <span
                className="h-2 w-2 rounded-full shrink-0"
                style={{ backgroundColor: entry.color || brandColor }}
              />
              {entry.name}
            </span>
            <span className="font-mono-num font-medium text-slate-900">
              {formatCurrency(Number(entry.value ?? 0))}
            </span>
          </div>
        ))}
        {payload.length > 1 && (
          <div className="flex items-center justify-between gap-4 border-t border-slate-100 pt-1.5">
            <span className="font-semibold text-slate-700">Total</span>
            <span className="font-mono-num font-bold text-slate-900">
              {formatCurrency(total)}
            </span>
          </div>
        )}
      </div>
    </div>
  );
}

const PLAIN_ENGLISH_EXAMPLES = [
  "Show Critical defects on Shift 2",
  "Filter WC-04 last 7 days",
  "Show Major defects last 14 days",
  "Reset filters",
] as const;

const ACTIVE_BAR_STYLE = {
  fillOpacity: 0.92,
  stroke: "#111827",
  strokeWidth: 1,
};

export function CoqDashboardClient() {
  const { preset } = useBrandTheme();

  const [days, setDays] = useState<number>(30);
  const [workCenterId, setWorkCenterId] = useState<string>("ALL");
  const [shift, setShift] = useState<string>("ALL");
  const [severity, setSeverity] = useState<string>("ALL");
  const [data, setData] = useState<DashboardResponse | null>(null);
  const [loading, setLoading] = useState<boolean>(true);
  const [error, setError] = useState<string | null>(null);
  const [ackingId, setAckingId] = useState<string | null>(null);

  // Selected row in Master Parts table for Zone C context
  const [selectedPartNumber, setSelectedPartNumber] = useState<string | null>(null);

  // Plain-English View Editing state
  const [promptOpen, setPromptOpen] = useState<boolean>(false);
  const [promptInput, setPromptInput] = useState<string>("");
  const [activePromptSummary, setActivePromptSummary] = useState<string | null>(null);

  const loadDashboard = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const params = new URLSearchParams({
        days: String(days),
        workCenterId,
        shift,
        severity,
      });
      const res = await fetch(`/api/dashboard/coq?${params.toString()}`, {
        cache: "no-store",
      });
      if (!res.ok) throw new Error("Failed to fetch CoQ analytics");
      const json = (await res.json()) as DashboardResponse;
      setData(json);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Unexpected error");
    } finally {
      setLoading(false);
    }
  }, [days, workCenterId, shift, severity]);

  useEffect(() => {
    loadDashboard();
  }, [loadDashboard]);

  useEffect(() => {
    const handleRefresh = () => {
      void loadDashboard();
    };
    window.addEventListener("qa102:refresh", handleRefresh);
    return () => window.removeEventListener("qa102:refresh", handleRefresh);
  }, [loadDashboard]);

  // Keep selected part valid when filtered results update
  useEffect(() => {
    if (!data || data.topCostlyParts.length === 0) {
      setSelectedPartNumber(null);
      return;
    }
    const stillExists = data.topCostlyParts.some(
      (p) => p.partNumber === selectedPartNumber
    );
    if (!stillExists) {
      setSelectedPartNumber(data.topCostlyParts[0].partNumber);
    }
  }, [data, selectedPartNumber]);

  async function handleAcknowledge(alertId: string, recipientName: string) {
    setAckingId(alertId);
    try {
      const res = await fetch(`/api/alerts/${alertId}/acknowledge`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ acknowledgedBy: recipientName }),
      });
      if (res.ok) {
        await loadDashboard();
      }
    } finally {
      setAckingId(null);
    }
  }

  function applyPlainEnglishPrompt(rawQuery: string) {
    const q = rawQuery.trim();
    if (!q) return;
    const lower = q.toLowerCase();

    if (
      lower.includes("reset") ||
      lower.includes("clear") ||
      lower.includes("show all")
    ) {
      setDays(30);
      setWorkCenterId("ALL");
      setShift("ALL");
      setSeverity("ALL");
      setActivePromptSummary(null);
      setPromptInput("");
      return;
    }

    const appliedParts: string[] = [];

    if (/\b7\s*(d|day|days)\b|week/.test(lower)) {
      setDays(7);
      appliedParts.push("7D");
    } else if (/\b14\s*(d|day|days)\b|two weeks/.test(lower)) {
      setDays(14);
      appliedParts.push("14D");
    } else if (/\b30\s*(d|day|days)\b|month/.test(lower)) {
      setDays(30);
      appliedParts.push("30D");
    }

    if (lower.includes("critical") || lower.includes("line stop")) {
      setSeverity("CRITICAL");
      appliedParts.push("Critical");
    } else if (lower.includes("major")) {
      setSeverity("MAJOR");
      appliedParts.push("Major");
    } else if (lower.includes("minor")) {
      setSeverity("MINOR");
      appliedParts.push("Minor");
    } else if (lower.includes("all severit")) {
      setSeverity("ALL");
    }

    if (lower.includes("shift 1") || /\bday\s+shift\b/.test(lower)) {
      setShift("SHIFT_1");
      appliedParts.push("Shift 1");
    } else if (lower.includes("shift 2") || lower.includes("swing")) {
      setShift("SHIFT_2");
      appliedParts.push("Shift 2");
    } else if (lower.includes("shift 3") || lower.includes("night")) {
      setShift("SHIFT_3");
      appliedParts.push("Shift 3");
    }

    const wcCodeMatch = lower.match(/\bwc[-\s]?0?([1-6])\b/);
    if (wcCodeMatch && data?.workCenters) {
      const targetCode = `WC-0${wcCodeMatch[1]}`;
      const matchedWc = data.workCenters.find(
        (w) => w.code.toUpperCase() === targetCode
      );
      if (matchedWc) {
        setWorkCenterId(matchedWc.id);
        appliedParts.push(matchedWc.code);
      }
    } else if (data?.workCenters) {
      const keywordMatch = data.workCenters.find(
        (w) =>
          lower.includes(w.name.toLowerCase()) ||
          lower.includes(w.department.toLowerCase())
      );
      if (keywordMatch) {
        setWorkCenterId(keywordMatch.id);
        appliedParts.push(keywordMatch.code);
      }
    }

    setActivePromptSummary(
      appliedParts.length > 0
        ? `View: ${appliedParts.join(" · ")}`
        : `Applied: "${q}"`
    );
    setPromptInput("");
  }

  function clearAllFilters() {
    setDays(30);
    setWorkCenterId("ALL");
    setShift("ALL");
    setSeverity("ALL");
    setActivePromptSummary(null);
  }

  const floorCells: FloorCellMetric[] = useMemo(() => {
    if (!data) return [];
    if (data.floorCells && data.floorCells.length > 0) return data.floorCells;

    const wcChartMap = new Map(data.charts.byWorkCenter.map((w) => [w.workCenterId, w]));
    return data.workCenters.map((wc) => {
      const stats = wcChartMap.get(wc.id);
      const defectCount = stats?.count ?? 0;
      const criticalCount = stats?.criticalCount ?? 0;
      return {
        workCenterId: wc.id,
        code: wc.code,
        slug: wc.slug,
        name: wc.name,
        department: wc.department,
        hourlyLaborRate: wc.hourlyLaborRate ?? 90,
        shiftLeadName: wc.shiftLeadName ?? "Shift Lead",
        defectCount,
        criticalCount,
        pendingCount: 0,
        activeLineStops: 0,
        totalCost: stats?.totalCost ?? 0,
        firstPassYieldPct: Math.max(85, 99.4 - defectCount * 0.35),
        healthStatus: criticalCount >= 3 ? "ELEVATED" : "NOMINAL",
      };
    });
  }, [data]);

  const dailyChartData = useMemo(() => {
    if (!data) return [];
    return data.charts.dailyTrend.map((d, idx, arr) => ({
      ...d,
      day: formatDayLabel(d.date),
      isLatest: idx === arr.length - 1,
    }));
  }, [data]);

  const selectedPart = useMemo(() => {
    if (!data || data.topCostlyParts.length === 0) return null;
    return (
      data.topCostlyParts.find((p) => p.partNumber === selectedPartNumber) ??
      data.topCostlyParts[0]
    );
  }, [data, selectedPartNumber]);

  const topWorkCenter = data?.charts.byWorkCenter[0] ?? null;
  const topDefectMode = data?.charts.byDefectType[0] ?? null;

  const projectedRecovery = useMemo(() => {
    if (!data || !selectedPart) return { dollars: 0, bps: 0 };
    const dollars = Math.round(selectedPart.totalCost * 0.65);
    const bps =
      data.pnl.periodRevenue > 0
        ? Math.max(1, Math.round((dollars / data.pnl.periodRevenue) * 10000))
        : 0;
    return { dollars, bps };
  }, [data, selectedPart]);

  const cogsPct = Math.round((data?.plantConfig?.standardCogsRatio ?? 0.64) * 100);
  const criticalThreshold = data?.plantConfig?.criticalThreshold ?? 70;
  const hasActiveFilters =
    days !== 30 || workCenterId !== "ALL" || shift !== "ALL" || severity !== "ALL";

  return (
    <div className="space-y-5">
      {/* Page Header Bar */}
      <div className="flex flex-col gap-4 xl:flex-row xl:items-end xl:justify-between">
        <div>
          <h1 className="font-display-serif text-2xl sm:text-[28px] font-normal tracking-tight text-slate-900 leading-tight">
            Cost of Quality &amp; P&amp;L
          </h1>
          <p className="mt-1 text-sm text-slate-500">
            {data ? (
              <>
                <span className="font-mono-num font-medium text-slate-700">
                  {data.kpis.totalDefects} NCRs
                </span>{" "}
                in {data.periodDays}d ·{" "}
                <span className="font-mono-num font-medium text-slate-700">
                  {data.kpis.pendingCount} pending MRB
                </span>{" "}
                ·{" "}
                <span
                  className={`font-mono-num font-medium ${
                    data.kpis.lineStopCount > 0 ? "text-rose-700" : "text-slate-700"
                  }`}
                >
                  {data.kpis.lineStopCount} active line stop
                  {data.kpis.lineStopCount === 1 ? "" : "s"}
                </span>{" "}
                ·{" "}
                <span className="font-mono-num font-semibold text-slate-900">
                  {formatCurrency(data.kpis.totalCoq, true)} CoQ
                </span>
              </>
            ) : (
              "Loading Plant 04 telemetry and gross margin ledger…"
            )}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => setPromptOpen((v) => !v)}
            className={`t-press t-focus inline-flex h-9 items-center gap-1.5 rounded-lg border px-3 text-xs font-semibold cursor-pointer ${
              promptOpen
                ? "border-[var(--brand)] bg-[var(--brand-soft)] text-[var(--brand-text)]"
                : "border-slate-200 bg-white text-slate-700 hover:border-slate-300 hover:bg-slate-50"
            }`}
          >
            <Sparkles
              className="h-3.5 w-3.5"
              style={{ color: "var(--brand)" }}
            />
            Edit this view in plain English
          </button>

          <a
            href={`/api/export?format=csv&days=${days}`}
            download
            className="t-press t-focus inline-flex h-9 items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 text-xs font-semibold text-slate-700 hover:border-slate-300 hover:bg-slate-50"
          >
            <Download className="h-3.5 w-3.5 text-slate-400" />
            Export CSV
          </a>

          <Link
            href="/disposition"
            className="t-press t-focus inline-flex h-9 items-center gap-1.5 rounded-lg px-3.5 text-xs font-semibold text-white shadow-xs hover:opacity-95"
            style={{ backgroundColor: "var(--brand)" }}
          >
            Open MRB Queue
            <ArrowRight className="h-3.5 w-3.5" />
          </Link>
        </div>
      </div>

      {/* Natural-Language View Editor Bar */}
      {promptOpen && (
        <div className="t-drawer-in rounded-xl border border-slate-200 bg-white p-4 shadow-xs">
          <form
            onSubmit={(e) => {
              e.preventDefault();
              applyPlainEnglishPrompt(promptInput);
            }}
            className="flex flex-col gap-2.5 sm:flex-row"
          >
            <div className="relative flex-1">
              <Sparkles
                className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2"
                style={{ color: "var(--brand)" }}
              />
              <input
                type="text"
                value={promptInput}
                onChange={(e) => setPromptInput(e.target.value)}
                placeholder='Ask in plain English — e.g. "Show Critical defects on Shift 2" or "Filter WC-04 last 7 days"'
                className="t-focus w-full rounded-lg border border-slate-200 bg-[#F8F9FB] py-2 pl-9 pr-3 text-xs text-slate-900 placeholder:text-slate-400 focus:border-[var(--brand)] focus:bg-white"
              />
            </div>
            <button
              type="submit"
              className="t-press t-focus rounded-lg px-4 py-2 text-xs font-semibold text-white hover:opacity-95 cursor-pointer"
              style={{ backgroundColor: "var(--brand)" }}
            >
              Apply View
            </button>
          </form>

          <div className="mt-2.5 flex flex-wrap items-center gap-1.5">
            <span className="text-[11px] font-medium text-slate-400 mr-1">
              Try:
            </span>
            {PLAIN_ENGLISH_EXAMPLES.map((example) => (
              <button
                key={example}
                type="button"
                onClick={() => applyPlainEnglishPrompt(example)}
                className="t-press t-focus rounded-full border border-slate-200 bg-slate-50 px-2.5 py-0.5 text-[11px] font-medium text-slate-600 hover:border-[var(--brand)] hover:text-[var(--brand-text)] cursor-pointer"
              >
                {example}
              </button>
            ))}
          </div>
        </div>
      )}

      {/* Compact Filter Controls */}
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex flex-wrap items-center gap-2">
          <div className="inline-flex h-8 overflow-hidden rounded-lg border border-slate-200 bg-white divide-x divide-slate-200">
            {[7, 14, 30].map((d) => (
              <button
                key={d}
                type="button"
                onClick={() => setDays(d)}
                aria-pressed={days === d}
                className={`t-press t-focus px-2.5 font-mono-num text-xs font-semibold cursor-pointer ${
                  days === d ? "" : "text-slate-500 hover:bg-slate-50 hover:text-slate-900"
                }`}
                style={
                  days === d
                    ? {
                        backgroundColor: "var(--brand-soft)",
                        color: "var(--brand-text)",
                      }
                    : undefined
                }
              >
                {d}D
              </button>
            ))}
          </div>

          <select
            aria-label="Filter by work center"
            value={workCenterId}
            onChange={(e) => setWorkCenterId(e.target.value)}
            className="t-focus h-8 rounded-lg border border-slate-200 bg-white px-2.5 text-xs font-medium text-slate-700 focus:border-[var(--brand)] cursor-pointer"
          >
            <option value="ALL">All Work Centers</option>
            {data?.workCenters.map((wc) => (
              <option key={wc.id} value={wc.id}>
                {wc.code} — {wc.name}
              </option>
            ))}
          </select>

          <select
            aria-label="Filter by shift"
            value={shift}
            onChange={(e) => setShift(e.target.value)}
            className="t-focus h-8 rounded-lg border border-slate-200 bg-white px-2.5 text-xs font-medium text-slate-700 focus:border-[var(--brand)] cursor-pointer"
          >
            <option value="ALL">All Shifts</option>
            {SHIFTS.map((s) => (
              <option key={s.id} value={s.id}>
                {s.label}
              </option>
            ))}
          </select>

          <select
            aria-label="Filter by severity"
            value={severity}
            onChange={(e) => setSeverity(e.target.value)}
            className="t-focus h-8 rounded-lg border border-slate-200 bg-white px-2.5 text-xs font-medium text-slate-700 focus:border-[var(--brand)] cursor-pointer"
          >
            <option value="ALL">All Severities</option>
            <option value="CRITICAL">Critical Only</option>
            <option value="MAJOR">Major Only</option>
            <option value="MINOR">Minor Only</option>
          </select>

          {activePromptSummary && (
            <span
              className="t-drawer-in inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-xs font-semibold"
              style={{
                borderColor: "var(--brand-border)",
                backgroundColor: "var(--brand-soft)",
                color: "var(--brand-text)",
              }}
            >
              <Sparkles className="h-3 w-3" />
              {activePromptSummary}
              <button
                type="button"
                onClick={clearAllFilters}
                aria-label="Clear plain English filters"
                className="t-press t-focus ml-0.5 rounded-full hover:opacity-75 cursor-pointer"
              >
                <X className="h-3 w-3" />
              </button>
            </span>
          )}

          {hasActiveFilters && !activePromptSummary && (
            <button
              type="button"
              onClick={clearAllFilters}
              className="t-press t-focus inline-flex h-8 items-center gap-1 rounded-lg px-2 text-xs font-medium text-slate-500 hover:text-slate-900 cursor-pointer"
            >
              <X className="h-3 w-3" />
              Reset
            </button>
          )}
        </div>

        <div className="flex items-center gap-2">
          <Link
            href="/config"
            className="t-press t-focus inline-flex h-8 items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-2.5 text-xs font-medium text-slate-600 hover:border-slate-300 hover:text-slate-900"
          >
            <Sliders className="h-3.5 w-3.5 text-slate-400" />
            Tune Rules
          </Link>
          <button
            type="button"
            onClick={loadDashboard}
            disabled={loading}
            className="t-press t-focus inline-flex h-8 items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-2.5 text-xs font-medium text-slate-600 hover:border-slate-300 hover:text-slate-900 disabled:opacity-50 cursor-pointer"
          >
            <RefreshCw className={`h-3.5 w-3.5 text-slate-400 ${loading ? "animate-spin" : ""}`} />
            Refresh
          </button>
        </div>
      </div>

      {error && (
        <div className="t-drawer-in rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-xs font-medium text-rose-800">
          {error}
        </div>
      )}

      {!data && loading ? (
        <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
          {Array.from({ length: 4 }).map((_, i) => (
            <div
              key={i}
              className="h-28 animate-pulse rounded-xl border border-slate-200 bg-white p-4"
            />
          ))}
        </div>
      ) : null}

      {data && (
        <div className="flex flex-col gap-6 xl:flex-row xl:items-start">
          {/* ZONE B: Center Workspace */}
          <div className="flex-1 min-w-0 space-y-5">
            {/* 4-Card KPI Strip */}
            <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
              <div className="rounded-xl border border-slate-200 bg-white p-4">
                <p className="micro-label">Total CoQ ({data.periodDays}D)</p>
                <p className="mt-2 font-mono-num text-2xl font-bold tracking-tight text-slate-900">
                  {formatCurrency(data.kpis.totalCoq)}
                </p>
                <p className="mt-1 font-mono-num text-xs text-slate-500">
                  {formatCurrency(data.kpis.annualizedCoqRunRate, true)}/yr run rate
                </p>
              </div>

              <div className="rounded-xl border border-slate-200 bg-white p-4">
                <p className="micro-label">Scrap Write-Offs</p>
                <p className="mt-2 font-mono-num text-2xl font-bold tracking-tight text-rose-700">
                  {formatCurrency(data.kpis.totalScrapCost)}
                </p>
                <p className="mt-1 font-mono-num text-xs text-slate-500">
                  {data.kpis.scrapCount} lots ·{" "}
                  {data.kpis.totalCoq > 0
                    ? Math.round((data.kpis.totalScrapCost / data.kpis.totalCoq) * 100)
                    : 0}
                  % of CoQ
                </p>
              </div>

              <div className="rounded-xl border border-slate-200 bg-white p-4">
                <p className="micro-label">Rework Labor</p>
                <p className="mt-2 font-mono-num text-2xl font-bold tracking-tight text-slate-900">
                  {formatCurrency(data.kpis.totalReworkLaborCost)}
                </p>
                <p className="mt-1 font-mono-num text-xs text-slate-500">
                  {data.kpis.reworkCount} orders ·{" "}
                  {data.kpis.totalCoq > 0
                    ? Math.round((data.kpis.totalReworkLaborCost / data.kpis.totalCoq) * 100)
                    : 0}
                  % of CoQ
                </p>
              </div>

              <div className="rounded-xl border border-slate-200 bg-white p-4">
                <div className="flex items-center justify-between gap-1">
                  <p className="micro-label">Pending MRB</p>
                  {data.kpis.lineStopCount > 0 && (
                    <span className="rounded-full border border-rose-200 bg-rose-50 px-2 py-0.5 text-[10px] font-semibold text-rose-800">
                      {data.kpis.lineStopCount} Line Stop
                    </span>
                  )}
                </div>
                <p className="mt-2 font-mono-num text-2xl font-bold tracking-tight text-slate-900">
                  {data.kpis.pendingCount}
                </p>
                <p className="mt-1 font-mono-num text-xs text-amber-700 font-medium">
                  {formatCurrency(data.kpis.pendingMaterialExposure)} at risk
                </p>
              </div>
            </div>

            {/* Mid-Band Visualization: Daily Cost of Quality Trend (EvilCharts SVG defs + Custom Tooltip) */}
            <section className="rounded-xl border border-slate-200 bg-white overflow-hidden">
              <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-200 px-5 py-3.5">
                <div className="flex flex-wrap items-center gap-2.5">
                  <h2 className="text-sm font-semibold text-slate-900">
                    Daily Cost of Quality Trend
                  </h2>
                  <span className="rounded-md border border-slate-200 bg-slate-50 px-2 py-0.5 font-mono-num text-[10px] font-semibold uppercase tracking-wider text-slate-500">
                    From MRB Cost Ledger · {data.periodDays}D
                  </span>
                </div>
                <div className="flex items-center gap-3 text-[11px] text-slate-500">
                  <span className="inline-flex items-center gap-1.5">
                    <span
                      className="h-2.5 w-2.5 rounded-xs"
                      style={{ backgroundColor: preset.brand }}
                    />
                    Today
                  </span>
                  <span className="inline-flex items-center gap-1.5">
                    <span className="h-2.5 w-2.5 rounded-xs bg-rose-500" />
                    Critical Day
                  </span>
                  <span className="inline-flex items-center gap-1.5">
                    <span className="h-2.5 w-2.5 rounded-xs border border-slate-300 bg-slate-200" />
                    Prior Days
                  </span>
                </div>
              </div>
              <div className="p-4 h-[260px]">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart
                    data={dailyChartData}
                    margin={{ top: 8, right: 8, left: 0, bottom: 0 }}
                  >
                    <defs>
                      <pattern
                        id="coq-prior-hatch"
                        width="6"
                        height="6"
                        patternTransform="rotate(45 0 0)"
                        patternUnits="userSpaceOnUse"
                      >
                        <rect width="6" height="6" fill="#E2E8F0" />
                        <line
                          x1="0"
                          y1="0"
                          x2="0"
                          y2="6"
                          stroke="#CBD5E1"
                          strokeWidth="2"
                        />
                      </pattern>
                      <linearGradient id="coq-today-grad" x1="0" y1="0" x2="0" y2="1">
                        <stop offset="0%" stopColor={preset.brand} stopOpacity={1} />
                        <stop offset="100%" stopColor={preset.brand} stopOpacity={0.72} />
                      </linearGradient>
                      <linearGradient id="coq-critical-grad" x1="0" y1="0" x2="0" y2="1">
                        <stop offset="0%" stopColor="#F43F5E" stopOpacity={0.96} />
                        <stop offset="100%" stopColor="#E11D48" stopOpacity={0.72} />
                      </linearGradient>
                    </defs>
                    <CartesianGrid
                      stroke="#E5E7EB"
                      strokeDasharray="3 3"
                      vertical={false}
                    />
                    <XAxis
                      dataKey="day"
                      tick={{ fontSize: 11, fill: "#6B7280" }}
                      tickLine={false}
                      axisLine={{ stroke: "#E5E7EB" }}
                      minTickGap={22}
                    />
                    <YAxis
                      tick={{ fontSize: 11, fill: "#6B7280" }}
                      tickLine={false}
                      axisLine={false}
                      tickFormatter={(v) =>
                        `$${v >= 1000 ? `${(v / 1000).toFixed(1)}k` : v}`
                      }
                    />
                    <Tooltip
                      cursor={{ fill: "rgba(15, 23, 42, 0.04)" }}
                      content={
                        <CoqChartTooltip mode="daily" brandColor={preset.brand} />
                      }
                    />
                    <Bar
                      dataKey="totalCost"
                      name="Total CoQ"
                      radius={[4, 4, 0, 0]}
                      activeBar={ACTIVE_BAR_STYLE}
                      animationDuration={420}
                      animationEasing="ease-out"
                    >
                      {dailyChartData.map((entry) => {
                        const fill = entry.isLatest
                          ? "url(#coq-today-grad)"
                          : entry.criticalCount > 0
                            ? "url(#coq-critical-grad)"
                            : "url(#coq-prior-hatch)";
                        return <Cell key={entry.date} fill={fill} />;
                      })}
                    </Bar>
                  </BarChart>
                </ResponsiveContainer>
              </div>
            </section>

            {/* Plant 04 Live Spatial Floor Map */}
            <PlantFloorMap
              floorCells={floorCells}
              selectedWorkCenterId={workCenterId}
              onSelectWorkCenter={setWorkCenterId}
              periodDays={data.periodDays}
            />

            {/* 3-Column Breakdown Charts */}
            <div className="grid gap-4 lg:grid-cols-3">
              {/* By Defect Mode */}
              <section className="rounded-xl border border-slate-200 bg-white overflow-hidden">
                <div className="border-b border-slate-200 px-4 py-3">
                  <h2 className="micro-label">CoQ by Defect Mode</h2>
                </div>
                <div className="p-3 h-[240px]">
                  <ResponsiveContainer width="100%" height="100%">
                    <BarChart
                      data={data.charts.byDefectType}
                      layout="vertical"
                      margin={{ top: 4, right: 12, left: 6, bottom: 4 }}
                    >
                      <CartesianGrid
                        stroke="#E5E7EB"
                        strokeDasharray="3 3"
                        horizontal={false}
                      />
                      <XAxis
                        type="number"
                        tick={{ fontSize: 10, fill: "#6B7280" }}
                        tickLine={false}
                        axisLine={{ stroke: "#E5E7EB" }}
                        tickFormatter={(v) =>
                          `$${v >= 1000 ? `${(v / 1000).toFixed(0)}k` : v}`
                        }
                      />
                      <YAxis
                        type="category"
                        dataKey="label"
                        width={98}
                        tick={{ fontSize: 10, fill: "#374151" }}
                        tickLine={false}
                        axisLine={false}
                      />
                      <Tooltip
                        cursor={{ fill: "rgba(15, 23, 42, 0.04)" }}
                        content={
                          <CoqChartTooltip mode="breakdown" brandColor={preset.brand} />
                        }
                      />
                      <Bar
                        dataKey="scrapCost"
                        name="Scrap"
                        stackId="a"
                        fill="#E11D48"
                        activeBar={ACTIVE_BAR_STYLE}
                        animationDuration={420}
                        animationEasing="ease-out"
                      />
                      <Bar
                        dataKey="reworkCost"
                        name="Rework"
                        stackId="a"
                        fill={preset.brand}
                        radius={[0, 3, 3, 0]}
                        activeBar={ACTIVE_BAR_STYLE}
                        animationDuration={420}
                        animationEasing="ease-out"
                      />
                    </BarChart>
                  </ResponsiveContainer>
                </div>
              </section>

              {/* By Work Center */}
              <section className="rounded-xl border border-slate-200 bg-white overflow-hidden">
                <div className="flex items-center justify-between border-b border-slate-200 px-4 py-3">
                  <h2 className="micro-label">CoQ by Work Center</h2>
                  <Link
                    href="/qr"
                    className="t-focus rounded text-[11px] font-semibold hover:underline"
                    style={{ color: "var(--brand-text)" }}
                  >
                    QR Stations →
                  </Link>
                </div>
                <div className="p-3 h-[240px]">
                  <ResponsiveContainer width="100%" height="100%">
                    <BarChart
                      data={data.charts.byWorkCenter}
                      margin={{ top: 6, right: 8, left: 0, bottom: 4 }}
                    >
                      <CartesianGrid
                        stroke="#E5E7EB"
                        strokeDasharray="3 3"
                        vertical={false}
                      />
                      <XAxis
                        dataKey="code"
                        tick={{ fontSize: 10, fill: "#374151", fontWeight: 600 }}
                        tickLine={false}
                        axisLine={{ stroke: "#E5E7EB" }}
                      />
                      <YAxis
                        tick={{ fontSize: 10, fill: "#6B7280" }}
                        tickLine={false}
                        axisLine={false}
                        tickFormatter={(v) =>
                          `$${v >= 1000 ? `${(v / 1000).toFixed(0)}k` : v}`
                        }
                      />
                      <Tooltip
                        cursor={{ fill: "rgba(15, 23, 42, 0.04)" }}
                        content={
                          <CoqChartTooltip
                            mode="breakdown"
                            brandColor={preset.brand}
                            resolveLabel={(code) => {
                              const wc = data.charts.byWorkCenter.find(
                                (w) => w.code === code
                              );
                              return wc ? `${wc.code} — ${wc.name}` : code;
                            }}
                          />
                        }
                      />
                      <Bar
                        dataKey="scrapCost"
                        name="Scrap"
                        stackId="a"
                        fill="#E11D48"
                        activeBar={ACTIVE_BAR_STYLE}
                        animationDuration={420}
                        animationEasing="ease-out"
                      />
                      <Bar
                        dataKey="reworkCost"
                        name="Rework"
                        stackId="a"
                        fill={preset.brand}
                        radius={[3, 3, 0, 0]}
                        activeBar={ACTIVE_BAR_STYLE}
                        animationDuration={420}
                        animationEasing="ease-out"
                      />
                    </BarChart>
                  </ResponsiveContainer>
                </div>
              </section>

              {/* By Operating Shift */}
              <section className="rounded-xl border border-slate-200 bg-white overflow-hidden">
                <div className="border-b border-slate-200 px-4 py-3">
                  <h2 className="micro-label">CoQ by Shift</h2>
                </div>
                <div className="p-3 h-[240px]">
                  <ResponsiveContainer width="100%" height="100%">
                    <BarChart
                      data={data.charts.byShift}
                      margin={{ top: 6, right: 8, left: 0, bottom: 4 }}
                    >
                      <CartesianGrid
                        stroke="#E5E7EB"
                        strokeDasharray="3 3"
                        vertical={false}
                      />
                      <XAxis
                        dataKey="label"
                        tick={{ fontSize: 10, fill: "#374151", fontWeight: 600 }}
                        tickLine={false}
                        axisLine={{ stroke: "#E5E7EB" }}
                      />
                      <YAxis
                        tick={{ fontSize: 10, fill: "#6B7280" }}
                        tickLine={false}
                        axisLine={false}
                        tickFormatter={(v) =>
                          `$${v >= 1000 ? `${(v / 1000).toFixed(0)}k` : v}`
                        }
                      />
                      <Tooltip
                        cursor={{ fill: "rgba(15, 23, 42, 0.04)" }}
                        content={
                          <CoqChartTooltip mode="breakdown" brandColor={preset.brand} />
                        }
                      />
                      <Legend wrapperStyle={{ fontSize: "11px" }} />
                      <Bar
                        dataKey="scrapCost"
                        name="Scrap"
                        fill="#E11D48"
                        radius={[3, 3, 0, 0]}
                        activeBar={ACTIVE_BAR_STYLE}
                        animationDuration={420}
                        animationEasing="ease-out"
                      />
                      <Bar
                        dataKey="reworkCost"
                        name="Rework"
                        fill={preset.brand}
                        radius={[3, 3, 0, 0]}
                        activeBar={ACTIVE_BAR_STYLE}
                        animationDuration={420}
                        animationEasing="ease-out"
                      />
                    </BarChart>
                  </ResponsiveContainer>
                </div>
              </section>
            </div>

            {/* Master Highest-Impact Part Numbers Table */}
            <section className="rounded-xl border border-slate-200 bg-white overflow-hidden">
              <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-200 px-5 py-3.5">
                <h2 className="text-sm font-semibold text-slate-900">
                  Highest-impact part numbers
                </h2>
                <span className="text-[11px] font-medium text-slate-500">
                  Click a part to view containment ROI
                </span>
              </div>
              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs">
                  <thead className="border-b border-slate-200 bg-[#F8F9FB] text-[10px] font-semibold uppercase tracking-wider text-slate-500">
                    <tr>
                      <th className="px-5 py-2.5">Part Number &amp; Customer</th>
                      <th className="px-3 py-2.5">Risk Tier</th>
                      <th className="px-3 py-2.5 text-right">NCRs</th>
                      <th className="px-3 py-2.5 text-right">Units</th>
                      <th className="px-5 py-2.5 text-right">Total CoQ</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {data.topCostlyParts.map((part) => {
                      const isRowSelected =
                        selectedPart?.partNumber === part.partNumber;
                      const isHighImpact = part.totalCost >= 5000;
                      const isWatch = part.totalCost >= 2000 && !isHighImpact;

                      return (
                        <tr
                          key={part.partNumber}
                          tabIndex={0}
                          aria-selected={isRowSelected}
                          onClick={() => setSelectedPartNumber(part.partNumber)}
                          onKeyDown={(e) => {
                            if (e.key === "Enter" || e.key === " ") {
                              e.preventDefault();
                              setSelectedPartNumber(part.partNumber);
                            }
                          }}
                          className={`t-focus cursor-pointer transition-colors duration-150 ${
                            isRowSelected
                              ? "border-l-[3px] border-l-[var(--brand)] bg-[var(--brand-soft)]/40"
                              : "border-l-[3px] border-l-transparent hover:bg-slate-50"
                          }`}
                        >
                          <td className="px-5 py-3">
                            <p className="font-mono-num text-xs font-semibold text-slate-900">
                              {part.partNumber}
                            </p>
                            <p className="text-[11px] text-slate-500 truncate max-w-[260px]">
                              {part.name} · {part.customer}
                            </p>
                          </td>
                          <td className="px-3 py-3">
                            {isHighImpact ? (
                              <span className="inline-flex items-center gap-1 rounded-full border border-rose-200 bg-rose-50 px-2 py-0.5 text-[10px] font-semibold text-rose-800">
                                High Impact
                              </span>
                            ) : isWatch ? (
                              <span className="inline-flex items-center gap-1 rounded-full border border-amber-200 bg-amber-50 px-2 py-0.5 text-[10px] font-semibold text-amber-800">
                                Watch
                              </span>
                            ) : (
                              <span className="inline-flex items-center gap-1 rounded-full border border-emerald-200 bg-emerald-50 px-2 py-0.5 text-[10px] font-semibold text-emerald-800">
                                Contained
                              </span>
                            )}
                          </td>
                          <td className="px-3 py-3 text-right font-mono-num text-slate-700">
                            {part.count}
                          </td>
                          <td className="px-3 py-3 text-right font-mono-num text-slate-700">
                            {formatNumber(part.units)}
                          </td>
                          <td className="px-5 py-3 text-right font-mono-num font-bold text-rose-700">
                            {formatCurrency(part.totalCost)}
                          </td>
                        </tr>
                      );
                    })}
                    {data.topCostlyParts.length === 0 && (
                      <tr>
                        <td
                          colSpan={5}
                          className="px-5 py-8 text-center text-xs text-slate-500"
                        >
                          No defect records match the current filter selection.
                        </td>
                      </tr>
                    )}
                  </tbody>
                </table>
              </div>
            </section>
          </div>

          {/* ZONE C: Right-Hand Context & Action Drawer */}
          <aside className="w-full xl:w-[360px] shrink-0 space-y-4">
            {/* 1. P&L Gross Margin Impact Card */}
            <section className="rounded-xl border border-slate-200 bg-white overflow-hidden">
              <div className="border-b border-slate-200 px-4 py-3.5">
                <div className="flex items-center justify-between gap-2">
                  <span className="rounded-md border border-slate-200 bg-slate-50 px-2 py-0.5 font-mono-num text-[10px] font-semibold uppercase tracking-wider text-slate-500">
                    From ERP Cost Ledger · {data.periodDays}D
                  </span>
                  <span className="inline-flex items-center gap-1 rounded-full border border-rose-200 bg-rose-50 px-2 py-0.5 font-mono-num text-[11px] font-semibold text-rose-800">
                    <TrendingDown className="h-3 w-3" />-{data.pnl.marginErosionBps} bps
                  </span>
                </div>
                <h2 className="mt-2 text-sm font-semibold text-slate-900">
                  P&amp;L Gross Margin Impact
                </h2>
              </div>

              <div className="divide-y divide-slate-100 px-4 text-xs">
                <div className="flex items-center justify-between py-2.5">
                  <span className="text-slate-600">Period Shipped Revenue</span>
                  <span className="font-mono-num font-semibold text-slate-900">
                    {formatCurrency(data.pnl.periodRevenue)}
                  </span>
                </div>
                <div className="flex items-center justify-between py-2.5">
                  <span className="text-slate-500">Standard COGS ({cogsPct}%)</span>
                  <span className="font-mono-num text-slate-600">
                    ({formatCurrency(data.pnl.standardCogs)})
                  </span>
                </div>
                <div className="flex items-center justify-between py-2.5 bg-slate-50 -mx-4 px-4">
                  <span className="font-semibold text-slate-800">
                    Standard GP ({data.pnl.standardGrossMarginPct.toFixed(1)}%)
                  </span>
                  <span className="font-mono-num font-bold text-slate-900">
                    {formatCurrency(data.pnl.standardGrossProfit)}
                  </span>
                </div>
                <div className="flex items-center justify-between py-2.5">
                  <span className="text-rose-700 font-medium">Direct Scrap Write-Offs</span>
                  <span className="font-mono-num font-semibold text-rose-700">
                    ({formatCurrency(data.pnl.scrapMaterialWriteOff)})
                  </span>
                </div>
                <div className="flex items-center justify-between py-2.5">
                  <span className="text-amber-800 font-medium">Rework Labor Variance</span>
                  <span className="font-mono-num font-semibold text-amber-800">
                    ({formatCurrency(data.pnl.reworkLaborVariance)})
                  </span>
                </div>
                <div className="flex items-center justify-between py-3">
                  <div>
                    <p className="text-sm font-bold text-slate-900">
                      Net Realized GP
                    </p>
                    <p className="font-mono-num text-[11px] text-slate-500">
                      {data.pnl.netGrossMarginPct.toFixed(2)}% net · CoQ{" "}
                      {data.pnl.coqPctOfRevenue.toFixed(2)}% rev
                    </p>
                  </div>
                  <span className="font-mono-num text-base font-bold text-slate-900">
                    {formatCurrency(data.pnl.netGrossProfit)}
                  </span>
                </div>
              </div>

              <div className="border-t border-slate-100 bg-[#F8F9FB] px-4 py-3">
                <div className="h-2 w-full overflow-hidden rounded-full bg-slate-200 flex">
                  <div
                    className="bg-rose-600 transition-[width] duration-300 ease-out"
                    style={{
                      width: `${
                        data.pnl.totalCoqImpact > 0
                          ? (data.pnl.scrapMaterialWriteOff / data.pnl.totalCoqImpact) * 100
                          : 50
                      }%`,
                    }}
                  />
                  <div
                    className="transition-[width] duration-300 ease-out"
                    style={{
                      backgroundColor: preset.brand,
                      width: `${
                        data.pnl.totalCoqImpact > 0
                          ? (data.pnl.reworkLaborVariance / data.pnl.totalCoqImpact) * 100
                          : 50
                      }%`,
                    }}
                  />
                </div>
                <div className="mt-2 flex items-center justify-between text-[11px] text-slate-500">
                  <span>Scrap vs. Rework</span>
                  <Link
                    href="/config"
                    className="t-focus rounded font-semibold hover:underline"
                    style={{ color: "var(--brand-text)" }}
                  >
                    Edit baselines →
                  </Link>
                </div>
              </div>
            </section>

            {/* 2. Recommended Containment Callout (Soft Green, Smooth Panel Swap) */}
            {selectedPart && (
              <section
                key={selectedPart.partNumber}
                className="t-panel-swap rounded-xl border border-emerald-200 bg-emerald-50 p-4 text-emerald-950"
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="inline-flex items-center gap-1.5 text-[10px] font-bold uppercase tracking-wider text-emerald-800">
                    <Sparkles className="h-3.5 w-3.5 text-emerald-700" />
                    Recommended Containment
                  </span>
                  <span className="rounded-full border border-emerald-300 bg-white px-2 py-0.5 font-mono-num text-[10px] font-semibold text-emerald-800">
                    +{projectedRecovery.bps} bps
                  </span>
                </div>
                <p className="mt-2 text-xs leading-relaxed text-emerald-950">
                  Targeting{" "}
                  <strong className="font-mono-num">{selectedPart.partNumber}</strong>{" "}
                  ({selectedPart.name})
                  {topWorkCenter ? (
                    <>
                      {" "}
                      with in-process fixture checks on{" "}
                      <strong className="font-mono-num">{topWorkCenter.code}</strong>
                    </>
                  ) : null}
                  {topDefectMode ? (
                    <>
                      {" "}
                      for <strong>{topDefectMode.label}</strong>
                    </>
                  ) : null}{" "}
                  recovers an estimated{" "}
                  <strong className="font-mono-num">
                    {formatCurrency(projectedRecovery.dollars, true)}
                  </strong>{" "}
                  per {data.periodDays}d cycle.
                </p>
              </section>
            )}

            {/* 3. Open MRB Exposure Callout (Soft Amber) */}
            {data.kpis.pendingMaterialExposure > 0 && (
              <section className="rounded-xl border border-amber-200 bg-amber-50 p-4 text-amber-950">
                <div className="flex items-center gap-1.5 text-[10px] font-bold uppercase tracking-wider text-amber-900">
                  <AlertTriangle className="h-3.5 w-3.5 text-amber-700" />
                  Open MRB Exposure
                </div>
                <p className="mt-1.5 text-xs leading-relaxed text-amber-950">
                  <strong className="font-mono-num">{data.kpis.pendingCount} NCRs</strong>{" "}
                  holding{" "}
                  <strong className="font-mono-num">
                    {formatCurrency(data.kpis.pendingMaterialExposure)}
                  </strong>{" "}
                  in quarantined WIP inventory require disposition approval before month-end close.
                </p>
              </section>
            )}

            {/* 4. Live Critical SMS Preview & Quick Actions */}
            <section className="rounded-xl border border-slate-200 bg-white overflow-hidden">
              <div className="flex items-center justify-between border-b border-slate-200 px-4 py-3">
                <div>
                  <h2 className="text-sm font-semibold text-slate-900">
                    Critical SMS Escalations
                  </h2>
                  <p className="text-[11px] text-slate-500">
                    Auto-paged at severity ≥ {criticalThreshold}
                  </p>
                </div>
                <Link
                  href="/alerts"
                  className="t-focus rounded text-xs font-semibold hover:underline"
                  style={{ color: "var(--brand-text)" }}
                >
                  All Alerts →
                </Link>
              </div>

              <div className="saas-scroll divide-y divide-slate-100 max-h-[280px] overflow-y-auto">
                {data.recentAlerts.slice(0, 5).map((alert) => (
                  <div
                    key={alert.id}
                    className="px-4 py-3 hover:bg-slate-50/70 transition-colors duration-150"
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div className="min-w-0">
                        <div className="flex flex-wrap items-center gap-1.5">
                          <Link
                            href={`/disposition?ticket=${encodeURIComponent(alert.defectLog.ticketNumber)}`}
                            className="t-focus rounded font-mono-num text-xs font-semibold text-slate-900 hover:underline"
                          >
                            {alert.defectLog.ticketNumber}
                          </Link>
                          <SeverityBadge
                            severity="CRITICAL"
                            score={alert.defectLog.severityScore}
                          />
                        </div>
                        <p className="mt-1 text-xs text-slate-600 truncate">
                          {alert.recipientName} ·{" "}
                          <span className="font-mono-num text-slate-400">
                            {alert.defectLog.workCenter.code}
                          </span>
                        </p>
                        <p className="mt-0.5 font-mono-num text-[10px] text-slate-400">
                          {formatShortDate(alert.createdAt)}
                        </p>
                      </div>

                      <div className="shrink-0">
                        {alert.acknowledgedAt ? (
                          <span className="inline-flex items-center gap-1 rounded-full border border-emerald-200 bg-emerald-50 px-2 py-0.5 text-[10px] font-semibold text-emerald-800">
                            <CheckCircle2 className="h-3 w-3" />
                            Ack
                          </span>
                        ) : (
                          <button
                            type="button"
                            disabled={ackingId === alert.id}
                            onClick={() =>
                              handleAcknowledge(alert.id, alert.recipientName)
                            }
                            className="t-press t-focus rounded-lg border border-rose-200 bg-rose-50 px-2 py-1 text-[11px] font-semibold text-rose-800 hover:bg-rose-100 disabled:opacity-50 cursor-pointer"
                          >
                            {ackingId === alert.id ? "…" : "Acknowledge"}
                          </button>
                        )}
                      </div>
                    </div>
                  </div>
                ))}
                {data.recentAlerts.length === 0 && (
                  <div className="px-4 py-6 text-center text-xs text-slate-500">
                    No critical SMS escalations recorded.
                  </div>
                )}
              </div>

              {/* Paired Bottom Action Buttons */}
              <div className="grid grid-cols-2 gap-2 border-t border-slate-200 bg-[#F8F9FB] p-3">
                <a
                  href={`/api/export?format=sap-json&days=${days}`}
                  download
                  className="t-press t-focus inline-flex items-center justify-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50"
                >
                  <FileJson className="h-3.5 w-3.5 text-slate-400" />
                  Export SAP JSON
                </a>
                <Link
                  href="/disposition"
                  className="t-press t-focus inline-flex items-center justify-center gap-1.5 rounded-lg px-3 py-2 text-xs font-semibold text-white hover:opacity-95"
                  style={{ backgroundColor: "var(--brand)" }}
                >
                  Open MRB Queue
                </Link>
              </div>
            </section>
          </aside>
        </div>
      )}
    </div>
  );
}
