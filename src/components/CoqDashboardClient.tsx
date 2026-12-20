"use client";

import React, { useCallback, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import {
  ResponsiveContainer,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  Legend,
  AreaChart,
  Area,
} from "recharts";
import {
  DollarSign,
  Trash2,
  Wrench,
  AlertOctagon,
  Clock,
  TrendingDown,
  RefreshCw,
  BellRing,
  CheckCircle2,
  ArrowUpRight,
  SlidersHorizontal,
  QrCode,
  Download,
  FileJson,
  Sliders,
} from "lucide-react";
import { formatCurrency, formatDayLabel, formatNumber, formatShortDate } from "@/lib/format";
import { SHIFTS } from "@/lib/constants";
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

export function CoqDashboardClient() {
  const [days, setDays] = useState<number>(30);
  const [workCenterId, setWorkCenterId] = useState<string>("ALL");
  const [shift, setShift] = useState<string>("ALL");
  const [severity, setSeverity] = useState<string>("ALL");
  const [data, setData] = useState<DashboardResponse | null>(null);
  const [loading, setLoading] = useState<boolean>(true);
  const [error, setError] = useState<string | null>(null);
  const [ackingId, setAckingId] = useState<string | null>(null);
  const [isLightMode, setIsLightMode] = useState<boolean>(false);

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

  // Live refresh when FDE Demo Simulator or Reset runs
  useEffect(() => {
    const handleRefresh = () => {
      void loadDashboard();
    };
    window.addEventListener("qa102:refresh", handleRefresh);
    return () => window.removeEventListener("qa102:refresh", handleRefresh);
  }, [loadDashboard]);

  // Sync Recharts palette with Tactical Dark / Light toggle
  useEffect(() => {
    const syncTheme = () => {
      setIsLightMode(document.documentElement.getAttribute("data-theme") === "light");
    };
    syncTheme();
    window.addEventListener("qa102:theme-change", syncTheme);
    return () => window.removeEventListener("qa102:theme-change", syncTheme);
  }, []);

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

  // Synthesize safe floorCells fallback if backend payload omits them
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

  const chartPalette = useMemo(
    () =>
      isLightMode
        ? {
            grid: "#e2e8f0",
            axisLine: "#cbd5e1",
            tick: "#475569",
            labelTick: "#1e293b",
            tooltipBg: "#ffffff",
            tooltipBorder: "#cbd5e1",
            tooltipText: "#0f172a",
            cursorFill: "rgba(15, 23, 42, 0.05)",
            scrapStroke: "#e11d48",
            scrapFill: "#e11d48",
            reworkStroke: "#d97706",
            reworkFill: "#f59e0b",
          }
        : {
            grid: "#1e293b",
            axisLine: "#334155",
            tick: "#94a3b8",
            labelTick: "#cbd5e1",
            tooltipBg: "#0b1120",
            tooltipBorder: "#334155",
            tooltipText: "#f1f5f9",
            cursorFill: "rgba(148, 163, 184, 0.08)",
            scrapStroke: "#f43f5e",
            scrapFill: "#f43f5e",
            reworkStroke: "#fbbf24",
            reworkFill: "#fbbf24",
          },
    [isLightMode]
  );

  const tooltipStyle = useMemo(
    () => ({
      backgroundColor: chartPalette.tooltipBg,
      borderRadius: "10px",
      border: `1px solid ${chartPalette.tooltipBorder}`,
      color: chartPalette.tooltipText,
      fontSize: "12px",
      boxShadow: "0 12px 28px -8px rgba(2, 6, 23, 0.65)",
    }),
    [chartPalette]
  );

  const cogsPct = Math.round((data?.plantConfig?.standardCogsRatio ?? 0.64) * 100);
  const criticalThreshold = data?.plantConfig?.criticalThreshold ?? 70;

  return (
    <div className="space-y-6">
      {/* Executive Header & Tactical Control Strip */}
      <div className="flex flex-col gap-4 xl:flex-row xl:items-end xl:justify-between">
        <div>
          <div className="flex flex-wrap items-center gap-2 font-mono-num text-[11px] font-semibold uppercase tracking-widest text-cyan-400">
            <span>Executive Quality Finance</span>
            <span className="text-[var(--border-strong)]">•</span>
            <span className="text-[var(--text-muted)]">
              {data?.plantConfig?.plantName ?? "Plant 04 — Precision Manufacturing"}
            </span>
          </div>
          <h1 className="mt-1 text-2xl font-bold tracking-tight text-[var(--text-primary)] sm:text-3xl">
            Cost of Quality (CoQ) Command Center
          </h1>
          <p className="mt-1 text-sm text-[var(--text-muted)]">
            Real-time rollup of shop-floor scrap write-offs, rework labor variance, and Critical SMS/ERP escalations into plant gross margin.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {/* Date Window Switcher */}
          <div className="inline-flex rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-1">
            {[7, 14, 30].map((d) => (
              <button
                key={d}
                type="button"
                onClick={() => setDays(d)}
                className={`rounded-md px-2.5 py-1 font-mono-num text-xs font-bold transition-colors cursor-pointer ${
                  days === d
                    ? "bg-cyan-500/20 text-cyan-400 border border-cyan-500/40"
                    : "text-[var(--text-muted)] hover:text-[var(--text-primary)] border border-transparent"
                }`}
              >
                {d}D
              </button>
            ))}
          </div>

          {/* Work Center Filter */}
          <div className="inline-flex items-center gap-1.5 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-2.5 py-1.5">
            <SlidersHorizontal className="h-3.5 w-3.5 text-[var(--text-muted)]" />
            <select
              aria-label="Filter by work center"
              value={workCenterId}
              onChange={(e) => setWorkCenterId(e.target.value)}
              className="bg-transparent text-xs font-semibold text-[var(--text-primary)] focus:outline-none cursor-pointer"
            >
              <option value="ALL">All Work Centers</option>
              {data?.workCenters.map((wc) => (
                <option key={wc.id} value={wc.id}>
                  {wc.code} — {wc.name}
                </option>
              ))}
            </select>
          </div>

          {/* Shift Filter */}
          <select
            aria-label="Filter by shift"
            value={shift}
            onChange={(e) => setShift(e.target.value)}
            className="rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-2.5 py-1.5 text-xs font-semibold text-[var(--text-primary)] focus:outline-none cursor-pointer"
          >
            <option value="ALL">All Shifts</option>
            {SHIFTS.map((s) => (
              <option key={s.id} value={s.id}>
                {s.label}
              </option>
            ))}
          </select>

          {/* Severity Filter */}
          <select
            aria-label="Filter by severity"
            value={severity}
            onChange={(e) => setSeverity(e.target.value)}
            className="rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-2.5 py-1.5 text-xs font-semibold text-[var(--text-primary)] focus:outline-none cursor-pointer"
          >
            <option value="ALL">All Severities</option>
            <option value="CRITICAL">Critical Only</option>
            <option value="MAJOR">Major Only</option>
            <option value="MINOR">Minor Only</option>
          </select>

          {/* Finance & ERP Exports */}
          <a
            href={`/api/export?format=csv&days=${days}`}
            download
            className="inline-flex items-center gap-1.5 rounded-lg border border-emerald-500/35 bg-emerald-500/12 px-2.5 py-1.5 text-xs font-semibold text-emerald-400 transition-colors hover:bg-emerald-500/20"
          >
            <Download className="h-3.5 w-3.5" />
            Export Finance CSV
          </a>

          <a
            href={`/api/export?format=sap-json&days=${days}`}
            download
            className="inline-flex items-center gap-1.5 rounded-lg border border-sky-500/35 bg-sky-500/12 px-2.5 py-1.5 text-xs font-semibold text-sky-400 transition-colors hover:bg-sky-500/20"
          >
            <FileJson className="h-3.5 w-3.5" />
            Export SAP JSON
          </a>

          <Link
            href="/config"
            className="inline-flex items-center gap-1.5 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-2.5 py-1.5 text-xs font-semibold text-[var(--text-secondary)] transition-colors hover:border-cyan-500/45 hover:text-cyan-400"
          >
            <Sliders className="h-3.5 w-3.5" />
            Tune Baselines
          </Link>

          <button
            type="button"
            onClick={loadDashboard}
            disabled={loading}
            className="inline-flex items-center gap-1.5 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-2.5 py-1.5 text-xs font-semibold text-[var(--text-secondary)] hover:border-[var(--border-strong)] hover:text-[var(--text-primary)] disabled:opacity-50 cursor-pointer"
          >
            <RefreshCw className={`h-3.5 w-3.5 ${loading ? "animate-spin" : ""}`} />
            Refresh
          </button>
        </div>
      </div>

      {error && (
        <div className="rounded-xl border border-red-500/40 bg-red-500/12 p-4 text-sm text-red-300">
          {error}
        </div>
      )}

      {!data && loading ? (
        <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-5">
          {Array.from({ length: 5 }).map((_, i) => (
            <div
              key={i}
              className="tactical-panel h-28 animate-pulse rounded-xl p-5"
            />
          ))}
        </div>
      ) : null}

      {data && (
        <>
          {/* Luminous KPI Strip */}
          <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-5">
            <div className="tactical-panel relative overflow-hidden rounded-xl p-5">
              <div className="absolute inset-x-0 top-0 h-[2px] bg-gradient-to-r from-cyan-400 via-sky-500 to-transparent" />
              <div className="flex items-center justify-between">
                <span className="text-[11px] font-bold uppercase tracking-wider text-[var(--text-muted)]">
                  Total CoQ ({data.periodDays}D)
                </span>
                <div className="rounded-lg border border-cyan-500/30 bg-cyan-500/12 p-1.5 text-cyan-400">
                  <DollarSign className="h-4 w-4" />
                </div>
              </div>
              <p className="mt-2 font-mono-num text-2xl font-bold text-[var(--text-primary)]">
                {formatCurrency(data.kpis.totalCoq)}
              </p>
              <p className="mt-1 text-xs text-[var(--text-muted)]">
                Annualized:{" "}
                <span className="font-mono-num font-semibold text-cyan-400">
                  {formatCurrency(data.kpis.annualizedCoqRunRate, true)}/yr
                </span>
              </p>
            </div>

            <div className="tactical-panel relative overflow-hidden rounded-xl p-5">
              <div className="absolute inset-x-0 top-0 h-[2px] bg-gradient-to-r from-rose-500 via-red-500 to-transparent" />
              <div className="flex items-center justify-between">
                <span className="text-[11px] font-bold uppercase tracking-wider text-[var(--text-muted)]">
                  Scrap Write-Offs
                </span>
                <div className="rounded-lg border border-rose-500/30 bg-rose-500/12 p-1.5 text-rose-400">
                  <Trash2 className="h-4 w-4" />
                </div>
              </div>
              <p className="mt-2 font-mono-num text-2xl font-bold text-rose-400">
                {formatCurrency(data.kpis.totalScrapCost)}
              </p>
              <p className="mt-1 text-xs text-[var(--text-muted)]">
                <span className="font-mono-num font-semibold text-[var(--text-primary)]">
                  {data.kpis.scrapCount}
                </span>{" "}
                scrapped lots (
                {data.kpis.totalCoq > 0
                  ? Math.round((data.kpis.totalScrapCost / data.kpis.totalCoq) * 100)
                  : 0}
                % of CoQ)
              </p>
            </div>

            <div className="tactical-panel relative overflow-hidden rounded-xl p-5">
              <div className="absolute inset-x-0 top-0 h-[2px] bg-gradient-to-r from-amber-400 via-orange-400 to-transparent" />
              <div className="flex items-center justify-between">
                <span className="text-[11px] font-bold uppercase tracking-wider text-[var(--text-muted)]">
                  Rework Labor
                </span>
                <div className="rounded-lg border border-amber-500/30 bg-amber-500/12 p-1.5 text-amber-400">
                  <Wrench className="h-4 w-4" />
                </div>
              </div>
              <p className="mt-2 font-mono-num text-2xl font-bold text-amber-400">
                {formatCurrency(data.kpis.totalReworkLaborCost)}
              </p>
              <p className="mt-1 text-xs text-[var(--text-muted)]">
                <span className="font-mono-num font-semibold text-[var(--text-primary)]">
                  {data.kpis.reworkCount}
                </span>{" "}
                rework orders (
                {data.kpis.totalCoq > 0
                  ? Math.round((data.kpis.totalReworkLaborCost / data.kpis.totalCoq) * 100)
                  : 0}
                % of CoQ)
              </p>
            </div>

            <div className="tactical-panel relative overflow-hidden rounded-xl p-5">
              <div className="absolute inset-x-0 top-0 h-[2px] bg-gradient-to-r from-red-500 via-rose-500 to-transparent" />
              <div className="flex items-center justify-between">
                <span className="text-[11px] font-bold uppercase tracking-wider text-[var(--text-muted)]">
                  Critical / Line-Stops
                </span>
                <div className="rounded-lg border border-red-500/35 bg-red-500/15 p-1.5 text-red-400">
                  <AlertOctagon className="h-4 w-4" />
                </div>
              </div>
              <p className="mt-2 font-mono-num text-2xl font-bold text-[var(--text-primary)]">
                {data.kpis.criticalCount}
                <span className="ml-1.5 text-sm font-normal text-[var(--text-muted)]">
                  / {data.kpis.totalDefects} NCRs
                </span>
              </p>
              <p className="mt-1 text-xs text-[var(--text-muted)]">
                <span className="font-mono-num font-semibold text-red-400">
                  {data.kpis.lineStopCount}
                </span>{" "}
                line stops • {formatNumber(data.kpis.totalUnitsAffected)} pcs
              </p>
            </div>

            <Link
              href="/disposition"
              className="tactical-panel group relative overflow-hidden rounded-xl p-5 transition-all hover:border-sky-500/50"
            >
              <div className="absolute inset-x-0 top-0 h-[2px] bg-gradient-to-r from-sky-400 via-indigo-400 to-transparent" />
              <div className="flex items-center justify-between">
                <span className="text-[11px] font-bold uppercase tracking-wider text-[var(--text-muted)]">
                  Pending MRB Queue
                </span>
                <div className="rounded-lg border border-sky-500/30 bg-sky-500/12 p-1.5 text-sky-400 group-hover:bg-sky-500/20">
                  <Clock className="h-4 w-4" />
                </div>
              </div>
              <div className="mt-2 flex items-baseline justify-between">
                <p className="font-mono-num text-2xl font-bold text-[var(--text-primary)]">
                  {data.kpis.pendingCount}
                </p>
                <span className="inline-flex items-center text-xs font-semibold text-sky-400 group-hover:underline">
                  Review <ArrowUpRight className="h-3.5 w-3.5" />
                </span>
              </div>
              <p className="mt-1 text-xs text-[var(--text-muted)]">
                At-risk exposure:{" "}
                <span className="font-mono-num font-semibold text-amber-400">
                  {formatCurrency(data.kpis.pendingMaterialExposure)}
                </span>
              </p>
            </Link>
          </div>

          {/* Live Plant 04 Spatial Floor Map */}
          <PlantFloorMap
            floorCells={floorCells}
            selectedWorkCenterId={workCenterId}
            onSelectWorkCenter={setWorkCenterId}
            periodDays={data.periodDays}
          />

          {/* Executive P&L Impact Rollup + Daily CoQ Trend Chart */}
          <div className="grid gap-6 lg:grid-cols-12">
            {/* P&L Financial Impact Statement */}
            <div className="tactical-panel lg:col-span-5 rounded-xl flex flex-col">
              <div className="border-b border-[var(--border-subtle)] px-5 py-4 flex items-center justify-between gap-2">
                <div>
                  <h2 className="text-base font-bold text-[var(--text-primary)]">
                    P&amp;L Gross Margin Impact
                  </h2>
                  <p className="text-xs text-[var(--text-muted)]">
                    {data.periodDays}-day manufacturing profit &amp; loss variance statement
                  </p>
                </div>
                <span className="inline-flex shrink-0 items-center gap-1 rounded-full border border-rose-500/40 bg-rose-500/15 px-2.5 py-1 text-xs font-bold text-rose-400 font-mono-num">
                  <TrendingDown className="h-3.5 w-3.5" />-{data.pnl.marginErosionBps} bps
                </span>
              </div>

              <div className="p-5 flex-1 flex flex-col justify-between space-y-4">
                <div className="divide-y divide-[var(--border-subtle)] text-sm">
                  <div className="flex items-center justify-between py-2.5">
                    <span className="font-medium text-[var(--text-secondary)]">
                      Period Shipped Plant Revenue
                    </span>
                    <span className="font-mono-num font-semibold text-[var(--text-primary)]">
                      {formatCurrency(data.pnl.periodRevenue)}
                    </span>
                  </div>
                  <div className="flex items-center justify-between py-2.5">
                    <span className="text-[var(--text-muted)]">
                      Less: Standard Manufacturing COGS ({cogsPct}%)
                    </span>
                    <span className="font-mono-num text-[var(--text-secondary)]">
                      ({formatCurrency(data.pnl.standardCogs)})
                    </span>
                  </div>
                  <div className="flex items-center justify-between py-2.5 bg-[var(--bg-recessed)] px-2.5 -mx-2.5 rounded-md">
                    <span className="font-semibold text-[var(--text-primary)]">
                      Standard Gross Profit ({data.pnl.standardGrossMarginPct.toFixed(2)}%)
                    </span>
                    <span className="font-mono-num font-bold text-[var(--text-primary)]">
                      {formatCurrency(data.pnl.standardGrossProfit)}
                    </span>
                  </div>
                  <div className="flex items-center justify-between py-2.5">
                    <span className="flex items-center gap-2 text-rose-400 font-medium">
                      <span className="h-2 w-2 rounded-full bg-rose-500" />
                      Less: Direct Scrap Material Write-Offs
                    </span>
                    <span className="font-mono-num font-semibold text-rose-400">
                      ({formatCurrency(data.pnl.scrapMaterialWriteOff)})
                    </span>
                  </div>
                  <div className="flex items-center justify-between py-2.5">
                    <span className="flex items-center gap-2 text-amber-400 font-medium">
                      <span className="h-2 w-2 rounded-full bg-amber-400" />
                      Less: Rework &amp; MRB Labor Variance
                    </span>
                    <span className="font-mono-num font-semibold text-amber-400">
                      ({formatCurrency(data.pnl.reworkLaborVariance)})
                    </span>
                  </div>
                  <div className="flex items-center justify-between pt-3.5 pb-1">
                    <div>
                      <p className="font-bold text-[var(--text-primary)]">
                        Net Realized Gross Profit
                      </p>
                      <p className="text-xs text-[var(--text-muted)]">
                        Net Margin: {data.pnl.netGrossMarginPct.toFixed(2)}% (CoQ ={" "}
                        {data.pnl.coqPctOfRevenue.toFixed(2)}% of Rev)
                      </p>
                    </div>
                    <span className="font-mono-num text-lg font-bold text-emerald-400">
                      {formatCurrency(data.pnl.netGrossProfit)}
                    </span>
                  </div>
                </div>

                {/* Margin Visual Split Bar */}
                <div className="tactical-recessed rounded-lg p-3">
                  <div className="flex items-center justify-between text-xs mb-1.5">
                    <span className="font-semibold text-[var(--text-secondary)]">
                      CoQ Cost Split (Scrap vs. Rework)
                    </span>
                    <span className="font-mono-num font-bold text-[var(--text-primary)]">
                      {formatCurrency(data.pnl.totalCoqImpact)}
                    </span>
                  </div>
                  <div className="h-2.5 w-full overflow-hidden rounded-full bg-slate-800/80 flex">
                    <div
                      className="bg-rose-500 transition-all"
                      style={{
                        width: `${
                          data.pnl.totalCoqImpact > 0
                            ? (data.pnl.scrapMaterialWriteOff / data.pnl.totalCoqImpact) * 100
                            : 50
                        }%`,
                      }}
                    />
                    <div
                      className="bg-amber-400 transition-all"
                      style={{
                        width: `${
                          data.pnl.totalCoqImpact > 0
                            ? (data.pnl.reworkLaborVariance / data.pnl.totalCoqImpact) * 100
                            : 50
                        }%`,
                      }}
                    />
                  </div>
                  <div className="mt-2 flex items-center justify-between text-[11px] text-[var(--text-muted)]">
                    <span className="flex items-center gap-1.5">
                      <span className="h-2 w-2 rounded-xs bg-rose-500" />
                      Scrap Material
                    </span>
                    <Link
                      href="/config"
                      className="font-semibold text-cyan-400 hover:underline"
                    >
                      Edit P&amp;L Baselines →
                    </Link>
                    <span className="flex items-center gap-1.5">
                      <span className="h-2 w-2 rounded-xs bg-amber-400" />
                      Rework Labor
                    </span>
                  </div>
                </div>
              </div>
            </div>

            {/* Daily CoQ Trend AreaChart */}
            <div className="tactical-panel lg:col-span-7 rounded-xl">
              <div className="border-b border-[var(--border-subtle)] px-5 py-4 flex items-center justify-between">
                <div>
                  <h2 className="text-base font-bold text-[var(--text-primary)]">
                    Daily Cost of Quality Trend
                  </h2>
                  <p className="text-xs text-[var(--text-muted)]">
                    Daily scrap material &amp; rework labor impact over the last {data.periodDays} days
                  </p>
                </div>
                <span className="rounded border border-[var(--border-subtle)] bg-[var(--bg-recessed)] px-2 py-0.5 text-xs font-mono-num text-[var(--text-muted)]">
                  USD ($)
                </span>
              </div>
              <div className="p-5 h-[335px]">
                <ResponsiveContainer width="100%" height="100%">
                  <AreaChart
                    data={data.charts.dailyTrend.map((d) => ({
                      ...d,
                      day: formatDayLabel(d.date),
                    }))}
                    margin={{ top: 8, right: 12, left: 0, bottom: 0 }}
                  >
                    <defs>
                      <linearGradient id="scrapGrad" x1="0" y1="0" x2="0" y2="1">
                        <stop offset="5%" stopColor="#f43f5e" stopOpacity={0.42} />
                        <stop offset="95%" stopColor="#f43f5e" stopOpacity={0.02} />
                      </linearGradient>
                      <linearGradient id="reworkGrad" x1="0" y1="0" x2="0" y2="1">
                        <stop offset="5%" stopColor="#fbbf24" stopOpacity={0.38} />
                        <stop offset="95%" stopColor="#fbbf24" stopOpacity={0.02} />
                      </linearGradient>
                    </defs>
                    <CartesianGrid
                      strokeDasharray="3 3"
                      stroke={chartPalette.grid}
                      vertical={false}
                    />
                    <XAxis
                      dataKey="day"
                      tick={{ fontSize: 11, fill: chartPalette.tick }}
                      tickLine={false}
                      axisLine={{ stroke: chartPalette.axisLine }}
                      minTickGap={20}
                    />
                    <YAxis
                      tick={{ fontSize: 11, fill: chartPalette.tick }}
                      tickLine={false}
                      axisLine={false}
                      tickFormatter={(v) => `$${v >= 1000 ? `${(v / 1000).toFixed(1)}k` : v}`}
                    />
                    <Tooltip
                      formatter={(value) => formatCurrency(Number(value))}
                      contentStyle={tooltipStyle}
                      itemStyle={{ color: chartPalette.tooltipText }}
                      labelStyle={{ color: chartPalette.tick, fontWeight: 600, marginBottom: 4 }}
                    />
                    <Legend
                      wrapperStyle={{ fontSize: "12px", color: chartPalette.tick }}
                    />
                    <Area
                      type="monotone"
                      dataKey="scrapCost"
                      name="Scrap Material ($)"
                      stackId="1"
                      stroke={chartPalette.scrapStroke}
                      strokeWidth={2}
                      fill="url(#scrapGrad)"
                    />
                    <Area
                      type="monotone"
                      dataKey="reworkCost"
                      name="Rework Labor ($)"
                      stackId="1"
                      stroke={chartPalette.reworkStroke}
                      strokeWidth={2}
                      fill="url(#reworkGrad)"
                    />
                  </AreaChart>
                </ResponsiveContainer>
              </div>
            </div>
          </div>

          {/* 3-Column Breakdown Charts */}
          <div className="grid gap-6 lg:grid-cols-3">
            {/* By Defect Type */}
            <div className="tactical-panel rounded-xl">
              <div className="border-b border-[var(--border-subtle)] px-5 py-4">
                <h2 className="text-base font-bold text-[var(--text-primary)]">
                  CoQ by Defect Type
                </h2>
                <p className="text-xs text-[var(--text-muted)]">
                  Pareto financial impact across root defect modes
                </p>
              </div>
              <div className="p-4 h-[300px]">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart
                    data={data.charts.byDefectType}
                    layout="vertical"
                    margin={{ top: 4, right: 16, left: 10, bottom: 4 }}
                  >
                    <CartesianGrid
                      strokeDasharray="3 3"
                      stroke={chartPalette.grid}
                      horizontal={false}
                    />
                    <XAxis
                      type="number"
                      tick={{ fontSize: 11, fill: chartPalette.tick }}
                      tickLine={false}
                      axisLine={{ stroke: chartPalette.axisLine }}
                      tickFormatter={(v) => `$${v >= 1000 ? `${(v / 1000).toFixed(0)}k` : v}`}
                    />
                    <YAxis
                      type="category"
                      dataKey="label"
                      width={108}
                      tick={{ fontSize: 11, fill: chartPalette.labelTick }}
                      tickLine={false}
                      axisLine={false}
                    />
                    <Tooltip
                      cursor={{ fill: chartPalette.cursorFill }}
                      formatter={(value) => formatCurrency(Number(value))}
                      contentStyle={tooltipStyle}
                      itemStyle={{ color: chartPalette.tooltipText }}
                      labelStyle={{ color: chartPalette.tick, fontWeight: 600 }}
                    />
                    <Bar
                      dataKey="scrapCost"
                      name="Scrap ($)"
                      stackId="a"
                      fill={chartPalette.scrapFill}
                    />
                    <Bar
                      dataKey="reworkCost"
                      name="Rework ($)"
                      stackId="a"
                      fill={chartPalette.reworkFill}
                      radius={[0, 4, 4, 0]}
                    />
                  </BarChart>
                </ResponsiveContainer>
              </div>
            </div>

            {/* By Work Center */}
            <div className="tactical-panel rounded-xl">
              <div className="border-b border-[var(--border-subtle)] px-5 py-4 flex items-center justify-between">
                <div>
                  <h2 className="text-base font-bold text-[var(--text-primary)]">
                    CoQ by Work Center
                  </h2>
                  <p className="text-xs text-[var(--text-muted)]">
                    Scrap &amp; rework cost by production cell
                  </p>
                </div>
                <Link
                  href="/qr"
                  className="inline-flex items-center gap-1 rounded-md border border-[var(--border-subtle)] bg-[var(--bg-recessed)] px-2 py-1 text-xs font-semibold text-[var(--text-secondary)] hover:border-cyan-500/40 hover:text-cyan-400 transition-colors"
                >
                  <QrCode className="h-3.5 w-3.5" />
                  QRs
                </Link>
              </div>
              <div className="p-4 h-[300px]">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart
                    data={data.charts.byWorkCenter}
                    margin={{ top: 8, right: 12, left: 0, bottom: 4 }}
                  >
                    <CartesianGrid
                      strokeDasharray="3 3"
                      stroke={chartPalette.grid}
                      vertical={false}
                    />
                    <XAxis
                      dataKey="code"
                      tick={{ fontSize: 11, fill: chartPalette.labelTick, fontWeight: 600 }}
                      tickLine={false}
                      axisLine={{ stroke: chartPalette.axisLine }}
                    />
                    <YAxis
                      tick={{ fontSize: 11, fill: chartPalette.tick }}
                      tickLine={false}
                      axisLine={false}
                      tickFormatter={(v) => `$${v >= 1000 ? `${(v / 1000).toFixed(0)}k` : v}`}
                    />
                    <Tooltip
                      cursor={{ fill: chartPalette.cursorFill }}
                      formatter={(value) => formatCurrency(Number(value))}
                      labelFormatter={(code) => {
                        const wc = data.charts.byWorkCenter.find((w) => w.code === code);
                        return wc ? `${wc.code} — ${wc.name}` : String(code);
                      }}
                      contentStyle={tooltipStyle}
                      itemStyle={{ color: chartPalette.tooltipText }}
                      labelStyle={{ color: chartPalette.tick, fontWeight: 600 }}
                    />
                    <Bar
                      dataKey="scrapCost"
                      name="Scrap ($)"
                      stackId="a"
                      fill={chartPalette.scrapFill}
                    />
                    <Bar
                      dataKey="reworkCost"
                      name="Rework ($)"
                      stackId="a"
                      fill={chartPalette.reworkFill}
                      radius={[4, 4, 0, 0]}
                    />
                  </BarChart>
                </ResponsiveContainer>
              </div>
            </div>

            {/* By Shift */}
            <div className="tactical-panel rounded-xl">
              <div className="border-b border-[var(--border-subtle)] px-5 py-4">
                <h2 className="text-base font-bold text-[var(--text-primary)]">
                  CoQ by Operating Shift
                </h2>
                <p className="text-xs text-[var(--text-muted)]">
                  Day vs. Swing vs. Night shift cost &amp; quality variance
                </p>
              </div>
              <div className="p-4 h-[300px]">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart
                    data={data.charts.byShift}
                    margin={{ top: 8, right: 12, left: 0, bottom: 4 }}
                  >
                    <CartesianGrid
                      strokeDasharray="3 3"
                      stroke={chartPalette.grid}
                      vertical={false}
                    />
                    <XAxis
                      dataKey="label"
                      tick={{ fontSize: 11, fill: chartPalette.labelTick, fontWeight: 600 }}
                      tickLine={false}
                      axisLine={{ stroke: chartPalette.axisLine }}
                    />
                    <YAxis
                      tick={{ fontSize: 11, fill: chartPalette.tick }}
                      tickLine={false}
                      axisLine={false}
                      tickFormatter={(v) => `$${v >= 1000 ? `${(v / 1000).toFixed(0)}k` : v}`}
                    />
                    <Tooltip
                      cursor={{ fill: chartPalette.cursorFill }}
                      formatter={(value) => formatCurrency(Number(value))}
                      contentStyle={tooltipStyle}
                      itemStyle={{ color: chartPalette.tooltipText }}
                      labelStyle={{ color: chartPalette.tick, fontWeight: 600 }}
                    />
                    <Legend
                      wrapperStyle={{ fontSize: "12px", color: chartPalette.tick }}
                    />
                    <Bar
                      dataKey="scrapCost"
                      name="Scrap ($)"
                      fill={chartPalette.scrapFill}
                      radius={[4, 4, 0, 0]}
                    />
                    <Bar
                      dataKey="reworkCost"
                      name="Rework ($)"
                      fill={chartPalette.reworkFill}
                      radius={[4, 4, 0, 0]}
                    />
                  </BarChart>
                </ResponsiveContainer>
              </div>
            </div>
          </div>

          {/* Bottom Row: Top Costly Parts + Live Twilio SMS Escalation Feed */}
          <div className="grid gap-6 lg:grid-cols-12">
            {/* Top Costly Parts */}
            <div className="tactical-panel lg:col-span-6 rounded-xl overflow-hidden">
              <div className="border-b border-[var(--border-subtle)] px-5 py-4 flex items-center justify-between">
                <div>
                  <h2 className="text-base font-bold text-[var(--text-primary)]">
                    Highest-Impact Part Numbers
                  </h2>
                  <p className="text-xs text-[var(--text-muted)]">
                    Top SKUs driving scrap &amp; rework P&amp;L loss
                  </p>
                </div>
                <Link
                  href="/disposition"
                  className="text-xs font-semibold text-cyan-400 hover:underline"
                >
                  Open MRB Queue →
                </Link>
              </div>
              <div className="overflow-x-auto">
                <table className="w-full text-left text-sm">
                  <thead className="bg-[var(--bg-recessed)] text-[11px] font-semibold uppercase tracking-wider text-[var(--text-muted)]">
                    <tr>
                      <th className="px-5 py-3">Part Number</th>
                      <th className="px-3 py-3 text-right">NCRs</th>
                      <th className="px-3 py-3 text-right">Units</th>
                      <th className="px-5 py-3 text-right">Total CoQ</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[var(--border-subtle)]">
                    {data.topCostlyParts.map((part) => (
                      <tr
                        key={part.partNumber}
                        className="hover:bg-[var(--bg-surface-elevated)] transition-colors"
                      >
                        <td className="px-5 py-3">
                          <p className="font-mono-num text-xs font-bold text-[var(--text-primary)]">
                            {part.partNumber}
                          </p>
                          <p className="text-xs text-[var(--text-muted)] truncate max-w-[240px]">
                            {part.name} • {part.customer}
                          </p>
                        </td>
                        <td className="px-3 py-3 text-right font-mono-num text-xs text-[var(--text-secondary)]">
                          {part.count}
                        </td>
                        <td className="px-3 py-3 text-right font-mono-num text-xs text-[var(--text-secondary)]">
                          {part.units}
                        </td>
                        <td className="px-5 py-3 text-right font-mono-num text-xs font-bold text-rose-400">
                          {formatCurrency(part.totalCost)}
                        </td>
                      </tr>
                    ))}
                    {data.topCostlyParts.length === 0 && (
                      <tr>
                        <td
                          colSpan={4}
                          className="px-5 py-8 text-center text-xs text-[var(--text-muted)]"
                        >
                          No defect records match the current filter selection.
                        </td>
                      </tr>
                    )}
                  </tbody>
                </table>
              </div>
            </div>

            {/* Live Twilio SMS Escalation Feed */}
            <div className="tactical-panel lg:col-span-6 rounded-xl overflow-hidden flex flex-col">
              <div className="border-b border-[var(--border-subtle)] px-5 py-4 flex items-center justify-between">
                <div className="flex items-center gap-2.5">
                  <div className="rounded-lg border border-red-500/35 bg-red-500/15 p-1.5 text-red-400">
                    <BellRing className="h-4 w-4" />
                  </div>
                  <div>
                    <h2 className="text-base font-bold text-[var(--text-primary)]">
                      Critical SMS / Twilio Escalation Feed
                    </h2>
                    <p className="text-xs text-[var(--text-muted)]">
                      Automated shift-lead paging for Critical defects (Score ≥ {criticalThreshold})
                    </p>
                  </div>
                </div>
                <Link
                  href="/alerts"
                  className="text-xs font-semibold text-cyan-400 hover:underline"
                >
                  SMS &amp; ERP Hub →
                </Link>
              </div>
              <div className="tactical-scroll divide-y divide-[var(--border-subtle)] max-h-[340px] overflow-y-auto">
                {data.recentAlerts.slice(0, 6).map((alert) => (
                  <div
                    key={alert.id}
                    className="px-5 py-3.5 hover:bg-[var(--bg-surface-elevated)] transition-colors"
                  >
                    <div className="flex items-start justify-between gap-3">
                      <div className="min-w-0">
                        <div className="flex flex-wrap items-center gap-2">
                          <Link
                            href={`/disposition?ticket=${encodeURIComponent(alert.defectLog.ticketNumber)}`}
                            className="font-mono-num text-xs font-bold text-[var(--text-primary)] hover:text-cyan-400 hover:underline"
                          >
                            {alert.defectLog.ticketNumber}
                          </Link>
                          <SeverityBadge
                            severity="CRITICAL"
                            score={alert.defectLog.severityScore}
                          />
                          <span className="rounded border border-[var(--border-subtle)] bg-[var(--bg-recessed)] px-1.5 py-0.5 font-mono-num text-[10px] font-semibold text-[var(--text-secondary)]">
                            {alert.defectLog.workCenter.code}
                          </span>
                        </div>
                        <p className="mt-1 text-xs text-[var(--text-secondary)]">
                          SMS to{" "}
                          <span className="font-semibold text-[var(--text-primary)]">
                            {alert.recipientName}
                          </span>{" "}
                          <span className="font-mono-num text-[var(--text-muted)]">
                            ({alert.recipientPhone})
                          </span>
                        </p>
                        <p className="mt-0.5 font-mono-num text-[11px] text-[var(--text-muted)]">
                          SID: {alert.messageSid.slice(0, 18)}… •{" "}
                          {formatShortDate(alert.createdAt)}
                        </p>
                      </div>

                      <div className="shrink-0">
                        {alert.acknowledgedAt ? (
                          <span className="inline-flex items-center gap-1 rounded-md border border-emerald-500/35 bg-emerald-500/15 px-2 py-1 text-[11px] font-semibold text-emerald-400">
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
                            className="rounded-md bg-rose-600 px-2.5 py-1 text-[11px] font-semibold text-white hover:bg-rose-500 disabled:opacity-50 cursor-pointer"
                          >
                            {ackingId === alert.id ? "…" : "Acknowledge"}
                          </button>
                        )}
                      </div>
                    </div>
                  </div>
                ))}
                {data.recentAlerts.length === 0 && (
                  <div className="px-5 py-8 text-center text-xs text-[var(--text-muted)]">
                    No critical SMS escalations recorded yet.
                  </div>
                )}
              </div>
            </div>
          </div>
        </>
      )}
    </div>
  );
}
