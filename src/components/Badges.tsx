"use client";

import React from "react";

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
  const sizing =
    size === "md" ? "px-2 py-0.5 text-[11px]" : "px-1.5 py-0.5 text-[10px]";
  const isLight = surface === "light";

  if (severity === "CRITICAL") {
    const tone = isLight
      ? "border-[#C93237]/45 bg-[#FDF2F2] text-[#B91C1C]"
      : "qa-badge-critical border-[#E5484D]/45 bg-[#E5484D]/10 text-[#F87171]";
    return (
      <span
        className={`inline-flex items-center gap-1 rounded-[3px] border font-mono-num font-medium uppercase tracking-wider leading-none ${tone} ${sizing}`}
      >
        <span className="h-1.5 w-1.5 rounded-full bg-current shrink-0" />
        CRITICAL
        {score !== undefined && <span className="opacity-80">{score}</span>}
      </span>
    );
  }

  if (severity === "MAJOR") {
    const tone = isLight
      ? "border-[#B87B08]/45 bg-[#FEF9EC] text-[#9A6304]"
      : "qa-badge-major border-[#E5A00D]/45 bg-[#E5A00D]/10 text-[#E5A00D]";
    return (
      <span
        className={`inline-flex items-center gap-1 rounded-[3px] border font-mono-num font-medium uppercase tracking-wider leading-none ${tone} ${sizing}`}
      >
        <span className="h-1.5 w-1.5 rounded-full bg-current shrink-0" />
        MAJOR
        {score !== undefined && <span className="opacity-80">{score}</span>}
      </span>
    );
  }

  const tone = isLight
    ? "border-[#D8DCE3] bg-[#F1F2EE] text-[#4B5563]"
    : "qa-badge-minor border-[#2A3140] bg-[#161B24] text-[#9CA3AF]";

  return (
    <span
      className={`inline-flex items-center gap-1 rounded-[3px] border font-mono-num font-medium uppercase tracking-wider leading-none ${tone} ${sizing}`}
    >
      MINOR
      {score !== undefined && <span className="opacity-80">{score}</span>}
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
  const base =
    "inline-flex items-center rounded-[3px] border px-1.5 py-0.5 font-mono-num text-[10px] font-medium uppercase tracking-wider leading-none";

  if (status === "SCRAP") {
    const tone = isLight
      ? "border-[#C93237]/45 bg-[#FDF2F2] text-[#B91C1C]"
      : "qa-badge-scrap border-[#E5484D]/45 bg-[#E5484D]/10 text-[#F87171]";
    return <span className={`${base} ${tone}`}>SCRAP</span>;
  }

  if (status === "REWORK") {
    const tone = isLight
      ? "border-[#B87B08]/45 bg-[#FEF9EC] text-[#9A6304]"
      : "qa-badge-rework border-[#E5A00D]/45 bg-[#E5A00D]/10 text-[#E5A00D]";
    return <span className={`${base} ${tone}`}>REWORK</span>;
  }

  if (status === "USE_AS_IS") {
    const tone = isLight
      ? "border-[#248255]/45 bg-[#EFFAF4] text-[#1F7049]"
      : "qa-badge-useasis border-[#30A46C]/45 bg-[#30A46C]/10 text-[#30A46C]";
    return <span className={`${base} ${tone}`}>USE-AS-IS</span>;
  }

  const tone = isLight
    ? "border-[#D8DCE3] bg-[#F1F2EE] text-[#4B5563]"
    : "qa-badge-pending border-[#2A3140] bg-[#161B24] text-[#9CA3AF]";

  return <span className={`${base} ${tone}`}>PENDING MRB</span>;
}
