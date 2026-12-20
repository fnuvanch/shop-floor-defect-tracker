"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { QRCodeSVG } from "qrcode.react";
import {
  Printer,
  Copy,
  Check,
  ExternalLink,
  Smartphone,
  ShieldCheck,
} from "lucide-react";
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
    <div className="space-y-6 text-slate-100 print:text-slate-950">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between no-print">
        <div>
          <p className="text-[11px] font-bold uppercase tracking-[0.16em] text-amber-400">
            Shop Floor Access Points
          </p>
          <h1 className="mt-1 text-2xl font-bold tracking-tight text-white">
            Work Center QR Code Stations
          </h1>
          <p className="mt-1 text-sm text-slate-400">
            Print and mount these QR posters at each machine cell. Operators scan to launch the Daylight Mode, login-free mobile inspection form pre-bound to their station.
          </p>
        </div>
        <button
          type="button"
          onClick={() => window.print()}
          className="inline-flex items-center gap-2 rounded-lg bg-amber-500 px-4 py-2.5 text-xs font-bold text-slate-950 hover:bg-amber-400 shadow-xs transition-colors"
        >
          <Printer className="h-4 w-4" />
          Print Station Posters
        </button>
      </div>

      {/* Print-only Poster Header */}
      <div className="hidden print:block border-b-2 border-slate-900 pb-3 mb-4">
        <p className="text-xs font-bold uppercase tracking-widest text-slate-700">
          QA-102 • Plant 04 Shop Floor Quality Intake
        </p>
        <h1 className="text-xl font-bold text-slate-950">
          Work Center QR Station Posters (Zero-Login Daylight Mobile)
        </h1>
      </div>

      <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3 print:grid-cols-2 print:gap-4">
        {workCenters.map((wc) => {
          const fullUrl = `${origin}/inspect/${wc.slug}`;
          const isSpotlight = wc.slug === "workcenter-4";
          return (
            <div
              key={wc.id}
              className={`print-break-avoid rounded-2xl border bg-[#0E1524] p-5 flex flex-col justify-between transition-colors print:bg-white print:text-slate-950 print:border-slate-400 print:ring-0 print:shadow-none ${
                isSpotlight
                  ? "border-amber-500/60 ring-1 ring-amber-500/25"
                  : "border-slate-800 hover:border-slate-700"
              }`}
            >
              <div>
                <div className="flex items-center justify-between gap-2">
                  <span className="rounded-md border border-amber-500/40 bg-amber-500/15 px-2.5 py-1 font-mono-num text-xs font-bold text-amber-300 print:bg-slate-950 print:text-white print:border-slate-950">
                    {wc.code}
                  </span>
                  <span className="inline-flex items-center gap-1 rounded-full border border-emerald-500/35 bg-emerald-500/15 px-2.5 py-0.5 text-[10px] font-bold uppercase text-emerald-300 print:bg-white print:text-slate-900 print:border-slate-400">
                    <ShieldCheck className="h-3 w-3" />
                    No Login
                  </span>
                </div>

                <h2 className="mt-3 text-base font-bold text-white print:text-slate-950">
                  {wc.name}
                </h2>
                <p className="text-xs text-slate-400 print:text-slate-700">
                  {wc.department} •{" "}
                  <span className="font-mono-num">
                    {formatCurrency(wc.hourlyLaborRate)}/hr
                  </span>{" "}
                  rate
                </p>

                {/* Recessed Dark Backing with High-Contrast White QR Square */}
                <div className="my-5 flex flex-col items-center justify-center rounded-xl border border-slate-800 bg-[#070B14] p-5 print:bg-white print:border-slate-300">
                  <div className="rounded-xl bg-white p-3.5 shadow-sm ring-1 ring-white/10 print:ring-0 print:shadow-none">
                    <QRCodeSVG
                      value={fullUrl}
                      size={160}
                      level="M"
                      includeMargin={false}
                      bgColor="#FFFFFF"
                      fgColor="#020617"
                    />
                  </div>
                  <p className="mt-3 font-mono-num text-[11px] font-semibold text-slate-200 break-all text-center print:text-slate-950">
                    /inspect/{wc.slug}
                  </p>
                  <p className="mt-1 text-[11px] text-slate-400 flex items-center gap-1 print:text-slate-700">
                    <Smartphone className="h-3 w-3" />
                    Scan with phone camera to log defect
                  </p>
                </div>

                <div className="flex items-center justify-between text-xs text-slate-400 border-t border-slate-800 pt-3 print:border-slate-300 print:text-slate-800">
                  <span>
                    Lead:{" "}
                    <strong className="text-slate-200 print:text-slate-950">
                      {wc.shiftLeadName}
                    </strong>
                  </span>
                  <span className="font-mono-num text-[11px] text-slate-400 print:text-slate-700">
                    {wc._count.defects} logs
                  </span>
                </div>
              </div>

              <div className="mt-4 flex items-center gap-2 no-print">
                <Link
                  href={`/inspect/${wc.slug}`}
                  className="flex-1 inline-flex items-center justify-center gap-1.5 rounded-lg bg-amber-500 px-3 py-2 text-xs font-bold text-slate-950 hover:bg-amber-400 transition-colors"
                >
                  Open Mobile Form
                  <ExternalLink className="h-3.5 w-3.5" />
                </Link>
                <button
                  type="button"
                  onClick={() => copyUrl(wc.slug)}
                  className="inline-flex items-center gap-1 rounded-lg border border-slate-700 bg-[#070B14] px-3 py-2 text-xs font-semibold text-slate-200 hover:border-slate-600 hover:text-white transition-colors"
                >
                  {copiedSlug === wc.slug ? (
                    <>
                      <Check className="h-3.5 w-3.5 text-emerald-400" />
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
