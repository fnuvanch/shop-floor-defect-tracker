"use client";

import React from "react";
import Link from "next/link";
import {
  Cpu,
  Flame,
  Gauge,
  QrCode,
  X,
  AlertOctagon,
  AlertTriangle,
  CheckCircle2,
  MapPin,
  Filter,
} from "lucide-react";
import { formatCurrency } from "@/lib/format";

export interface FloorCellMetric {
  workCenterId: string;
  code: string;
  slug: string;
  name: string;
  department: string;
  hourlyLaborRate: number;
  shiftLeadName: string;
  shiftLeadPhone?: string;
  defectCount: number;
  criticalCount: number;
  pendingCount: number;
  activeLineStops: number;
  totalCost: number;
  firstPassYieldPct: number;
  healthStatus: "LINE_STOP" | "ELEVATED" | "NOMINAL";
  lastDefectAt?: string | null;
}

interface PlantFloorMapProps {
  floorCells: FloorCellMetric[];
  selectedWorkCenterId: string;
  onSelectWorkCenter: (workCenterId: string) => void;
  periodDays: number;
}

const PLANT_BAYS = [
  {
    id: "BAY_MACHINING",
    zoneCode: "BAY 01",
    title: "Machining Bay",
    subtitle: "5-Axis CNC & Turning Cells",
    codes: ["WC-01", "WC-04"],
    icon: Cpu,
  },
  {
    id: "BAY_FORMING_WELD",
    zoneCode: "BAY 02",
    title: "Forming & Weld Bay",
    subtitle: "Robotic TIG & High-Tonnage Press",
    codes: ["WC-02", "WC-03"],
    icon: Flame,
  },
  {
    id: "BAY_FINAL_TEST",
    zoneCode: "BAY 03",
    title: "Final Test & Finish Bay",
    subtitle: "Hydrostatic Test & Coatings",
    codes: ["WC-05", "WC-06"],
    icon: Gauge,
  },
] as const;

