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
  RefreshCw,
  Check,
  ArrowUpRight,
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

  useEffect(() => {
    const handleRefresh = () => {
      void loadDashboard();
    };
    window.addEventListener("qa102:refresh", handleRefresh);
    return () => window.removeEventListener("qa102:refresh", handleRefresh);
  }, [loadDashboard]);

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
            grid: "#E5E7EB",
            axisLine: "#D8DCE3",
            tick: "#6B7280",
            labelTick: "#374151",
            tooltipBg: "#FFFFFF",
            tooltipBorder: "#D8DCE3",
            tooltipText: "#111318",
            cursorFill: "rgba(17, 19, 24, 0.04)",
            scrap: "#C93237",
            rework: "#B87B08",
          }
        : {
            grid: "#1F2430",
            axisLine: "#1F2430",
            tick: "#6B7280",
            labelTick: "#9CA3AF",
            tooltipBg: "#11141B",
            tooltipBorder: "#2A3140",
            tooltipText: "#F3F4F6",
            cursorFill: "rgba(255, 255, 255, 0.03)",
            scrap: "#E5484D",
            rework: "#E5A00D",
          },
    [isLightMode]
  );

  const tooltipStyle = useMemo(
    () => ({
      backgroundColor: chartPalette.tooltipBg,
      borderRadius: "4px",
      border: `1px solid ${chartPalette.tooltipBorder}`,
      color: chartPalette.tooltipText,
      fontSize: "12px",
      fontFamily: "var(--font-mono), ui-monospace, monospace",
    }),
    [chartPalette]
  );

  const cogsPct = Math.round((data?.plantConfig?.standardCogsRatio ?? 0.64) * 100);
  const criticalThreshold = data?.plantConfig?.criticalThreshold ?? 70;

  return (
    <div className="space-y-6">
      {/* Terse Engineering Header & Compact Filter Strip */}
      <div className="flex flex-col gap-4 xl:flex-row xl:items-end xl:justify-between">
        <div>
          <p className="font-mono-num text-xs text-[var(--text-muted)]">
            Plant 04 / Cost of Quality
          </p>
          <h1 className="mt-1 text-xl font-medium tracking-tight text-[var(--text-primary)] sm:text-2xl">
            Cost of Quality Ledger
          </h1>
          <p className="mt-0.5 text-sm text-[var(--text-secondary)]">
            Shop-floor scrap write-offs, rework labor variance, and realized plant gross margin.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {/* Segmented Date Window */}
          <div className="inline-flex h-8 overflow-hidden rounded border border-[var(--border-subtle)] bg-[var(--bg-surface)] divide-x divide-[var(--border-subtle)]">
            {[7, 14, 30].map((d) => (
              <button
                key={d}
                type="button"
                onClick={() => setDays(d)}
                className={`px-2.5 font-mono-num text-xs transition-colors duration-150 cursor-pointer ${
                  days === d
                    ? "bg-[#E5A00D]/12 font-medium text-[#E5A00D]"
                    : "text-[var(--text-muted)] hover:text-[var(--text-primary)]"
                }`}
              >
                {d}D
              </button>
            ))}
          </div>

          {/* Filter Selects */}
          <select
            aria-label="Filter by work center"
            value={workCenterId}
            onChange={(e) => setWorkCenterId(e.target.value)}
            className="h-8 rounded border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-2.5 text-xs text-[var(--text-primary)] focus:border-[var(--border-strong)] focus:outline-none cursor-pointer"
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
            className="h-8 rounded border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-2.5 text-xs text-[var(--text-primary)] focus:border-[var(--border-strong)] focus:outline-none cursor-pointer"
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
            className="h-8 rounded border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-2.5 text-xs text-[var(--text-primary)] focus:border-[var(--border-strong)] focus:outline-none cursor-pointer"
          >
            <option value="ALL">All Severities</option>
            <option value="CRITICAL">Critical</option>
            <option value="MAJOR">Major</option>
            <option value="MINOR">Minor</option>
          </select>

          {/* Quiet Monochrome Ghost Actions */}
          <a
            href={`/api/export?format=csv&days=${days}`}
            download
            className="inline-flex h-8 items-center gap-1.5 rounded border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-2.5 text-xs text-[var(--text-secondary)] transition-colors duration-150 hover:border-[var(--border-strong)] hover:text-[var(--text-primary)]"
          >
            <Download className="h-3.5 w-3.5 opacity-70" />
            Export CSV
          </a>

          <a
            href={`/api/export?format=sap-json&days=${days}`}
            download
            className="inline-flex h-8 items-center gap-1.5 rounded border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-2.5 text-xs text-[var(--text-secondary)] transition-colors duration-150 hover:border-[var(--border-strong)] hover:text-[var(--text-primary)]"
          >
            <FileJson className="h-3.5 w-3.5 opacity-70" />
            SAP JSON
          </a>

          <Link
            href="/config"
            className="inline-flex h-8 items-center gap-1.5 rounded border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-2.5 text-xs text-[var(--text-secondary)] transition-colors duration-150 hover:border-[var(--border-strong)] hover:text-[var(--text-primary)]"
          >
            <Sliders className="h-3.5 w-3.5 opacity-70" />
            Baselines
          </Link>

          <button
            type="button"
            onClick={loadDashboard}
            disabled={loading}
            aria-label="Refresh analytics"
            className="inline-flex h-8 items-center gap-1.5 rounded border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-2.5 text-xs text-[var(--text-secondary)] transition-colors duration-150 hover:border-[var(--border-strong)] hover:text-[var(--text-primary)] disabled:opacity-50 cursor-pointer"
          >
            <RefreshCw className={`h-3.5 w-3.5 opacity-70 ${loading ? "animate-spin" : ""}`} />
            Refresh
          </button>
        </div>
      </div>

      {error && (
        <div className="rounded border border-[#E5484D]/45 bg-[#E5484D]/10 px-4 py-3 text-xs text-[#F87171]">
          {error}
        </div>
      )}

      {!data && loading ? (
        <div className="grid grid-cols-2 lg:grid-cols-5 rounded border border-[var(--border-subtle)] bg-[var(--bg-surface)] divide-y lg:divide-y-0 lg:divide-x divide-[var(--border-subtle)]">
          {Array.from({ length: 5 }).map((_, i) => (
            <div key={i} className="h-24 animate-pulse p-4" />
          ))}
        </div>
      ) : null}

      {data && (
        <>
          {/* Unified 5-Column Architectural KPI Ledger */}
          <section className="rounded border border-[var(--border-subtle)] bg-[var(--bg-surface)] grid grid-cols-2 lg:grid-cols-5 divide-y lg:divide-y-0 lg:divide-x divide-[var(--border-subtle)]">
            <div className="px-4 py-4">
              <p className="text-xs text-[var(--text-muted)]">
                Total CoQ ({data.periodDays}D)
              </p>
              <p className="mt-1.5 font-mono-num text-2xl font-medium tracking-tight text-[var(--text-primary)]">
                {formatCurrency(data.kpis.totalCoq)}
              </p>
              <p className="mt-1 font-mono-num text-xs text-[var(--text-muted)]">
                {formatCurrency(data.kpis.annualizedCoqRunRate, true)}/yr run rate
              </p>
            </div>

            <div className="px-4 py-4">
              <p className="text-xs text-[var(--text-muted)]">Scrap Write-Offs</p>
              <p className="mt-1.5 font-mono-num text-2xl font-medium tracking-tight text-[#E5484D]">
                {formatCurrency(data.kpis.totalScrapCost)}
              </p>
              <p className="mt-1 font-mono-num text-xs text-[var(--text-muted)]">
                {data.kpis.scrapCount} lots ·{" "}
                {data.kpis.totalCoq > 0
                  ? Math.round((data.kpis.totalScrapCost / data.kpis.totalCoq) * 100)
                  : 0}
                % of CoQ
              </p>
            </div>

            <div className="px-4 py-4">
              <p className="text-xs text-[var(--text-muted)]">Rework Labor</p>
              <p className="mt-1.5 font-mono-num text-2xl font-medium tracking-tight text-[var(--text-primary)]">
                {formatCurrency(data.kpis.totalReworkLaborCost)}
              </p>
              <p className="mt-1 font-mono-num text-xs text-[var(--text-muted)]">
                {data.kpis.reworkCount} orders ·{" "}
                {data.kpis.totalCoq > 0
                  ? Math.round((data.kpis.totalReworkLaborCost / data.kpis.totalCoq) * 100)
                  : 0}
                % of CoQ
              </p>
            </div>

            <div className="px-4 py-4">
              <p className="text-xs text-[var(--text-muted)]">Critical / Line Stops</p>
              <p className="mt-1.5 font-mono-num text-2xl font-medium tracking-tight text-[var(--text-primary)]">
                {data.kpis.criticalCount}
                <span className="ml-1.5 text-sm font-normal text-[var(--text-muted)]">
                  / {data.kpis.totalDefects}
                </span>
              </p>
              <p className="mt-1 font-mono-num text-xs text-[var(--text-muted)]">
                <span className={data.kpis.lineStopCount > 0 ? "text-[#E5484D]" : ""}>
                  {data.kpis.lineStopCount} stops
                </span>{" "}
                · {formatNumber(data.kpis.totalUnitsAffected)} pcs
              </p>
            </div>

            <Link
              href="/disposition"
              className="group col-span-2 lg:col-span-1 px-4 py-4 transition-colors duration-150 hover:bg-[var(--bg-surface-elevated)]"
            >
              <div className="flex items-center justify-between">
                <span className="text-xs text-[var(--text-muted)]">Pending MRB</span>
                <ArrowUpRight className="h-3.5 w-3.5 text-[var(--text-muted)] transition-colors duration-150 group-hover:text-[#E5A00D]" />
              </div>
              <p className="mt-1.5 font-mono-num text-2xl font-medium tracking-tight text-[var(--text-primary)]">
                {data.kpis.pendingCount}
              </p>
              <p className="mt-1 font-mono-num text-xs text-[var(--text-muted)]">
                Exposure{" "}
                <span className="text-[#E5A00D]">
                  {formatCurrency(data.kpis.pendingMaterialExposure)}
                </span>
              </p>
            </Link>
          </section>

          {/* Live Plant 04 Spatial Floor Map */}
          <PlantFloorMap
            floorCells={floorCells}
            selectedWorkCenterId={workCenterId}
            onSelectWorkCenter={setWorkCenterId}
            periodDays={data.periodDays}
          />

          {/* Executive P&L Margin Statement + Daily CoQ Trend */}
          <div className="grid gap-6 lg:grid-cols-12">
            {/* P&L Statement */}
            <section className="lg:col-span-5 rounded border border-[var(--border-subtle)] bg-[var(--bg-surface)] flex flex-col">
              <div className="flex items-center justify-between gap-2 border-b border-[var(--border-subtle)] px-4 py-3">
                <div>
                  <h2 className="text-sm font-medium text-[var(--text-primary)]">
                    P&amp;L Margin Impact
                  </h2>
                  <p className="text-xs text-[var(--text-muted)]">
                    {data.periodDays}-day realized gross margin variance
                  </p>
                </div>
                <span className="shrink-0 rounded-[3px] border border-[#E5484D]/45 bg-[#E5484D]/10 px-2 py-0.5 font-mono-num text-xs font-medium text-[#F87171]">
                  -{data.pnl.marginErosionBps} bps
                </span>
              </div>

              <div className="flex-1 flex flex-col justify-between">
                <div className="divide-y divide-[var(--border-subtle)] px-4 text-xs">
                  <div className="flex items-center justify-between py-2.5">
                    <span className="text-[var(--text-secondary)]">
                      Period Shipped Revenue
                    </span>
                    <span className="font-mono-num text-[var(--text-primary)]">
                      {formatCurrency(data.pnl.periodRevenue)}
                    </span>
                  </div>
                  <div className="flex items-center justify-between py-2.5">
                    <span className="text-[var(--text-muted)]">
                      Standard COGS ({cogsPct}%)
                    </span>
                    <span className="font-mono-num text-[var(--text-secondary)]">
                      ({formatCurrency(data.pnl.standardCogs)})
                    </span>
                  </div>
                  <div className="flex items-center justify-between py-2.5 bg-[var(--bg-recessed)] -mx-4 px-4">
                    <span className="font-medium text-[var(--text-primary)]">
                      Standard Gross Profit ({data.pnl.standardGrossMarginPct.toFixed(2)}%)
                    </span>
                    <span className="font-mono-num font-medium text-[var(--text-primary)]">
                      {formatCurrency(data.pnl.standardGrossProfit)}
                    </span>
                  </div>
                  <div className="flex items-center justify-between py-2.5">
                    <span className="flex items-center gap-2 text-[var(--text-secondary)]">
                      <span className="h-1.5 w-1.5 rounded-full bg-[#E5484D]" />
                      Direct Scrap Material Write-Offs
                    </span>
                    <span className="font-mono-num text-[#E5484D]">
                      ({formatCurrency(data.pnl.scrapMaterialWriteOff)})
                    </span>
                  </div>
                  <div className="flex items-center justify-between py-2.5">
                    <span className="flex items-center gap-2 text-[var(--text-secondary)]">
                      <span className="h-1.5 w-1.5 rounded-full bg-[#E5A00D]" />
                      Rework &amp; MRB Labor Variance
                    </span>
                    <span className="font-mono-num text-[#E5A00D]">
                      ({formatCurrency(data.pnl.reworkLaborVariance)})
                    </span>
                  </div>
                  <div className="flex items-center justify-between py-3">
                    <div>
                      <p className="text-sm font-medium text-[var(--text-primary)]">
                        Net Realized Gross Profit
                      </p>
                      <p className="font-mono-num text-[11px] text-[var(--text-muted)]">
                        Net {data.pnl.netGrossMarginPct.toFixed(2)}% · CoQ{" "}
                        {data.pnl.coqPctOfRevenue.toFixed(2)}% of rev
                      </p>
                    </div>
                    <span className="font-mono-num text-base font-medium text-[var(--text-primary)]">
                      {formatCurrency(data.pnl.netGrossProfit)}
                    </span>
                  </div>
                </div>

                {/* Flat Split Bar — Separated by 1px Rule, Zero Nested Card */}
                <div className="border-t border-[var(--border-subtle)] px-4 py-3">
                  <div className="flex items-center justify-between text-xs mb-2">
                    <span className="text-[var(--text-muted)]">Scrap vs. Rework Split</span>
                    <span className="font-mono-num text-[var(--text-primary)]">
                      {formatCurrency(data.pnl.totalCoqImpact)}
                    </span>
                  </div>
                  <div className="h-1.5 w-full overflow-hidden rounded-[2px] bg-[var(--border-subtle)] flex">
                    <div
                      className="bg-[#E5484D]"
                      style={{
                        width: `${
                          data.pnl.totalCoqImpact > 0
                            ? (data.pnl.scrapMaterialWriteOff / data.pnl.totalCoqImpact) * 100
                            : 50
                        }%`,
                      }}
                    />
                    <div
                      className="bg-[#E5A00D]"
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
                      <span className="h-1.5 w-1.5 bg-[#E5484D]" />
                      Scrap
                    </span>
                    <Link
                      href="/config"
                      className="text-[var(--text-secondary)] hover:text-[#E5A00D] transition-colors duration-150"
                    >
                      Edit baselines →
                    </Link>
                    <span className="flex items-center gap-1.5">
                      <span className="h-1.5 w-1.5 bg-[#E5A00D]" />
                      Rework
                    </span>
                  </div>
                </div>
              </div>
            </section>

            {/* Daily CoQ Trend Chart */}
            <section className="lg:col-span-7 rounded border border-[var(--border-subtle)] bg-[var(--bg-surface)]">
              <div className="flex items-center justify-between border-b border-[var(--border-subtle)] px-4 py-3">
                <div>
                  <h2 className="text-sm font-medium text-[var(--text-primary)]">
                    Daily Cost of Quality Trend
                  </h2>
                  <p className="text-xs text-[var(--text-muted)]">
                    Scrap material and rework labor over {data.periodDays} days
                  </p>
                </div>
                <span className="font-mono-num text-[11px] text-[var(--text-muted)]">
                  USD
                </span>
              </div>
              <div className="p-4 h-[335px]">
                <ResponsiveContainer width="100%" height="100%">
                  <AreaChart
                    data={data.charts.dailyTrend.map((d) => ({
                      ...d,
                      day: formatDayLabel(d.date),
                    }))}
                    margin={{ top: 8, right: 12, left: 0, bottom: 0 }}
                  >
                    <CartesianGrid
                      stroke={chartPalette.grid}
                      vertical={false}
                    />
                    <XAxis
                      dataKey="day"
                      tick={{
                        fontSize: 11,
                        fill: chartPalette.tick,
                        fontFamily: "var(--font-mono), ui-monospace, monospace",
                      }}
                      tickLine={false}
                      axisLine={{ stroke: chartPalette.axisLine }}
                      minTickGap={24}
                    />
                    <YAxis
                      tick={{
                        fontSize: 11,
                        fill: chartPalette.tick,
                        fontFamily: "var(--font-mono), ui-monospace, monospace",
                      }}
                      tickLine={false}
                      axisLine={false}
                      tickFormatter={(v) =>
                        `$${v >= 1000 ? `${(v / 1000).toFixed(1)}k` : v}`
                      }
                    />
                    <Tooltip
                      formatter={(value) => formatCurrency(Number(value))}
                      contentStyle={tooltipStyle}
                      itemStyle={{ color: chartPalette.tooltipText }}
                      labelStyle={{ color: chartPalette.tick, marginBottom: 4 }}
                    />
                    <Legend
                      wrapperStyle={{ fontSize: "11px", color: chartPalette.tick }}
                    />
                    <Area
                      type="monotone"
                      dataKey="scrapCost"
                      name="Scrap Material"
                      stackId="1"
                      stroke={chartPalette.scrap}
                      strokeWidth={1.5}
                      fill={chartPalette.scrap}
                      fillOpacity={0.12}
                    />
                    <Area
                      type="monotone"
                      dataKey="reworkCost"
                      name="Rework Labor"
                      stackId="1"
                      stroke={chartPalette.rework}
                      strokeWidth={1.5}
                      fill={chartPalette.rework}
                      fillOpacity={0.12}
                    />
                  </AreaChart>
                </ResponsiveContainer>
              </div>
            </section>
          </div>

          {/* 3-Column Breakdown Charts */}
          <div className="grid gap-6 lg:grid-cols-3">
            {/* By Defect Type */}
            <section className="rounded border border-[var(--border-subtle)] bg-[var(--bg-surface)]">
              <div className="border-b border-[var(--border-subtle)] px-4 py-3">
                <h2 className="text-sm font-medium text-[var(--text-primary)]">
                  CoQ by Defect Mode
                </h2>
                <p className="text-xs text-[var(--text-muted)]">
                  Pareto financial impact
                </p>
              </div>
              <div className="p-4 h-[290px]">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart
                    data={data.charts.byDefectType}
                    layout="vertical"
                    margin={{ top: 4, right: 14, left: 8, bottom: 4 }}
                  >
                    <CartesianGrid stroke={chartPalette.grid} horizontal={false} />
                    <XAxis
                      type="number"
                      tick={{
                        fontSize: 11,
                        fill: chartPalette.tick,
                        fontFamily: "var(--font-mono), ui-monospace, monospace",
                      }}
                      tickLine={false}
                      axisLine={{ stroke: chartPalette.axisLine }}
                      tickFormatter={(v) =>
                        `$${v >= 1000 ? `${(v / 1000).toFixed(0)}k` : v}`
                      }
                    />
                    <YAxis
                      type="category"
                      dataKey="label"
                      width={106}
                      tick={{ fontSize: 11, fill: chartPalette.labelTick }}
                      tickLine={false}
                      axisLine={false}
                    />
                    <Tooltip
                      cursor={{ fill: chartPalette.cursorFill }}
                      formatter={(value) => formatCurrency(Number(value))}
                      contentStyle={tooltipStyle}
                      itemStyle={{ color: chartPalette.tooltipText }}
                      labelStyle={{ color: chartPalette.tick }}
                    />
                    <Bar
                      dataKey="scrapCost"
                      name="Scrap"
                      stackId="a"
                      fill={chartPalette.scrap}
                    />
                    <Bar
                      dataKey="reworkCost"
                      name="Rework"
                      stackId="a"
                      fill={chartPalette.rework}
                      radius={[0, 2, 2, 0]}
                    />
                  </BarChart>
                </ResponsiveContainer>
              </div>
            </section>

            {/* By Work Center */}
            <section className="rounded border border-[var(--border-subtle)] bg-[var(--bg-surface)]">
              <div className="flex items-center justify-between border-b border-[var(--border-subtle)] px-4 py-3">
                <div>
                  <h2 className="text-sm font-medium text-[var(--text-primary)]">
                    CoQ by Work Center
                  </h2>
                  <p className="text-xs text-[var(--text-muted)]">
                    Production cell breakdown
                  </p>
                </div>
                <Link
                  href="/qr"
                  className="font-mono-num text-xs text-[var(--text-muted)] hover:text-[var(--text-primary)] transition-colors duration-150"
                >
                  QR Codes →
                </Link>
              </div>
              <div className="p-4 h-[290px]">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart
                    data={data.charts.byWorkCenter}
                    margin={{ top: 8, right: 12, left: 0, bottom: 4 }}
                  >
                    <CartesianGrid stroke={chartPalette.grid} vertical={false} />
                    <XAxis
                      dataKey="code"
                      tick={{
                        fontSize: 11,
                        fill: chartPalette.labelTick,
                        fontFamily: "var(--font-mono), ui-monospace, monospace",
                      }}
                      tickLine={false}
                      axisLine={{ stroke: chartPalette.axisLine }}
                    />
                    <YAxis
                      tick={{
                        fontSize: 11,
                        fill: chartPalette.tick,
                        fontFamily: "var(--font-mono), ui-monospace, monospace",
                      }}
                      tickLine={false}
                      axisLine={false}
                      tickFormatter={(v) =>
                        `$${v >= 1000 ? `${(v / 1000).toFixed(0)}k` : v}`
                      }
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
                      labelStyle={{ color: chartPalette.tick }}
                    />
                    <Bar
                      dataKey="scrapCost"
                      name="Scrap"
                      stackId="a"
                      fill={chartPalette.scrap}
                    />
                    <Bar
                      dataKey="reworkCost"
                      name="Rework"
                      stackId="a"
                      fill={chartPalette.rework}
                      radius={[2, 2, 0, 0]}
                    />
                  </BarChart>
                </ResponsiveContainer>
              </div>
            </section>

            {/* By Operating Shift */}
            <section className="rounded border border-[var(--border-subtle)] bg-[var(--bg-surface)]">
              <div className="border-b border-[var(--border-subtle)] px-4 py-3">
                <h2 className="text-sm font-medium text-[var(--text-primary)]">
                  CoQ by Shift
                </h2>
                <p className="text-xs text-[var(--text-muted)]">
                  Day, Swing, and Night variance
                </p>
              </div>
              <div className="p-4 h-[290px]">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart
                    data={data.charts.byShift}
                    margin={{ top: 8, right: 12, left: 0, bottom: 4 }}
                  >
                    <CartesianGrid stroke={chartPalette.grid} vertical={false} />
                    <XAxis
                      dataKey="label"
                      tick={{
                        fontSize: 11,
                        fill: chartPalette.labelTick,
                        fontFamily: "var(--font-mono), ui-monospace, monospace",
                      }}
                      tickLine={false}
                      axisLine={{ stroke: chartPalette.axisLine }}
                    />
                    <YAxis
                      tick={{
                        fontSize: 11,
                        fill: chartPalette.tick,
                        fontFamily: "var(--font-mono), ui-monospace, monospace",
                      }}
                      tickLine={false}
                      axisLine={false}
                      tickFormatter={(v) =>
                        `$${v >= 1000 ? `${(v / 1000).toFixed(0)}k` : v}`
                      }
                    />
                    <Tooltip
                      cursor={{ fill: chartPalette.cursorFill }}
                      formatter={(value) => formatCurrency(Number(value))}
                      contentStyle={tooltipStyle}
                      itemStyle={{ color: chartPalette.tooltipText }}
                      labelStyle={{ color: chartPalette.tick }}
                    />
                    <Legend
                      wrapperStyle={{ fontSize: "11px", color: chartPalette.tick }}
                    />
                    <Bar
                      dataKey="scrapCost"
                      name="Scrap"
                      fill={chartPalette.scrap}
                      radius={[2, 2, 0, 0]}
                    />
                    <Bar
                      dataKey="reworkCost"
                      name="Rework"
                      fill={chartPalette.rework}
                      radius={[2, 2, 0, 0]}
                    />
                  </BarChart>
                </ResponsiveContainer>
              </div>
            </section>
          </div>

          {/* Bottom Row: Highest-Impact Parts + Critical SMS Escalations */}
          <div className="grid gap-6 lg:grid-cols-12">
            {/* Top Costly Parts */}
            <section className="lg:col-span-6 rounded border border-[var(--border-subtle)] bg-[var(--bg-surface)] overflow-hidden">
              <div className="flex items-center justify-between border-b border-[var(--border-subtle)] px-4 py-3">
                <div>
                  <h2 className="text-sm font-medium text-[var(--text-primary)]">
                    Highest-Impact Part Numbers
                  </h2>
                  <p className="text-xs text-[var(--text-muted)]">
                    Top SKUs by scrap and rework loss
                  </p>
                </div>
                <Link
                  href="/disposition"
                  className="text-xs text-[var(--text-secondary)] hover:text-[#E5A00D] transition-colors duration-150"
                >
                  MRB Queue →
                </Link>
              </div>
              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs">
                  <thead className="border-b border-[var(--border-subtle)] bg-[var(--bg-recessed)] font-mono-num text-[10px] uppercase tracking-wider text-[var(--text-muted)]">
                    <tr>
                      <th className="px-4 py-2.5 font-medium">Part Number</th>
                      <th className="px-3 py-2.5 text-right font-medium">NCRs</th>
                      <th className="px-3 py-2.5 text-right font-medium">Units</th>
                      <th className="px-4 py-2.5 text-right font-medium">Total CoQ</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[var(--border-subtle)]">
                    {data.topCostlyParts.map((part) => (
                      <tr
                        key={part.partNumber}
                        className="hover:bg-[var(--bg-surface-elevated)] transition-colors duration-150"
                      >
                        <td className="px-4 py-2.5">
                          <p className="font-mono-num font-medium text-[var(--text-primary)]">
                            {part.partNumber}
                          </p>
                          <p className="text-[11px] text-[var(--text-muted)] truncate max-w-[240px]">
                            {part.name} · {part.customer}
                          </p>
                        </td>
                        <td className="px-3 py-2.5 text-right font-mono-num text-[var(--text-secondary)]">
                          {part.count}
                        </td>
                        <td className="px-3 py-2.5 text-right font-mono-num text-[var(--text-secondary)]">
                          {part.units}
                        </td>
                        <td className="px-4 py-2.5 text-right font-mono-num font-medium text-[#E5484D]">
                          {formatCurrency(part.totalCost)}
                        </td>
                      </tr>
                    ))}
                    {data.topCostlyParts.length === 0 && (
                      <tr>
                        <td
                          colSpan={4}
                          className="px-4 py-8 text-center text-xs text-[var(--text-muted)]"
                        >
                          No defect records match the current filter.
                        </td>
                      </tr>
                    )}
                  </tbody>
                </table>
              </div>
            </section>

            {/* Live Twilio SMS Escalations */}
            <section className="lg:col-span-6 rounded border border-[var(--border-subtle)] bg-[var(--bg-surface)] overflow-hidden flex flex-col">
              <div className="flex items-center justify-between border-b border-[var(--border-subtle)] px-4 py-3">
                <div>
                  <h2 className="text-sm font-medium text-[var(--text-primary)]">
                    Critical SMS Escalations
                  </h2>
                  <p className="text-xs text-[var(--text-muted)]">
                    Automated Twilio shift-lead paging (Score ≥ {criticalThreshold})
                  </p>
                </div>
                <Link
                  href="/alerts"
                  className="text-xs text-[var(--text-secondary)] hover:text-[#E5A00D] transition-colors duration-150"
                >
                  SMS &amp; ERP Hub →
                </Link>
              </div>
              <div className="tactical-scroll divide-y divide-[var(--border-subtle)] max-h-[340px] overflow-y-auto">
                {data.recentAlerts.slice(0, 6).map((alert) => (
                  <div
                    key={alert.id}
                    className="px-4 py-3 hover:bg-[var(--bg-surface-elevated)] transition-colors duration-150"
                  >
                    <div className="flex items-start justify-between gap-3">
                      <div className="min-w-0">
                        <div className="flex flex-wrap items-center gap-2">
                          <Link
                            href={`/disposition?ticket=${encodeURIComponent(alert.defectLog.ticketNumber)}`}
                            className="font-mono-num text-xs font-medium text-[var(--text-primary)] hover:text-[#E5A00D]"
                          >
                            {alert.defectLog.ticketNumber}
                          </Link>
                          <SeverityBadge
                            severity="CRITICAL"
                            score={alert.defectLog.severityScore}
                          />
                          <span className="font-mono-num text-[11px] text-[var(--text-muted)]">
                            {alert.defectLog.workCenter.code}
                          </span>
                        </div>
                        <p className="mt-1 text-xs text-[var(--text-secondary)]">
                          {alert.recipientName}{" "}
                          <span className="font-mono-num text-[var(--text-muted)]">
                            {alert.recipientPhone}
                          </span>
                        </p>
                        <p className="mt-0.5 font-mono-num text-[11px] text-[var(--text-muted)]">
                          {alert.messageSid.slice(0, 18)}… · {formatShortDate(alert.createdAt)}
                        </p>
                      </div>

                      <div className="shrink-0">
                        {alert.acknowledgedAt ? (
                          <span className="inline-flex items-center gap-1 rounded-[3px] border border-[#30A46C]/40 bg-[#30A46C]/10 px-2 py-0.5 font-mono-num text-[10px] uppercase tracking-wider text-[#30A46C]">
                            <Check className="h-3 w-3" />
                            Ack
                          </span>
                        ) : (
                          <button
                            type="button"
                            disabled={ackingId === alert.id}
                            onClick={() =>
                              handleAcknowledge(alert.id, alert.recipientName)
                            }
                            className="rounded-[3px] border border-[#E5484D]/45 bg-[#E5484D]/10 px-2 py-1 text-[11px] font-medium text-[#F87171] transition-colors duration-150 hover:bg-[#E5484D]/20 disabled:opacity-50 cursor-pointer"
                          >
                            {ackingId === alert.id ? "…" : "Acknowledge"}
                          </button>
                        )}
                      </div>
                    </div>
                  </div>
                ))}
                {data.recentAlerts.length === 0 && (
                  <div className="px-4 py-8 text-center text-xs text-[var(--text-muted)]">
                    No critical SMS escalations recorded.
                  </div>
                )}
              </div>
            </section>
          </div>
        </>
      )}
    </div>
  );
}
