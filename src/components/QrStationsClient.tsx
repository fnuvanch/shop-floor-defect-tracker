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
    <div className="space-y-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between no-print">
        <div>
          <p className="text-xs font-semibold uppercase tracking-wider text-slate-500">
            Shop Floor Access Points
          </p>
          <h1 className="mt-0.5 text-2xl font-bold tracking-tight text-slate-900">
            Work Center QR Code Stations
          </h1>
          <p className="mt-1 text-sm text-slate-600">
            Print and mount these QR posters at each machine cell. Operators scan to open the login-free mobile inspection form pre-bound to their work center.
          </p>
        </div>
        <button
          type="button"
          onClick={() => window.print()}
          className="inline-flex items-center gap-2 rounded-lg bg-slate-900 px-4 py-2.5 text-xs font-bold text-white hover:bg-slate-800 shadow-xs"
        >
          <Printer className="h-4 w-4" />
          Print Station Posters
        </button>
      </div>

      <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
        {workCenters.map((wc) => {
          const fullUrl = `${origin}/inspect/${wc.slug}`;
          const isSpotlight = wc.slug === "workcenter-4";
          return (
            <div
              key={wc.id}
              className={`print-break-avoid rounded-2xl border bg-white p-5 shadow-xs flex flex-col justify-between ${
                isSpotlight
                  ? "border-amber-400 ring-2 ring-amber-400/30"
                  : "border-slate-200"
              }`}
            >
              <div>
                <div className="flex items-center justify-between gap-2">
                  <span className="rounded-md bg-slate-900 px-2.5 py-1 font-mono-num text-xs font-bold text-amber-400">
                    {wc.code}
                  </span>
                  <span className="inline-flex items-center gap-1 rounded-full bg-emerald-50 border border-emerald-200 px-2 py-0.5 text-[10px] font-bold uppercase text-emerald-700">
                    <ShieldCheck className="h-3 w-3" />
                    No Login
                  </span>
                </div>

                <h2 className="mt-3 text-base font-bold text-slate-900">
                  {wc.name}
                </h2>
                <p className="text-xs text-slate-500">
                  {wc.department} • {formatCurrency(wc.hourlyLaborRate)}/hr rate
                </p>

                <div className="my-5 flex flex-col items-center justify-center rounded-xl border border-slate-200 bg-slate-50 p-5">
                  <div className="rounded-xl bg-white p-3 shadow-xs border border-slate-100">
                    <QRCodeSVG
                      value={fullUrl}
                      size={156}
                      level="M"
                      includeMargin={false}
                    />
                  </div>
                  <p className="mt-3 font-mono-num text-[11px] font-semibold text-slate-700 break-all text-center">
                    /inspect/{wc.slug}
                  </p>
                  <p className="mt-0.5 text-[11px] text-slate-500 flex items-center gap-1">
                    <Smartphone className="h-3 w-3" />
                    Scan with phone camera to log defect
                  </p>
                </div>

                <div className="flex items-center justify-between text-xs text-slate-600 border-t border-slate-100 pt-3">
                  <span>
                    Lead: <strong className="text-slate-800">{wc.shiftLeadName}</strong>
                  </span>
                  <span className="font-mono-num text-[11px] text-slate-500">
                    {wc._count.defects} logs
                  </span>
                </div>
              </div>

              <div className="mt-4 flex items-center gap-2 no-print">
                <Link
                  href={`/inspect/${wc.slug}`}
                  className="flex-1 inline-flex items-center justify-center gap-1.5 rounded-lg bg-slate-900 px-3 py-2 text-xs font-bold text-white hover:bg-slate-800"
                >
                  Open Mobile Form
                  <ExternalLink className="h-3.5 w-3.5" />
                </Link>
                <button
                  type="button"
                  onClick={() => copyUrl(wc.slug)}
                  className="inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50"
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
