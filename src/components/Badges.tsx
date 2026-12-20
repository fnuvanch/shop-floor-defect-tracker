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
}: {
  severity: string;
  score?: number;
  size?: "sm" | "md";
}) {
  const padding = size === "md" ? "px-3 py-1 text-xs" : "px-2 py-0.5 text-[11px]";

  if (severity === "CRITICAL") {
    return (
      <span
        className={`inline-flex items-center gap-1 rounded-full border border-red-200 bg-red-50 font-semibold text-red-700 ${padding}`}
      >
        <AlertOctagon className="h-3.5 w-3.5 shrink-0" />
        CRITICAL
        {score !== undefined && <span className="font-mono-num opacity-80">({score})</span>}
      </span>
    );
  }

  if (severity === "MAJOR") {
    return (
      <span
        className={`inline-flex items-center gap-1 rounded-full border border-amber-200 bg-amber-50 font-semibold text-amber-800 ${padding}`}
      >
        <AlertTriangle className="h-3.5 w-3.5 shrink-0" />
        MAJOR
        {score !== undefined && <span className="font-mono-num opacity-80">({score})</span>}
      </span>
    );
  }

  return (
    <span
      className={`inline-flex items-center gap-1 rounded-full border border-sky-200 bg-sky-50 font-semibold text-sky-700 ${padding}`}
    >
      <Info className="h-3.5 w-3.5 shrink-0" />
      MINOR
      {score !== undefined && <span className="font-mono-num opacity-80">({score})</span>}
    </span>
  );
}

export function DispositionBadge({ status }: { status: string }) {
  if (status === "SCRAP") {
    return (
      <span className="inline-flex items-center gap-1 rounded-md border border-rose-200 bg-rose-50 px-2 py-0.5 text-[11px] font-semibold text-rose-700">
        <Trash2 className="h-3 w-3" />
        SCRAP
      </span>
    );
  }
  if (status === "REWORK") {
    return (
      <span className="inline-flex items-center gap-1 rounded-md border border-amber-200 bg-amber-50 px-2 py-0.5 text-[11px] font-semibold text-amber-800">
        <Wrench className="h-3 w-3" />
        REWORK
      </span>
    );
  }
  if (status === "USE_AS_IS") {
    return (
      <span className="inline-flex items-center gap-1 rounded-md border border-emerald-200 bg-emerald-50 px-2 py-0.5 text-[11px] font-semibold text-emerald-700">
        <CheckCircle2 className="h-3 w-3" />
        USE-AS-IS
      </span>
    );
  }
  return (
    <span className="inline-flex items-center gap-1 rounded-md border border-slate-300 bg-slate-100 px-2 py-0.5 text-[11px] font-semibold text-slate-700">
      <Clock className="h-3 w-3" />
      PENDING MRB
    </span>
  );
}
