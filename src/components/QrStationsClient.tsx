"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { QRCodeSVG } from "qrcode.react";
import { Printer, Copy, Check, ExternalLink } from "lucide-react";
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
    <div className="space-y-5 text-[#F3F4F6] print:text-[#111318]">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between border-b border-[#1F2430] pb-4 no-print">
        <div>
          <h1 className="text-xl font-semibold tracking-tight text-[#F3F4F6]">
            Plant 04 / QR Stations
          </h1>
          <p className="mt-1 text-sm text-[#9CA3AF]">
            Printable station posters binding each machine cell directly to its login-free shop-floor inspection route.
          </p>
        </div>
        <button
          type="button"
          onClick={() => window.print()}
          className="inline-flex items-center gap-1.5 rounded bg-[#E5A00D] px-3.5 py-2 text-xs font-semibold text-[#0B0D11] hover:bg-[#F0AD1E] transition-colors duration-150 self-start sm:self-auto"
        >
          <Printer className="h-3.5 w-3.5" />
          Print Station Posters
        </button>
      </div>

      {/* Print-only Poster Header */}
      <div className="hidden print:block border-b border-[#111318] pb-3 mb-4">
        <p className="font-mono-num text-[10px] uppercase tracking-widest text-[#4B5563]">
          QA-102 · Plant 04 Shop Floor Quality Intake
        </p>
        <h1 className="text-lg font-semibold text-[#111318]">
          Work Center QR Station Posters
        </h1>
      </div>

      {/* Clean 3-Column Architectural Poster Grid */}
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3 print:grid-cols-2 print:gap-4">
        {workCenters.map((wc) => {
          const fullUrl = `${origin}/inspect/${wc.slug}`;
          return (
            <div
              key={wc.id}
              className="print-break-avoid rounded border border-[#1F2430] bg-[#11141B] flex flex-col justify-between divide-y divide-[#1F2430] print:bg-white print:text-[#111318] print:border-[#9CA3AF] print:divide-[#D8DCE3]"
            >
              {/* Station Header */}
              <div className="p-4">
                <div className="flex items-center justify-between gap-2">
                  <span className="rounded-[3px] border border-[#2A3140] bg-[#0E1117] px-1.5 py-0.5 font-mono-num text-[11px] font-medium text-[#F3F4F6] print:bg-[#111318] print:text-white print:border-[#111318]">
                    {wc.code}
                  </span>
                  <span className="font-mono-num text-[11px] text-[#6B7280] print:text-[#4B5563]">
                    {wc._count.defects} logs
                  </span>
                </div>

                <h2 className="mt-2.5 text-sm font-medium text-[#F3F4F6] print:text-[#111318]">
                  {wc.name}
                </h2>
                <p className="mt-0.5 text-xs text-[#9CA3AF] print:text-[#4B5563]">
                  {wc.department} ·{" "}
                  <span className="font-mono-num">
                    {formatCurrency(wc.hourlyLaborRate)}/hr
                  </span>
                </p>
              </div>

              {/* High-Contrast White QR Backing */}
              <div className="p-5 flex flex-col items-center justify-center bg-[#0E1117] print:bg-white">
                <div className="rounded-[4px] bg-white p-3">
                  <QRCodeSVG
                    value={fullUrl}
                    size={156}
                    level="M"
                    includeMargin={false}
                    bgColor="#FFFFFF"
                    fgColor="#111318"
                  />
                </div>
                <p className="mt-3 font-mono-num text-[11px] text-[#D1D5DB] break-all text-center print:text-[#111318]">
                  /inspect/{wc.slug}
                </p>
                <p className="mt-0.5 text-[11px] text-[#6B7280] print:text-[#4B5563]">
                  Scan to log non-conformance · No login
                </p>
              </div>

              {/* Station Metadata + Screen Actions */}
              <div className="px-4 py-3 space-y-3">
                <div className="flex items-center justify-between text-xs text-[#9CA3AF] print:text-[#4B5563]">
                  <span>
                    Lead:{" "}
                    <span className="text-[#F3F4F6] print:text-[#111318]">
                      {wc.shiftLeadName}
                    </span>
                  </span>
                  <span className="font-mono-num text-[11px] text-[#6B7280] print:text-[#4B5563]">
                    {wc.shiftLeadPhone}
                  </span>
                </div>

                <div className="flex items-center gap-2 no-print">
                  <Link
                    href={`/inspect/${wc.slug}`}
                    className="flex-1 inline-flex items-center justify-center gap-1.5 rounded border border-[#2A3140] bg-[#0E1117] px-3 py-1.5 text-xs font-medium text-[#F3F4F6] hover:border-[#E5A00D] hover:text-[#E5A00D] transition-colors duration-150"
                  >
                    Open Form
                    <ExternalLink className="h-3 w-3" />
                  </Link>
                  <button
                    type="button"
                    onClick={() => copyUrl(wc.slug)}
                    className="inline-flex items-center gap-1 rounded border border-[#1F2430] bg-[#0E1117] px-3 py-1.5 text-xs font-medium text-[#9CA3AF] hover:border-[#2A3140] hover:text-[#F3F4F6] transition-colors duration-150"
                  >
                    {copiedSlug === wc.slug ? (
                      <>
                        <Check className="h-3 w-3 text-[#30A46C]" />
                        Copied
                      </>
                    ) : (
                      <>
                        <Copy className="h-3 w-3" />
                        Copy URL
                      </>
                    )}
                  </button>
                </div>
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}
