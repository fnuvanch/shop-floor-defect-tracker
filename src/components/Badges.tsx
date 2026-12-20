"use client";

import React from "react";
import {
  AlertOctagon,
  AlertTriangle,
  Info,
  Trash2,
  Wrench,
  CheckCircle2,
  Clock,
} from "lucide-react";

export function SeverityBadge({
  severity,
  score,
  size = "sm",
  surface = "dark",
}: {
  severity: string;
  score?: number;
  size?: "sm" | "md";
  surface?: "dark" | "light";
}) {
  const padding = size === "md" ? "px-3 py-1 text-xs" : "px-2 py-0.5 text-[11px]";
  const isLight = surface === "light";

  if (severity === "CRITICAL") {
    const tone = isLight
      ? "border-red-300 bg-red-50 text-red-700"
      : "qa-badge-critical border-red-500/35 bg-red-500/15 text-red-300 shadow-[inset_0_1px_0_rgba(248,113,113,0.18)]";
    return (
      <span
        className={`inline-flex items-center gap-1 rounded-full border font-semibold tracking-wide ${tone} ${padding}`}
      >
        <AlertOctagon className="h-3.5 w-3.5 shrink-0" />
        CRITICAL
        {score !== undefined && (
          <span className="font-mono-num opacity-85">({score})</span>
        )}
      </span>
    );
  }

  if (severity === "MAJOR") {
    const tone = isLight
      ? "border-amber-300 bg-amber-50 text-amber-900"
      : "qa-badge-major border-amber-500/35 bg-amber-500/15 text-amber-300 shadow-[inset_0_1px_0_rgba(251,191,36,0.15)]";
    return (
      <span
        className={`inline-flex items-center gap-1 rounded-full border font-semibold tracking-wide ${tone} ${padding}`}
      >
        <AlertTriangle className="h-3.5 w-3.5 shrink-0" />
        MAJOR
        {score !== undefined && (
          <span className="font-mono-num opacity-85">({score})</span>
        )}
      </span>
    );
  }

  const tone = isLight
    ? "border-sky-300 bg-sky-50 text-sky-800"
    : "qa-badge-minor border-sky-500/35 bg-sky-500/15 text-sky-300 shadow-[inset_0_1px_0_rgba(56,189,248,0.15)]";

  return (
    <span
      className={`inline-flex items-center gap-1 rounded-full border font-semibold tracking-wide ${tone} ${padding}`}
    >
      <Info className="h-3.5 w-3.5 shrink-0" />
      MINOR
      {score !== undefined && (
        <span className="font-mono-num opacity-85">({score})</span>
      )}
    </span>
  );
}

export function DispositionBadge({
  status,
  surface = "dark",
}: {
  status: string;
  surface?: "dark" | "light";
}) {
  const isLight = surface === "light";

  if (status === "SCRAP") {
    const tone = isLight
      ? "border-rose-300 bg-rose-50 text-rose-700"
      : "qa-badge-scrap border-rose-500/35 bg-rose-500/15 text-rose-300";
    return (
      <span
        className={`inline-flex items-center gap-1 rounded-md border px-2 py-0.5 text-[11px] font-semibold tracking-wide ${tone}`}
      >
        <Trash2 className="h-3 w-3 shrink-0" />
        SCRAP
      </span>
    );
  }

  if (status === "REWORK") {
    const tone = isLight
      ? "border-amber-300 bg-amber-50 text-amber-900"
      : "qa-badge-rework border-amber-500/35 bg-amber-500/15 text-amber-300";
    return (
      <span
        className={`inline-flex items-center gap-1 rounded-md border px-2 py-0.5 text-[11px] font-semibold tracking-wide ${tone}`}
      >
        <Wrench className="h-3 w-3 shrink-0" />
        REWORK
      </span>
    );
  }

  if (status === "USE_AS_IS") {
    const tone = isLight
      ? "border-emerald-300 bg-emerald-50 text-emerald-800"
      : "qa-badge-useasis border-emerald-500/35 bg-emerald-500/15 text-emerald-300";
    return (
      <span
        className={`inline-flex items-center gap-1 rounded-md border px-2 py-0.5 text-[11px] font-semibold tracking-wide ${tone}`}
      >
        <CheckCircle2 className="h-3 w-3 shrink-0" />
        USE-AS-IS
      </span>
    );
  }

  const tone = isLight
    ? "border-slate-300 bg-slate-100 text-slate-700"
    : "qa-badge-pending border-slate-500/35 bg-slate-500/15 text-slate-300";

  return (
    <span
      className={`inline-flex items-center gap-1 rounded-md border px-2 py-0.5 text-[11px] font-semibold tracking-wide ${tone}`}
    >
      <Clock className="h-3 w-3 shrink-0" />
      PENDING MRB
    </span>
  );
}
