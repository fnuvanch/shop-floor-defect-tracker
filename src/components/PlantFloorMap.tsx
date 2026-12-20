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

  function renderCellCard(cell: FloorCellMetric) {
    const isSelected = selectedWorkCenterId === cell.workCenterId;
    const isDimmed = selectedWorkCenterId !== "ALL" && !isSelected;

    const fpyClass =
      cell.firstPassYieldPct < 93
        ? "text-rose-700"
        : cell.firstPassYieldPct < 97
          ? "text-amber-700"
          : "text-slate-900";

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
        className={`rounded-lg border p-3.5 transition-all cursor-pointer select-none focus:outline-none ${
          isSelected
            ? "border-[var(--brand)] bg-[var(--brand-soft)]/45 ring-1 ring-[var(--brand)]/30"
            : "border-slate-200 bg-white hover:border-slate-300 hover:bg-slate-50/60"
        } ${isDimmed ? "opacity-60 hover:opacity-100" : "opacity-100"}`}
      >
        <div className="flex items-start justify-between gap-2">
          <div className="min-w-0">
            <div className="flex items-center gap-1.5">
              <span className="font-mono-num text-xs font-bold text-slate-900">
                {cell.code}
              </span>
              {isSelected && (
                <span
                  className="rounded-full px-1.5 py-0.5 text-[10px] font-semibold"
                  style={{
                    backgroundColor: "var(--brand-soft)",
                    color: "var(--brand-text)",
                  }}
                >
                  Active filter
                </span>
              )}
            </div>
            <p className="mt-0.5 truncate text-xs text-slate-600">{cell.name}</p>
          </div>

          {cell.healthStatus === "LINE_STOP" ? (
            <span className="inline-flex shrink-0 items-center gap-1.5 rounded-full border border-rose-200 bg-rose-50 px-2 py-0.5 text-[10px] font-semibold text-rose-800">
              <span className="h-1.5 w-1.5 rounded-full bg-rose-600 pulse-dot-stop" />
              Line Stop
            </span>
          ) : cell.healthStatus === "ELEVATED" ? (
            <span className="inline-flex shrink-0 items-center gap-1.5 rounded-full border border-amber-200 bg-amber-50 px-2 py-0.5 text-[10px] font-semibold text-amber-800">
              <span className="h-1.5 w-1.5 rounded-full bg-amber-500" />
              Elevated
            </span>
          ) : (
            <span className="inline-flex shrink-0 items-center gap-1.5 rounded-full border border-emerald-200 bg-emerald-50 px-2 py-0.5 text-[10px] font-semibold text-emerald-800">
              <span className="h-1.5 w-1.5 rounded-full bg-emerald-600" />
              Nominal
            </span>
          )}
        </div>

        {/* Aligned Tabular Telemetry */}
        <div className="mt-3 grid grid-cols-3 gap-2 border-t border-slate-100 pt-2.5">
          <div>
            <p className="text-[10px] font-semibold uppercase tracking-wider text-slate-400">
              FPY
            </p>
            <p className={`mt-0.5 font-mono-num text-sm font-bold ${fpyClass}`}>
              {cell.firstPassYieldPct.toFixed(1)}%
            </p>
          </div>
          <div>
            <p className="text-[10px] font-semibold uppercase tracking-wider text-slate-400">
              {periodDays}D CoQ
            </p>
            <p className="mt-0.5 font-mono-num text-sm font-bold text-slate-900">
              {formatCurrency(cell.totalCost, true)}
            </p>
          </div>
          <div>
            <p className="text-[10px] font-semibold uppercase tracking-wider text-slate-400">
              Pending
            </p>
            <p
              className={`mt-0.5 font-mono-num text-sm font-bold ${
                cell.pendingCount > 0 ? "text-amber-700" : "text-slate-500"
              }`}
            >
              {cell.pendingCount}
              <span className="ml-0.5 text-[10px] font-normal text-slate-400">
                MRB
              </span>
            </p>
          </div>
        </div>

        <div className="mt-2.5 flex items-center justify-between gap-2 text-[11px] text-slate-500">
          <div className="truncate">
            <span>{cell.shiftLeadName}</span>
            <span className="mx-1 text-slate-300">·</span>
            <span className="font-mono-num">{cell.defectCount} NCRs</span>
            {cell.criticalCount > 0 && (
              <span className="ml-1 font-mono-num font-semibold text-rose-700">
                ({cell.criticalCount} crit)
              </span>
            )}
          </div>

          <Link
            href={`/inspect/${cell.slug}`}
            onClick={(e) => e.stopPropagation()}
            className="inline-flex shrink-0 items-center gap-1 rounded-md border border-slate-200 bg-slate-50 px-2 py-0.5 text-[11px] font-medium text-slate-700 transition-colors hover:border-[var(--brand)] hover:text-[var(--brand-text)]"
          >
            <QrCode className="h-3 w-3 text-slate-400" />
            QR Form
          </Link>
        </div>
      </div>
    );
  }

  return (
    <section className="rounded-xl border border-slate-200 bg-white overflow-hidden">
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-200 px-5 py-3.5">
        <div className="flex flex-wrap items-center gap-2.5">
          <h2 className="text-sm font-semibold text-slate-900">
            Plant 04 Floor Map
          </h2>
          <span className="rounded-md border border-slate-200 bg-slate-50 px-2 py-0.5 font-mono-num text-[10px] font-semibold uppercase tracking-wider text-slate-500">
            From PLC / QR Telemetry
          </span>
        </div>

        <div className="flex flex-wrap items-center gap-2 text-xs">
          <div className="flex items-center gap-2 font-mono-num text-[11px]">
            <span className={lineStopTotal > 0 ? "font-semibold text-rose-700" : "text-slate-400"}>
              {lineStopTotal} Stop
            </span>
            <span className="text-slate-300">·</span>
            <span className={elevatedTotal > 0 ? "font-semibold text-amber-700" : "text-slate-400"}>
              {elevatedTotal} Elevated
            </span>
            <span className="text-slate-300">·</span>
            <span className="text-emerald-700 font-medium">{nominalTotal} Nominal</span>
          </div>

          {selectedCell && (
            <button
              type="button"
              onClick={() => onSelectWorkCenter("ALL")}
              className="inline-flex items-center gap-1 rounded-full border px-2.5 py-0.5 font-mono-num text-[11px] font-semibold transition-colors cursor-pointer"
              style={{
                borderColor: "var(--brand-border)",
                backgroundColor: "var(--brand-soft)",
                color: "var(--brand-text)",
              }}
            >
              <span>{selectedCell.code}</span>
              <X className="h-3 w-3" />
              Clear
            </button>
          )}
        </div>
      </div>

      <div className="grid grid-cols-1 gap-4 p-4 lg:grid-cols-3">
        {PLANT_BAYS.map((bay) => {
          const bayCells = bay.codes
            .map((code) => cellByCode.get(code))
            .filter((c): c is FloorCellMetric => Boolean(c));

          return (
            <div
              key={bay.id}
              className="rounded-lg border border-slate-200/80 bg-[#F8F9FB] p-3"
            >
              <div className="mb-2.5 flex items-center justify-between px-0.5">
                <span className="text-xs font-semibold text-slate-700">
                  {bay.title}
                </span>
                <span className="font-mono-num text-[10px] font-semibold uppercase tracking-wider text-slate-400">
                  {bay.zoneCode}
                </span>
              </div>

              <div className="space-y-2.5">
                {bayCells.map((cell) => renderCellCard(cell))}
                {bayCells.length === 0 && (
                  <div className="rounded-lg border border-slate-200 bg-white p-4 text-center text-xs text-slate-500">
                    No active cells in {bay.title}.
                  </div>
                )}
              </div>
            </div>
          );
        })}
      </div>

      {extraCells.length > 0 && (
        <div className="grid gap-3 border-t border-slate-200 p-4 sm:grid-cols-2 lg:grid-cols-3">
          {extraCells.map((cell) => renderCellCard(cell))}
        </div>
      )}
    </section>
  );
}