export function PlantFloorMap({
  floorCells,
  selectedWorkCenterId,
  onSelectWorkCenter,
  periodDays,
}: PlantFloorMapProps) {
  const cellByCode = new Map(floorCells.map((c) => [c.code.toUpperCase(), c]));
  const assignedCodes = new Set<string>(PLANT_BAYS.flatMap((b) => [...b.codes]));
  const extraCells = floorCells.filter((c) => !assignedCodes.has(c.code.toUpperCase()));

  const lineStopTotal = floorCells.filter((c) => c.healthStatus === "LINE_STOP").length;
  const elevatedTotal = floorCells.filter((c) => c.healthStatus === "ELEVATED").length;
  const nominalTotal = floorCells.filter((c) => c.healthStatus === "NOMINAL").length;

  const selectedCell = floorCells.find((c) => c.workCenterId === selectedWorkCenterId);

  function renderCellCard(cell: FloorCellMetric) {
    const isSelected = selectedWorkCenterId === cell.workCenterId;
    const isDimmed = selectedWorkCenterId !== "ALL" && !isSelected;

    const statusConfig =
      cell.healthStatus === "LINE_STOP"
        ? {
            label:
              cell.activeLineStops > 0
                ? `LINE STOP (${cell.activeLineStops})`
                : "LINE STOP",
            dotClass: "bg-red-500 pulse-dot-crimson",
            borderClass: "border-red-500/55 hover:border-red-400",
            badgeClass:
              "border-red-500/40 bg-red-500/15 text-red-400",
            topAccent: "bg-gradient-to-r from-red-500 via-rose-500 to-transparent",
            Icon: AlertOctagon,
          }
        : cell.healthStatus === "ELEVATED"
          ? {
              label: "ELEVATED",
              dotClass: "bg-amber-400 pulse-dot-amber",
              borderClass: "border-amber-500/45 hover:border-amber-400",
              badgeClass:
                "border-amber-500/35 bg-amber-500/15 text-amber-400",
              topAccent: "bg-gradient-to-r from-amber-400 via-orange-400 to-transparent",
              Icon: AlertTriangle,
            }
          : {
              label: "NOMINAL",
              dotClass: "bg-emerald-400 pulse-dot-emerald",
              borderClass: "border-emerald-500/30 hover:border-emerald-400/70",
              badgeClass:
                "border-emerald-500/35 bg-emerald-500/15 text-emerald-400",
              topAccent: "bg-gradient-to-r from-emerald-400/80 via-teal-400/50 to-transparent",
              Icon: CheckCircle2,
            };

    const fpyColor =
      cell.firstPassYieldPct >= 97
        ? "text-emerald-400"
        : cell.firstPassYieldPct >= 93
          ? "text-amber-400"
          : "text-rose-400";

    const handleToggle = () => {
      onSelectWorkCenter(isSelected ? "ALL" : cell.workCenterId);
    };

    return (
      <div
        key={cell.workCenterId}
        role="button"
        tabIndex={0}
        onClick={handleToggle}
        onKeyDown={(e) => {
          if (e.key === "Enter" || e.key === " ") {
            e.preventDefault();
            handleToggle();
          }
        }}
        aria-pressed={isSelected}
        className={`group relative overflow-hidden rounded-xl border bg-[var(--bg-surface)] p-3.5 transition-all cursor-pointer select-none focus:outline-none focus-visible:ring-2 focus-visible:ring-cyan-400 ${
          isSelected
            ? "border-cyan-400 ring-2 ring-cyan-400/75 shadow-lg shadow-cyan-950/35"
            : statusConfig.borderClass
        } ${isDimmed ? "opacity-60 hover:opacity-100" : "opacity-100"}`}
      >
        {/* Top SCADA telemetry indicator strip */}
        <div className={`absolute inset-x-0 top-0 h-[2px] ${statusConfig.topAccent}`} />

        {/* Cell Header */}
        <div className="flex items-start justify-between gap-2">
          <div className="min-w-0">
            <div className="flex items-center gap-2">
              <span className={`h-2.5 w-2.5 shrink-0 rounded-full ${statusConfig.dotClass}`} />
              <span className="font-mono-num text-sm font-bold tracking-tight text-[var(--text-primary)]">
                {cell.code}
              </span>
              {isSelected && (
                <span className="inline-flex items-center gap-1 rounded bg-cyan-500/20 px-1.5 py-0.5 text-[10px] font-bold uppercase tracking-wider text-cyan-300">
                  <Filter className="h-2.5 w-2.5" />
                  Filtered
                </span>
              )}
            </div>
            <p className="mt-0.5 truncate text-xs font-semibold text-[var(--text-secondary)]">
              {cell.name}
            </p>
          </div>

          <span
            className={`inline-flex shrink-0 items-center gap-1 rounded-full border px-2 py-0.5 font-mono-num text-[10px] font-bold tracking-wide ${statusConfig.badgeClass}`}
          >
            <statusConfig.Icon className="h-3 w-3" />
            {statusConfig.label}
          </span>
        </div>

        {/* Cell Telemetry Grid */}
        <div className="mt-3 grid grid-cols-3 gap-2 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-recessed)] p-2">
          <div>
            <p className="text-[10px] font-semibold uppercase tracking-wider text-[var(--text-muted)]">
              FPY %
            </p>
            <p className={`mt-0.5 font-mono-num text-sm font-bold ${fpyColor}`}>
              {cell.firstPassYieldPct.toFixed(1)}%
            </p>
          </div>
          <div className="border-x border-[var(--border-subtle)] px-2">
            <p className="text-[10px] font-semibold uppercase tracking-wider text-[var(--text-muted)]">
              {periodDays}D CoQ
            </p>
            <p className="mt-0.5 font-mono-num text-sm font-bold text-[var(--text-primary)]">
              {formatCurrency(cell.totalCost, true)}
            </p>
          </div>
          <div className="pl-1">
            <p className="text-[10px] font-semibold uppercase tracking-wider text-[var(--text-muted)]">
              Pending
            </p>
            <p
              className={`mt-0.5 font-mono-num text-sm font-bold ${
                cell.pendingCount > 0 ? "text-amber-400" : "text-[var(--text-secondary)]"
              }`}
            >
              {cell.pendingCount}
              <span className="ml-1 text-[10px] font-normal text-[var(--text-muted)]">
                MRB
              </span>
            </p>
          </div>
        </div>

        {/* Cell Footer */}
        <div className="mt-2.5 flex items-center justify-between gap-2 text-[11px]">
          <div className="truncate text-[var(--text-muted)]">
            <span className="font-medium text-[var(--text-secondary)]">
              {cell.shiftLeadName}
            </span>
            <span className="mx-1.5 opacity-50">•</span>
            <span className="font-mono-num">{cell.defectCount} NCRs</span>
            {cell.criticalCount > 0 && (
              <span className="ml-1 font-mono-num font-semibold text-rose-400">
                ({cell.criticalCount} Crit)
              </span>
            )}
          </div>

          <Link
            href={`/inspect/${cell.slug}`}
            onClick={(e) => e.stopPropagation()}
            className="inline-flex shrink-0 items-center gap-1 rounded-md border border-[var(--border-subtle)] bg-[var(--bg-recessed)] px-2 py-1 text-[11px] font-semibold text-[var(--text-secondary)] transition-colors hover:border-amber-400/60 hover:bg-amber-400/10 hover:text-amber-400"
          >
            <QrCode className="h-3 w-3" />
            QR Form
          </Link>
        </div>
      </div>
    );
  }

  return (
    <section className="tactical-panel rounded-xl overflow-hidden">
      {/* Spatial Map Header */}
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[var(--border-subtle)] px-5 py-3.5">
        <div className="flex items-center gap-2.5">
          <div className="flex h-8 w-8 items-center justify-center rounded-lg border border-cyan-500/30 bg-cyan-500/10 text-cyan-400">
            <MapPin className="h-4 w-4" />
          </div>
          <div>
            <div className="flex items-center gap-2">
              <h2 className="text-sm font-bold tracking-tight text-[var(--text-primary)] sm:text-base">
                Plant 04 — Live Spatial Floor Map
              </h2>
              <span className="hidden sm:inline-block rounded border border-[var(--border-subtle)] bg-[var(--bg-recessed)] px-1.5 py-0.5 font-mono-num text-[10px] font-semibold text-[var(--text-muted)]">
                6 CELLS • 3 BAYS
              </span>
            </div>
            <p className="text-xs text-[var(--text-muted)]">
              Real-time cell health &amp; first-pass yield telemetry. Click any work center to filter the dashboard.
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {/* Status Legend Pills */}
          <div className="flex items-center gap-1.5 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-recessed)] px-2.5 py-1 text-[11px] font-mono-num">
            <span className="inline-flex items-center gap-1.5 text-rose-400 font-semibold">
              <span className="h-2 w-2 rounded-full bg-red-500" />
              {lineStopTotal} Stop
            </span>
            <span className="text-[var(--border-strong)]">|</span>
            <span className="inline-flex items-center gap-1.5 text-amber-400 font-semibold">
              <span className="h-2 w-2 rounded-full bg-amber-400" />
              {elevatedTotal} Elev
            </span>
            <span className="text-[var(--border-strong)]">|</span>
            <span className="inline-flex items-center gap-1.5 text-emerald-400 font-semibold">
              <span className="h-2 w-2 rounded-full bg-emerald-400" />
              {nominalTotal} Nom
            </span>
          </div>

          {selectedCell && (
            <button
              type="button"
              onClick={() => onSelectWorkCenter("ALL")}
              className="inline-flex items-center gap-1.5 rounded-lg border border-cyan-500/45 bg-cyan-500/15 px-2.5 py-1 text-xs font-semibold text-cyan-300 transition-colors hover:bg-cyan-500/25 cursor-pointer"
            >
              <span>Filter: {selectedCell.code}</span>
              <X className="h-3.5 w-3.5" />
              Clear Filter
            </button>
          )}
        </div>
      </div>

      {/* 3 Manufacturing Bays */}
      <div className="p-4 sm:p-5">
        <div className="grid gap-4 lg:grid-cols-3">
          {PLANT_BAYS.map((bay) => {
            const BayIcon = bay.icon;
            const bayCells = bay.codes
              .map((code) => cellByCode.get(code))
              .filter((c): c is FloorCellMetric => Boolean(c));

            const bayHasLineStop = bayCells.some((c) => c.healthStatus === "LINE_STOP");

            return (
              <div
                key={bay.id}
                className={`rounded-xl border border-dashed p-3.5 transition-colors ${
                  bayHasLineStop
                    ? "border-red-500/40 bg-red-950/10"
                    : "border-[var(--border-subtle)] bg-[var(--bg-recessed)]/55"
                }`}
              >
                <div className="mb-3 flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2 min-w-0">
                    <BayIcon className="h-3.5 w-3.5 shrink-0 text-[var(--text-muted)]" />
                    <span className="font-mono-num text-[11px] font-bold uppercase tracking-widest text-[var(--text-primary)]">
                      {bay.title}
                    </span>
                  </div>
                  <span className="shrink-0 font-mono-num text-[10px] font-semibold uppercase tracking-wider text-[var(--text-muted)]">
                    {bay.zoneCode}
                  </span>
                </div>

                <div className="space-y-3">
                  {bayCells.map((cell) => renderCellCard(cell))}
                  {bayCells.length === 0 && (
                    <div className="rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-4 text-center text-xs text-[var(--text-muted)]">
                      No active cells telemetry in {bay.title}.
                    </div>
                  )}
                </div>
              </div>
            );
          })}
        </div>

        {/* Graceful fallback if extra work centers exist beyond WC-01..WC-06 */}
        {extraCells.length > 0 && (
          <div className="mt-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {extraCells.map((cell) => renderCellCard(cell))}
          </div>
        )}
      </div>
    </section>
  );
}
