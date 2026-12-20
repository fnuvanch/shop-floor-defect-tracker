"use client";

import React from "react";
import Link from "next/link";
import { QrCode, X } from "lucide-react";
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
    codes: ["WC-01", "WC-04"],
  },
  {
    id: "BAY_FORMING_WELD",
    zoneCode: "BAY 02",
    title: "Forming & Weld Bay",
    codes: ["WC-02", "WC-03"],
  },
  {
    id: "BAY_FINAL_TEST",
    zoneCode: "BAY 03",
    title: "Final Test & Finish Bay",
    codes: ["WC-05", "WC-06"],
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

  function renderCellRow(cell: FloorCellMetric) {
    const isSelected = selectedWorkCenterId === cell.workCenterId;
    const isDimmed = selectedWorkCenterId !== "ALL" && !isSelected;

    const railClass =
      cell.healthStatus === "LINE_STOP"
        ? "border-l-2 border-l-[#E5484D]"
        : cell.healthStatus === "ELEVATED"
          ? "border-l-2 border-l-[#E5A00D]"
          : "border-l-2 border-l-transparent";

    const fpyClass =
      cell.firstPassYieldPct < 93
        ? "text-[#E5484D]"
        : cell.firstPassYieldPct < 97
          ? "text-[#E5A00D]"
          : "text-[var(--text-primary)]";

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
        className={`relative px-4 py-3.5 transition-colors duration-150 cursor-pointer select-none focus:outline-none focus-visible:bg-[var(--bg-surface-elevated)] ${railClass} ${
          isSelected
            ? "bg-[#E5A00D]/[0.06]"
            : "hover:bg-[var(--bg-surface-elevated)]"
        } ${isDimmed ? "opacity-55 hover:opacity-100" : "opacity-100"}`}
      >
        {/* Cell Header Row */}
        <div className="flex items-start justify-between gap-2">
          <div className="min-w-0">
            <div className="flex items-center gap-2">
              {cell.healthStatus === "LINE_STOP" ? (
                <span className="h-1.5 w-1.5 shrink-0 rounded-full bg-[#E5484D] pulse-dot-stop" />
              ) : cell.healthStatus === "ELEVATED" ? (
                <span className="h-1.5 w-1.5 shrink-0 rounded-full bg-[#E5A00D]" />
              ) : (
                <span className="h-1.5 w-1.5 shrink-0 rounded-full bg-[#30A46C]" />
              )}
              <span className="font-mono-num text-xs font-semibold tracking-tight text-[var(--text-primary)]">
                {cell.code}
              </span>
              {isSelected && (
                <span className="rounded-[3px] border border-[#E5A00D]/45 bg-[#E5A00D]/10 px-1.5 py-0.5 font-mono-num text-[9px] uppercase tracking-wider text-[#E5A00D] leading-none">
                  Filtered
                </span>
              )}
            </div>
            <p className="mt-0.5 truncate text-xs text-[var(--text-secondary)]">
              {cell.name}
            </p>
          </div>

          {cell.healthStatus === "LINE_STOP" ? (
            <span className="shrink-0 rounded-[3px] border border-[#E5484D]/45 bg-[#E5484D]/10 px-1.5 py-0.5 font-mono-num text-[10px] font-medium uppercase tracking-wider text-[#F87171] leading-none">
              LINE STOP{cell.activeLineStops > 1 ? ` (${cell.activeLineStops})` : ""}
            </span>
          ) : cell.healthStatus === "ELEVATED" ? (
            <span className="shrink-0 rounded-[3px] border border-[#E5A00D]/45 bg-[#E5A00D]/10 px-1.5 py-0.5 font-mono-num text-[10px] font-medium uppercase tracking-wider text-[#E5A00D] leading-none">
              ELEVATED
            </span>
          ) : (
            <span className="shrink-0 font-mono-num text-[10px] uppercase tracking-wider text-[var(--text-muted)]">
              NOMINAL
            </span>
          )}
        </div>

        {/* Flat Aligned Monospace Telemetry Columns — Zero Nested Boxes */}
        <div className="mt-3 grid grid-cols-3 gap-3">
          <div>
            <p className="text-[10px] uppercase tracking-wider text-[var(--text-muted)]">
              FPY
            </p>
            <p className={`mt-0.5 font-mono-num text-sm font-medium ${fpyClass}`}>
              {cell.firstPassYieldPct.toFixed(1)}%
            </p>
          </div>
          <div>
            <p className="text-[10px] uppercase tracking-wider text-[var(--text-muted)]">
              {periodDays}D CoQ
            </p>
            <p className="mt-0.5 font-mono-num text-sm font-medium text-[var(--text-primary)]">
              {formatCurrency(cell.totalCost, true)}
            </p>
          </div>
          <div>
            <p className="text-[10px] uppercase tracking-wider text-[var(--text-muted)]">
              Pending
            </p>
            <p
              className={`mt-0.5 font-mono-num text-sm font-medium ${
                cell.pendingCount > 0 ? "text-[#E5A00D]" : "text-[var(--text-muted)]"
              }`}
            >
              {cell.pendingCount}
              <span className="ml-1 text-[10px] font-normal text-[var(--text-muted)]">
                MRB
              </span>
            </p>
          </div>
        </div>

        {/* Quiet Metadata & QR Action */}
        <div className="mt-3 flex items-center justify-between gap-2 text-[11px] text-[var(--text-muted)]">
          <div className="truncate">
            <span>{cell.shiftLeadName}</span>
            <span className="mx-1.5 opacity-50">·</span>
            <span className="font-mono-num">{cell.defectCount} NCRs</span>
            {cell.criticalCount > 0 && (
              <span className="ml-1.5 font-mono-num text-[#E5484D]">
                {cell.criticalCount} crit
              </span>
            )}
          </div>

          <Link
            href={`/inspect/${cell.slug}`}
            onClick={(e) => e.stopPropagation()}
            className="inline-flex shrink-0 items-center gap-1 rounded-[3px] border border-[var(--border-subtle)] px-1.5 py-0.5 text-[11px] text-[var(--text-secondary)] transition-colors duration-150 hover:border-[var(--border-strong)] hover:text-[var(--text-primary)]"
          >
            <QrCode className="h-3 w-3 opacity-75" />
            QR Form
          </Link>
        </div>
      </div>
    );
  }

  return (
    <section className="rounded border border-[var(--border-subtle)] bg-[var(--bg-surface)] overflow-hidden">
      {/* Unified Floor Map Header */}
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[var(--border-subtle)] px-4 py-3">
        <div className="flex flex-wrap items-baseline gap-2.5">
          <h2 className="text-sm font-medium text-[var(--text-primary)]">
            Plant 04 Floor Map
          </h2>
          <span className="font-mono-num text-xs text-[var(--text-muted)]">
            6 cells · 3 bays — select a cell to filter ledger
          </span>
        </div>

        <div className="flex flex-wrap items-center gap-3 text-xs">
          <div className="flex items-center gap-2.5 font-mono-num text-[11px]">
            <span className={lineStopTotal > 0 ? "text-[#E5484D]" : "text-[var(--text-muted)]"}>
              {lineStopTotal} Stop
            </span>
            <span className="text-[var(--border-strong)]">/</span>
            <span className={elevatedTotal > 0 ? "text-[#E5A00D]" : "text-[var(--text-muted)]"}>
              {elevatedTotal} Elev
            </span>
            <span className="text-[var(--border-strong)]">/</span>
            <span className="text-[var(--text-muted)]">{nominalTotal} Nom</span>
          </div>

          {selectedCell && (
            <button
              type="button"
              onClick={() => onSelectWorkCenter("ALL")}
              className="inline-flex items-center gap-1 rounded border border-[#E5A00D]/55 bg-[#E5A00D]/10 px-2 py-0.5 font-mono-num text-[11px] font-medium text-[#E5A00D] transition-colors duration-150 hover:bg-[#E5A00D]/20 cursor-pointer"
            >
              <span>{selectedCell.code}</span>
              <X className="h-3 w-3" />
              Clear
            </button>
          )}
        </div>
      </div>

      {/* 3 Hairline-Divided Manufacturing Bays */}
      <div className="grid grid-cols-1 lg:grid-cols-3 divide-y lg:divide-y-0 lg:divide-x divide-[var(--border-subtle)]">
        {PLANT_BAYS.map((bay) => {
          const bayCells = bay.codes
            .map((code) => cellByCode.get(code))
            .filter((c): c is FloorCellMetric => Boolean(c));

          return (
            <div key={bay.id} className="flex flex-col">
              <div className="flex items-center justify-between border-b border-[var(--border-subtle)] bg-[var(--bg-recessed)] px-4 py-2">
                <span className="text-xs font-medium text-[var(--text-secondary)]">
                  {bay.title}
                </span>
                <span className="font-mono-num text-[10px] uppercase tracking-wider text-[var(--text-muted)]">
                  {bay.zoneCode}
                </span>
              </div>

              <div className="divide-y divide-[var(--border-subtle)] flex-1">
                {bayCells.map((cell) => renderCellRow(cell))}
                {bayCells.length === 0 && (
                  <div className="px-4 py-6 text-xs text-[var(--text-muted)]">
                    No active cells in {bay.title}.
                  </div>
                )}
              </div>
            </div>
          );
        })}
      </div>

      {extraCells.length > 0 && (
        <div className="grid border-t border-[var(--border-subtle)] sm:grid-cols-2 lg:grid-cols-3 divide-y sm:divide-y-0 sm:divide-x divide-[var(--border-subtle)]">
          {extraCells.map((cell) => renderCellRow(cell))}
        </div>
      )}
    </section>
  );
}
