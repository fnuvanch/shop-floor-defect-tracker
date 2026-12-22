"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { QRCodeSVG } from "qrcode.react";
import { Printer, Copy, Check, ExternalLink, ShieldCheck } from "lucide-react";
import { formatCurrency } from "@/lib/format";

interface WorkCenterCard {
  id: string;
  slug: string;
  code: string;
  name: string;
  department: string;
  hourlyLaborRate: number;
  shiftLeadName: string;
  shiftLeadPhone: string;
  _count: { defects: number };
}

export function QrStationsClient({
  workCenters,
}: {
  workCenters: WorkCenterCard[];
}) {
  const [origin, setOrigin] = useState<string>(
    process.env.NEXT_PUBLIC_APP_URL || "http://localhost:3000"
  );
  const [copiedSlug, setCopiedSlug] = useState<string | null>(null);

  useEffect(() => {
    if (typeof window !== "undefined") {
      setOrigin(window.location.origin);
    }
  }, []);

  async function copyUrl(slug: string) {
    const url = `${origin}/inspect/${slug}`;
    await navigator.clipboard.writeText(url);
    setCopiedSlug(slug);
    setTimeout(() => setCopiedSlug(null), 2000);
  }

  return (
    <div className="space-y-6 text-slate-900">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between no-print">
        <div>
          <h1 className="font-display-serif text-2xl sm:text-[28px] font-normal tracking-tight text-slate-900">
            Floor &amp; QR Stations
          </h1>
          <p className="mt-1 text-sm text-slate-600">
            Print and mount station posters at each machine cell for zero-login mobile defect capture.
          </p>
        </div>
        <button
          type="button"
          onClick={() => window.print()}
          className="inline-flex items-center gap-2 rounded-lg bg-[var(--brand,#D97706)] px-4 py-2 text-xs font-semibold text-white hover:bg-[var(--brand-hover,#B45309)] shadow-xs self-start sm:self-auto cursor-pointer t-press t-focus"
        >
          <Printer className="h-4 w-4" />
          Print Station Posters
        </button>
      </div>

      {/* Print-only Header */}
      <div className="hidden print:block border-b border-slate-900 pb-3 mb-4">
        <p className="text-[10px] font-semibold uppercase tracking-widest text-slate-600">
          QA-102 · Shop Floor Quality Intake
        </p>
        <h1 className="font-display-serif text-xl font-semibold text-slate-950">
          Work Center QR Station Posters
        </h1>
      </div>

      <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3 print:grid-cols-2 print:gap-4">
        {workCenters.map((wc) => {
          const fullUrl = `${origin}/inspect/${wc.slug}`;
          return (
            <div
              key={wc.id}
              className="print-break-avoid rounded-xl border border-slate-200 bg-white p-5 flex flex-col justify-between shadow-2xs print:shadow-none print:border-slate-400"
            >
              <div>
                <div className="flex items-center justify-between gap-2">
                  <span className="rounded-md bg-slate-900 px-2.5 py-1 font-mono-num text-xs font-semibold text-white">
                    {wc.code}
                  </span>
                  <span className="inline-flex items-center gap-1 rounded-full border border-emerald-200 bg-emerald-50 px-2.5 py-0.5 text-[10px] font-semibold text-emerald-800">
                    <ShieldCheck className="h-3 w-3" />
                    Zero-Login QR
                  </span>
                </div>

                <h2 className="mt-3 text-base font-semibold text-slate-900">
                  {wc.name}
                </h2>
                <p className="text-xs text-slate-500">
                  {wc.department} ·{" "}
                  <span className="font-mono-num">
                    {formatCurrency(wc.hourlyLaborRate)}/hr
                  </span>
                </p>

                <div className="my-5 flex flex-col items-center justify-center rounded-xl border border-slate-200 bg-[#F8F9FB] p-4 print:bg-white">
                  <div className="rounded-lg bg-white p-3">
                    <QRCodeSVG
                      value={fullUrl}
                      size={156}
                      level="M"
                      includeMargin={false}
                      bgColor="#FFFFFF"
                      fgColor="#111827"
                    />
                  </div>
                  <p className="mt-3 font-mono-num text-[11px] font-medium text-slate-700 break-all text-center">
                    /inspect/{wc.slug}
                  </p>
                  <p className="mt-0.5 text-[11px] text-slate-500">
                    Scan with phone camera to log inspection
                  </p>
                </div>

                <div className="flex items-center justify-between border-t border-slate-100 pt-3 text-xs text-slate-600">
                  <span>
                    Lead: <strong className="text-slate-900">{wc.shiftLeadName}</strong>
                  </span>
                  <span className="font-mono-num text-[11px] text-slate-500">
                    {wc._count.defects} logs
                  </span>
                </div>
              </div>

              <div className="mt-4 flex items-center gap-2 no-print">
                <Link
                  href={`/inspect/${wc.slug}`}
                  className="flex-1 inline-flex items-center justify-center gap-1.5 rounded-lg bg-[var(--brand,#D97706)] px-3 py-2 text-xs font-semibold text-white hover:bg-[var(--brand-hover,#B45309)] cursor-pointer t-press t-focus"
                >
                  Open Mobile Form
                  <ExternalLink className="h-3.5 w-3.5" />
                </Link>
                <button
                  type="button"
                  onClick={() => copyUrl(wc.slug)}
                  className={`inline-flex items-center gap-1 rounded-lg border px-3 py-2 text-xs font-semibold cursor-pointer t-press t-focus ${
                    copiedSlug === wc.slug
                      ? "border-emerald-200 bg-emerald-50 text-emerald-800"
                      : "border-slate-200 bg-white text-slate-700 hover:bg-slate-50"
                  }`}
                >
                  {copiedSlug === wc.slug ? (
                    <>
                      <Check className="h-3.5 w-3.5 text-emerald-600" />
                      Copied
                    </>
                  ) : (
                    <>
                      <Copy className="h-3.5 w-3.5" />
                      Copy URL
                    </>
                  )}
                </button>
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}
