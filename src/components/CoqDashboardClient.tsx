"use client";

import React, { useCallback, useEffect, useState } from "react";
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
} from "lucide-react";
import { formatCurrency, formatDayLabel, formatNumber, formatShortDate } from "@/lib/format";
import { SHIFTS } from "@/lib/constants";
import { SeverityBadge } from "./Badges";

interface WorkCenterOption {
  id: string;
  code: string;
  name: string;
  slug: string;
  department: string;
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

  return (
    <div className="space-y-6">
      {/* Executive Header & Filter Controls */}
      <div className="flex flex-col gap-4 lg:flex-row lg:items-end lg:justify-between">
        <div>
          <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-slate-500">
            <span>Executive Quality Finance</span>
            <span>•</span>
            <span>Plant 04 Manufacturing P&amp;L</span>
          </div>
          <h1 className="mt-1 text-2xl font-bold tracking-tight text-slate-900 sm:text-3xl">
            Cost of Quality (CoQ) Command Center
          </h1>
          <p className="mt-1 text-sm text-slate-600">
            Real-time rollup of shop-floor scrap write-offs, rework labor variance, and Critical SMS escalations into plant gross margin.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div className="inline-flex rounded-lg border border-slate-200 bg-white p-1 shadow-xs">
            {[7, 14, 30].map((d) => (
              <button
                key={d}
                type="button"
                onClick={() => setDays(d)}
                className={`rounded-md px-3 py-1.5 text-xs font-semibold transition-colors ${
                  days === d
                    ? "bg-slate-900 text-white"
                    : "text-slate-600 hover:bg-slate-100"
                }`}
              >
                {d}D
              </button>
            ))}
          </div>

          <div className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 shadow-xs">
            <SlidersHorizontal className="h-3.5 w-3.5 text-slate-400" />
            <select
              aria-label="Filter by work center"
              value={workCenterId}
              onChange={(e) => setWorkCenterId(e.target.value)}
              className="bg-transparent text-xs font-medium text-slate-700 focus:outline-none"
            >
              <option value="ALL">All Work Centers</option>
              {data?.workCenters.map((wc) => (
                <option key={wc.id} value={wc.id}>
                  {wc.code} — {wc.name}
                </option>
              ))}
            </select>
          </div>

          <select
            aria-label="Filter by shift"
            value={shift}
            onChange={(e) => setShift(e.target.value)}
            className="rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-medium text-slate-700 shadow-xs focus:outline-none"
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
            className="rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-medium text-slate-700 shadow-xs focus:outline-none"
          >
            <option value="ALL">All Severities</option>
            <option value="CRITICAL">Critical Only</option>
            <option value="MAJOR">Major Only</option>
            <option value="MINOR">Minor Only</option>
          </select>

          <button
            type="button"
            onClick={loadDashboard}
            disabled={loading}
            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 shadow-xs hover:bg-slate-50 disabled:opacity-50"
          >
            <RefreshCw className={`h-3.5 w-3.5 ${loading ? "animate-spin" : ""}`} />
            Refresh
          </button>
        </div>
      </div>

      {error && (
        <div className="rounded-xl border border-red-200 bg-red-50 p-4 text-sm text-red-700">
          {error}
        </div>
      )}

      {!data && loading ? (
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-5">
          {Array.from({ length: 5 }).map((_, i) => (
            <div
              key={i}
              className="h-28 animate-pulse rounded-xl border border-slate-200 bg-white p-5"
            />
          ))}
        </div>
      ) : null}

      {data && (
        <>
          {/* KPI Strip */}
          <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-5">
            <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-xs">
              <div className="flex items-center justify-between">
                <span className="text-xs font-semibold uppercase tracking-wider text-slate-500">
                  Total CoQ ({data.periodDays}D)
                </span>
                <div className="rounded-lg bg-slate-900 p-1.5 text-white">
                  <DollarSign className="h-4 w-4" />
                </div>
              </div>
              <p className="mt-2 font-mono-num text-2xl font-bold text-slate-900">
                {formatCurrency(data.kpis.totalCoq)}
              </p>
              <p className="mt-1 text-xs text-slate-500">
                Annualized:{" "}
                <span className="font-mono-num font-semibold text-slate-700">
                  {formatCurrency(data.kpis.annualizedCoqRunRate, true)}/yr
                </span>
              </p>
            </div>

            <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-xs">
              <div className="flex items-center justify-between">
                <span className="text-xs font-semibold uppercase tracking-wider text-slate-500">
                  Scrap Write-Offs
                </span>
                <div className="rounded-lg bg-rose-50 p-1.5 text-rose-600">
                  <Trash2 className="h-4 w-4" />
                </div>
              </div>
              <p className="mt-2 font-mono-num text-2xl font-bold text-rose-700">
                {formatCurrency(data.kpis.totalScrapCost)}
              </p>
              <p className="mt-1 text-xs text-slate-500">
                <span className="font-mono-num font-semibold text-slate-700">
                  {data.kpis.scrapCount}
                </span>{" "}
                scrapped lots (
                {data.kpis.totalCoq > 0
                  ? Math.round((data.kpis.totalScrapCost / data.kpis.totalCoq) * 100)
                  : 0}
                % of CoQ)
              </p>
            </div>

            <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-xs">
              <div className="flex items-center justify-between">
                <span className="text-xs font-semibold uppercase tracking-wider text-slate-500">
                  Rework Labor
                </span>
                <div className="rounded-lg bg-amber-50 p-1.5 text-amber-600">
                  <Wrench className="h-4 w-4" />
                </div>
              </div>
              <p className="mt-2 font-mono-num text-2xl font-bold text-amber-700">
                {formatCurrency(data.kpis.totalReworkLaborCost)}
              </p>
              <p className="mt-1 text-xs text-slate-500">
                <span className="font-mono-num font-semibold text-slate-700">
                  {data.kpis.reworkCount}
                </span>{" "}
                rework orders (
                {data.kpis.totalCoq > 0
                  ? Math.round((data.kpis.totalReworkLaborCost / data.kpis.totalCoq) * 100)
                  : 0}
                % of CoQ)
              </p>
            </div>

            <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-xs">
              <div className="flex items-center justify-between">
                <span className="text-xs font-semibold uppercase tracking-wider text-slate-500">
                  Critical Escalations
                </span>
                <div className="rounded-lg bg-red-50 p-1.5 text-red-600">
                  <AlertOctagon className="h-4 w-4" />
                </div>
              </div>
              <p className="mt-2 font-mono-num text-2xl font-bold text-slate-900">
                {data.kpis.criticalCount}
                <span className="ml-1.5 text-sm font-normal text-slate-400">
                  / {data.kpis.totalDefects} logs
                </span>
              </p>
              <p className="mt-1 text-xs text-slate-500">
                <span className="font-mono-num font-semibold text-red-600">
                  {data.kpis.lineStopCount}
                </span>{" "}
                line stops • {formatNumber(data.kpis.totalUnitsAffected)} pcs
              </p>
            </div>

            <Link
              href="/disposition"
              className="group rounded-xl border border-slate-200 bg-white p-5 shadow-xs hover:border-slate-300 hover:shadow-sm transition-all"
            >
              <div className="flex items-center justify-between">
                <span className="text-xs font-semibold uppercase tracking-wider text-slate-500">
                  Pending MRB Queue
                </span>
                <div className="rounded-lg bg-sky-50 p-1.5 text-sky-600 group-hover:bg-sky-100">
                  <Clock className="h-4 w-4" />
                </div>
              </div>
              <div className="mt-2 flex items-baseline justify-between">
                <p className="font-mono-num text-2xl font-bold text-slate-900">
                  {data.kpis.pendingCount}
                </p>
                <span className="inline-flex items-center text-xs font-semibold text-sky-700 group-hover:underline">
                  Review <ArrowUpRight className="h-3.5 w-3.5" />
                </span>
              </div>
              <p className="mt-1 text-xs text-slate-500">
                At-risk exposure:{" "}
                <span className="font-mono-num font-semibold text-slate-700">
                  {formatCurrency(data.kpis.pendingMaterialExposure)}
                </span>
              </p>
            </Link>
          </div>

          {/* Executive P&L Impact Rollup + 30-Day Trend Chart */}
          <div className="grid gap-6 lg:grid-cols-12">
            {/* P&L Financial Impact Statement */}
            <div className="lg:col-span-5 rounded-xl border border-slate-200 bg-white shadow-xs flex flex-col">
              <div className="border-b border-slate-100 px-5 py-4 flex items-center justify-between">
                <div>
                  <h2 className="text-base font-bold text-slate-900">
                    P&amp;L Gross Margin Impact
                  </h2>
                  <p className="text-xs text-slate-500">
                    {data.periodDays}-day manufacturing profit &amp; loss variance statement
                  </p>
                </div>
                <span className="inline-flex items-center gap-1 rounded-full bg-rose-50 px-2.5 py-1 text-xs font-bold text-rose-700 border border-rose-200 font-mono-num">
                  <TrendingDown className="h-3.5 w-3.5" />-{data.pnl.marginErosionBps} bps
                </span>
              </div>

              <div className="p-5 flex-1 flex flex-col justify-between space-y-4">
                <div className="divide-y divide-slate-100 text-sm">
                  <div className="flex items-center justify-between py-2.5">
                    <span className="font-medium text-slate-700">
                      Period Shipped Plant Revenue
                    </span>
                    <span className="font-mono-num font-semibold text-slate-900">
                      {formatCurrency(data.pnl.periodRevenue)}
                    </span>
                  </div>
                  <div className="flex items-center justify-between py-2.5">
                    <span className="text-slate-500">
                      Less: Standard Manufacturing COGS (64%)
                    </span>
                    <span className="font-mono-num text-slate-600">
                      ({formatCurrency(data.pnl.standardCogs)})
                    </span>
                  </div>
                  <div className="flex items-center justify-between py-2.5 bg-slate-50/70 px-2 -mx-2 rounded">
                    <span className="font-semibold text-slate-800">
                      Standard Gross Profit ({data.pnl.standardGrossMarginPct.toFixed(2)}%)
                    </span>
                    <span className="font-mono-num font-bold text-slate-900">
                      {formatCurrency(data.pnl.standardGrossProfit)}
                    </span>
                  </div>
                  <div className="flex items-center justify-between py-2.5">
                    <span className="flex items-center gap-2 text-rose-700 font-medium">
                      <span className="h-2 w-2 rounded-full bg-rose-500" />
                      Less: Direct Scrap Material Write-Offs
                    </span>
                    <span className="font-mono-num font-semibold text-rose-700">
                      ({formatCurrency(data.pnl.scrapMaterialWriteOff)})
                    </span>
                  </div>
                  <div className="flex items-center justify-between py-2.5">
                    <span className="flex items-center gap-2 text-amber-700 font-medium">
                      <span className="h-2 w-2 rounded-full bg-amber-500" />
                      Less: Rework &amp; MRB Labor Variance
                    </span>
                    <span className="font-mono-num font-semibold text-amber-700">
                      ({formatCurrency(data.pnl.reworkLaborVariance)})
                    </span>
                  </div>
                  <div className="flex items-center justify-between pt-3.5 pb-1">
                    <div>
                      <p className="font-bold text-slate-900">
                        Net Realized Gross Profit
                      </p>
                      <p className="text-xs text-slate-500">
                        Net Margin: {data.pnl.netGrossMarginPct.toFixed(2)}% (CoQ ={" "}
                        {data.pnl.coqPctOfRevenue.toFixed(2)}% of Rev)
                      </p>
                    </div>
                    <span className="font-mono-num text-lg font-bold text-slate-900">
                      {formatCurrency(data.pnl.netGrossProfit)}
                    </span>
                  </div>
                </div>

                {/* Margin visual bar */}
                <div className="rounded-lg bg-slate-50 p-3 border border-slate-200/80">
                  <div className="flex items-center justify-between text-xs mb-1.5">
                    <span className="font-semibold text-slate-700">
                      CoQ Cost Split (Scrap vs. Rework)
                    </span>
                    <span className="font-mono-num font-bold text-slate-900">
                      {formatCurrency(data.pnl.totalCoqImpact)}
                    </span>
                  </div>
                  <div className="h-2.5 w-full overflow-hidden rounded-full bg-slate-200 flex">
                    <div
                      className="bg-rose-600 transition-all"
                      style={{
                        width: `${
                          data.pnl.totalCoqImpact > 0
                            ? (data.pnl.scrapMaterialWriteOff / data.pnl.totalCoqImpact) * 100
                            : 50
                        }%`,
                      }}
                    />
                    <div
                      className="bg-amber-500 transition-all"
                      style={{
                        width: `${
                          data.pnl.totalCoqImpact > 0
                            ? (data.pnl.reworkLaborVariance / data.pnl.totalCoqImpact) * 100
                            : 50
                        }%`,
                      }}
                    />
                  </div>
                  <div className="mt-2 flex items-center justify-between text-[11px] text-slate-500">
                    <span className="flex items-center gap-1">
                      <span className="h-2 w-2 rounded-xs bg-rose-600" />
                      Scrap Material
                    </span>
                    <span className="flex items-center gap-1">
                      <span className="h-2 w-2 rounded-xs bg-amber-500" />
                      Rework Labor
                    </span>
                  </div>
                </div>
              </div>
            </div>

            {/* Daily CoQ Trend Chart */}
            <div className="lg:col-span-7 rounded-xl border border-slate-200 bg-white shadow-xs">
              <div className="border-b border-slate-100 px-5 py-4 flex items-center justify-between">
                <div>
                  <h2 className="text-base font-bold text-slate-900">
                    Daily Cost of Quality Trend
                  </h2>
                  <p className="text-xs text-slate-500">
                    Daily scrap material &amp; rework labor impact over the last {data.periodDays} days
                  </p>
                </div>
                <span className="text-xs font-mono-num text-slate-500">
                  USD ($)
                </span>
              </div>
              <div className="p-5 h-[330px]">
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
                        <stop offset="5%" stopColor="#e11d48" stopOpacity={0.35} />
                        <stop offset="95%" stopColor="#e11d48" stopOpacity={0.02} />
                      </linearGradient>
                      <linearGradient id="reworkGrad" x1="0" y1="0" x2="0" y2="1">
                        <stop offset="5%" stopColor="#f59e0b" stopOpacity={0.35} />
                        <stop offset="95%" stopColor="#f59e0b" stopOpacity={0.02} />
                      </linearGradient>
                    </defs>
                    <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" vertical={false} />
                    <XAxis
                      dataKey="day"
                      tick={{ fontSize: 11, fill: "#64748b" }}
                      tickLine={false}
                      axisLine={{ stroke: "#cbd5e1" }}
                      minTickGap={20}
                    />
                    <YAxis
                      tick={{ fontSize: 11, fill: "#64748b" }}
                      tickLine={false}
                      axisLine={false}
                      tickFormatter={(v) => `$${v >= 1000 ? `${(v / 1000).toFixed(1)}k` : v}`}
                    />
                    <Tooltip
                      formatter={(value) => formatCurrency(Number(value))}
                      contentStyle={{
                        borderRadius: "10px",
                        border: "1px solid #e2e8f0",
                        fontSize: "12px",
                      }}
                    />
                    <Legend wrapperStyle={{ fontSize: "12px" }} />
                    <Area
                      type="monotone"
                      dataKey="scrapCost"
                      name="Scrap Material ($)"
                      stackId="1"
                      stroke="#e11d48"
                      strokeWidth={2}
                      fill="url(#scrapGrad)"
                    />
                    <Area
                      type="monotone"
                      dataKey="reworkCost"
                      name="Rework Labor ($)"
                      stackId="1"
                      stroke="#f59e0b"
                      strokeWidth={2}
                      fill="url(#reworkGrad)"
                    />
                  </AreaChart>
                </ResponsiveContainer>
              </div>
            </div>
          </div>

          {/* 3-Column Breakdown Charts: By Defect Type, By Work Center, By Shift */}
          <div className="grid gap-6 lg:grid-cols-3">
            {/* By Defect Type */}
            <div className="rounded-xl border border-slate-200 bg-white shadow-xs">
              <div className="border-b border-slate-100 px-5 py-4">
                <h2 className="text-base font-bold text-slate-900">
                  CoQ by Defect Type
                </h2>
                <p className="text-xs text-slate-500">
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
                    <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" horizontal={false} />
                    <XAxis
                      type="number"
                      tick={{ fontSize: 11, fill: "#64748b" }}
                      tickFormatter={(v) => `$${v >= 1000 ? `${(v / 1000).toFixed(0)}k` : v}`}
                    />
                    <YAxis
                      type="category"
                      dataKey="label"
                      width={108}
                      tick={{ fontSize: 11, fill: "#334155" }}
                      tickLine={false}
                      axisLine={false}
                    />
                    <Tooltip
                      formatter={(value) => formatCurrency(Number(value))}
                      contentStyle={{
                        borderRadius: "10px",
                        border: "1px solid #e2e8f0",
                        fontSize: "12px",
                      }}
                    />
                    <Bar dataKey="scrapCost" name="Scrap ($)" stackId="a" fill="#e11d48" />
                    <Bar
                      dataKey="reworkCost"
                      name="Rework ($)"
                      stackId="a"
                      fill="#f59e0b"
                      radius={[0, 4, 4, 0]}
                    />
                  </BarChart>
                </ResponsiveContainer>
              </div>
            </div>

            {/* By Work Center */}
            <div className="rounded-xl border border-slate-200 bg-white shadow-xs">
              <div className="border-b border-slate-100 px-5 py-4 flex items-center justify-between">
                <div>
                  <h2 className="text-base font-bold text-slate-900">
                    CoQ by Work Center
                  </h2>
                  <p className="text-xs text-slate-500">
                    Scrap &amp; rework cost by production cell
                  </p>
                </div>
                <Link
                  href="/qr"
                  className="inline-flex items-center gap-1 text-xs font-semibold text-slate-600 hover:text-slate-900"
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
                    <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" vertical={false} />
                    <XAxis
                      dataKey="code"
                      tick={{ fontSize: 11, fill: "#334155", fontWeight: 600 }}
                      tickLine={false}
                    />
                    <YAxis
                      tick={{ fontSize: 11, fill: "#64748b" }}
                      tickLine={false}
                      axisLine={false}
                      tickFormatter={(v) => `$${v >= 1000 ? `${(v / 1000).toFixed(0)}k` : v}`}
                    />
                    <Tooltip
                      formatter={(value) => formatCurrency(Number(value))}
                      labelFormatter={(code) => {
                        const wc = data.charts.byWorkCenter.find((w) => w.code === code);
                        return wc ? `${wc.code} — ${wc.name}` : String(code);
                      }}
                      contentStyle={{
                        borderRadius: "10px",
                        border: "1px solid #e2e8f0",
                        fontSize: "12px",
                      }}
                    />
                    <Bar dataKey="scrapCost" name="Scrap ($)" stackId="a" fill="#e11d48" />
                    <Bar
                      dataKey="reworkCost"
                      name="Rework ($)"
                      stackId="a"
                      fill="#f59e0b"
                      radius={[4, 4, 0, 0]}
                    />
                  </BarChart>
                </ResponsiveContainer>
              </div>
            </div>

            {/* By Shift */}
            <div className="rounded-xl border border-slate-200 bg-white shadow-xs">
              <div className="border-b border-slate-100 px-5 py-4">
                <h2 className="text-base font-bold text-slate-900">
                  CoQ by Operating Shift
                </h2>
                <p className="text-xs text-slate-500">
                  Day vs. Swing vs. Night shift cost &amp; quality variance
                </p>
              </div>
              <div className="p-4 h-[300px]">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart
                    data={data.charts.byShift}
                    margin={{ top: 8, right: 12, left: 0, bottom: 4 }}
                  >
                    <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" vertical={false} />
                    <XAxis
                      dataKey="label"
                      tick={{ fontSize: 11, fill: "#334155", fontWeight: 600 }}
                      tickLine={false}
                    />
                    <YAxis
                      tick={{ fontSize: 11, fill: "#64748b" }}
                      tickLine={false}
                      axisLine={false}
                      tickFormatter={(v) => `$${v >= 1000 ? `${(v / 1000).toFixed(0)}k` : v}`}
                    />
                    <Tooltip
                      formatter={(value) => formatCurrency(Number(value))}
                      contentStyle={{
                        borderRadius: "10px",
                        border: "1px solid #e2e8f0",
                        fontSize: "12px",
                      }}
                    />
                    <Legend wrapperStyle={{ fontSize: "12px" }} />
                    <Bar dataKey="scrapCost" name="Scrap ($)" fill="#e11d48" radius={[4, 4, 0, 0]} />
                    <Bar dataKey="reworkCost" name="Rework ($)" fill="#f59e0b" radius={[4, 4, 0, 0]} />
                  </BarChart>
                </ResponsiveContainer>
              </div>
            </div>
          </div>

          {/* Bottom Row: Top Costly Parts + Live Twilio SMS Alert Feed */}
          <div className="grid gap-6 lg:grid-cols-12">
            {/* Top Costly Parts */}
            <div className="lg:col-span-6 rounded-xl border border-slate-200 bg-white shadow-xs overflow-hidden">
              <div className="border-b border-slate-100 px-5 py-4 flex items-center justify-between">
                <div>
                  <h2 className="text-base font-bold text-slate-900">
                    Highest-Impact Part Numbers
                  </h2>
                  <p className="text-xs text-slate-500">
                    Top SKUs driving scrap &amp; rework P&amp;L loss
                  </p>
                </div>
                <Link
                  href="/disposition"
                  className="text-xs font-semibold text-sky-700 hover:underline"
                >
                  Open MRB Queue →
                </Link>
              </div>
              <div className="overflow-x-auto">
                <table className="w-full text-left text-sm">
                  <thead className="bg-slate-50 text-[11px] font-semibold uppercase tracking-wider text-slate-500">
                    <tr>
                      <th className="px-5 py-3">Part Number</th>
                      <th className="px-3 py-3 text-right">NCRs</th>
                      <th className="px-3 py-3 text-right">Units</th>
                      <th className="px-5 py-3 text-right">Total CoQ</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {data.topCostlyParts.map((part) => (
                      <tr key={part.partNumber} className="hover:bg-slate-50/60">
                        <td className="px-5 py-3">
                          <p className="font-mono-num text-xs font-bold text-slate-900">
                            {part.partNumber}
                          </p>
                          <p className="text-xs text-slate-500 truncate max-w-[230px]">
                            {part.name} • {part.customer}
                          </p>
                        </td>
                        <td className="px-3 py-3 text-right font-mono-num text-xs text-slate-700">
                          {part.count}
                        </td>
                        <td className="px-3 py-3 text-right font-mono-num text-xs text-slate-700">
                          {part.units}
                        </td>
                        <td className="px-5 py-3 text-right font-mono-num text-xs font-bold text-rose-700">
                          {formatCurrency(part.totalCost)}
                        </td>
                      </tr>
                    ))}
                    {data.topCostlyParts.length === 0 && (
                      <tr>
                        <td colSpan={4} className="px-5 py-8 text-center text-xs text-slate-500">
                          No defect records match the current filter selection.
                        </td>
                      </tr>
                    )}
                  </tbody>
                </table>
              </div>
            </div>

            {/* Live Twilio SMS Escalation Feed */}
            <div className="lg:col-span-6 rounded-xl border border-slate-200 bg-white shadow-xs overflow-hidden flex flex-col">
              <div className="border-b border-slate-100 px-5 py-4 flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <BellRing className="h-4 w-4 text-red-600" />
                  <div>
                    <h2 className="text-base font-bold text-slate-900">
                      Critical SMS / Twilio Escalation Feed
                    </h2>
                    <p className="text-xs text-slate-500">
                      Automated shift-lead paging for Critical defects (Score ≥ 70)
                    </p>
                  </div>
                </div>
                <Link
                  href="/alerts"
                  className="text-xs font-semibold text-sky-700 hover:underline"
                >
                  All Alerts →
                </Link>
              </div>
              <div className="divide-y divide-slate-100 max-h-[340px] overflow-y-auto">
                {data.recentAlerts.slice(0, 6).map((alert) => (
                  <div key={alert.id} className="px-5 py-3.5 hover:bg-slate-50/70">
                    <div className="flex items-start justify-between gap-3">
                      <div className="min-w-0">
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="font-mono-num text-xs font-bold text-slate-900">
                            {alert.defectLog.ticketNumber}
                          </span>
                          <SeverityBadge
                            severity="CRITICAL"
                            score={alert.defectLog.severityScore}
                          />
                          <span className="rounded bg-slate-100 px-1.5 py-0.5 font-mono-num text-[10px] font-medium text-slate-600">
                            {alert.defectLog.workCenter.code}
                          </span>
                        </div>
                        <p className="mt-1 text-xs text-slate-700">
                          SMS to{" "}
                          <span className="font-semibold">{alert.recipientName}</span>{" "}
                          <span className="font-mono-num text-slate-500">
                            ({alert.recipientPhone})
                          </span>
                        </p>
                        <p className="mt-0.5 font-mono-num text-[11px] text-slate-400">
                          SID: {alert.messageSid.slice(0, 18)}… •{" "}
                          {formatShortDate(alert.createdAt)}
                        </p>
                      </div>

                      <div className="shrink-0">
                        {alert.acknowledgedAt ? (
                          <span className="inline-flex items-center gap-1 rounded-md bg-emerald-50 border border-emerald-200 px-2 py-1 text-[11px] font-semibold text-emerald-700">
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
                            className="rounded-md bg-red-600 px-2.5 py-1 text-[11px] font-semibold text-white hover:bg-red-700 disabled:opacity-50"
                          >
                            {ackingId === alert.id ? "…" : "Acknowledge"}
                          </button>
                        )}
                      </div>
                    </div>
                  </div>
                ))}
                {data.recentAlerts.length === 0 && (
                  <div className="px-5 py-8 text-center text-xs text-slate-500">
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
