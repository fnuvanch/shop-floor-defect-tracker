"use client";

import React from "react";

export function SeverityBadge({
  severity,
  score,
  size = "sm",
  animatePop = false,
}: {
  severity: string;
  score?: number;
  size?: "sm" | "md";
  surface?: "dark" | "light";
  animatePop?: boolean;
}) {
  const sizing =
    size === "md" ? "px-2.5 py-1 text-xs" : "px-2 py-0.5 text-[11px]";
  const popClass = animatePop ? "t-score-pop" : "";

  if (severity === "CRITICAL") {
    return (
      <span
        className={`inline-flex items-center gap-1.5 rounded-full border border-rose-200 bg-rose-50 font-semibold text-rose-800 transition-colors duration-150 ${sizing} ${popClass}`}
      >
        <span className="h-1.5 w-1.5 rounded-full bg-rose-600 shrink-0" />
        Critical
        {score !== undefined && (
          <span className="font-mono-num opacity-80">({score})</span>
        )}
      </span>
    );
  }

  if (severity === "MAJOR") {
    return (
      <span
        className={`inline-flex items-center gap-1.5 rounded-full border border-amber-200 bg-amber-50 font-semibold text-amber-800 transition-colors duration-150 ${sizing} ${popClass}`}
      >
        <span className="h-1.5 w-1.5 rounded-full bg-amber-500 shrink-0" />
        Major
        {score !== undefined && (
          <span className="font-mono-num opacity-80">({score})</span>
        )}
      </span>
    );
  }

  return (
    <span
      className={`inline-flex items-center gap-1.5 rounded-full border border-slate-200 bg-slate-100 font-semibold text-slate-700 transition-colors duration-150 ${sizing} ${popClass}`}
    >
      <span className="h-1.5 w-1.5 rounded-full bg-slate-400 shrink-0" />
      Minor
      {score !== undefined && (
        <span className="font-mono-num opacity-80">({score})</span>
      )}
    </span>
  );
}

export function DispositionBadge({
  status,
  animatePop = false,
}: {
  status: string;
  surface?: "dark" | "light";
  animatePop?: boolean;
}) {
  const base = `inline-flex items-center gap-1.5 rounded-full border px-2 py-0.5 text-[11px] font-semibold transition-colors duration-150 ${
    animatePop ? "t-score-pop" : ""
  }`;

  if (status === "SCRAP") {
    return (
      <span className={`${base} border-rose-200 bg-rose-50 text-rose-800`}>
        <span className="h-1.5 w-1.5 rounded-full bg-rose-600 shrink-0" />
        Scrap
      </span>
    );
  }

  if (status === "REWORK") {
    return (
      <span className={`${base} border-amber-200 bg-amber-50 text-amber-800`}>
        <span className="h-1.5 w-1.5 rounded-full bg-amber-500 shrink-0" />
        Rework
      </span>
    );
  }

  if (status === "USE_AS_IS") {
    return (
      <span className={`${base} border-emerald-200 bg-emerald-50 text-emerald-800`}>
        <span className="h-1.5 w-1.5 rounded-full bg-emerald-600 shrink-0" />
        Use-As-Is
      </span>
    );
  }

  return (
    <span className={`${base} border-indigo-200 bg-indigo-50 text-indigo-800`}>
      <span className="h-1.5 w-1.5 rounded-full bg-indigo-500 shrink-0" />
      Pending MRB
    </span>
  );
}
