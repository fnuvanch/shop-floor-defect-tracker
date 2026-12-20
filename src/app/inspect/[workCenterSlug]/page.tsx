import Link from "next/link";
import { prisma } from "@/lib/prisma";
import { toSeverityConfig } from "@/lib/plant-config";
import { DEFAULT_SEVERITY_CONFIG } from "@/lib/severity-engine";
import { ShopFloorInspectionForm } from "@/components/ShopFloorInspectionForm";
import { AlertTriangle, QrCode } from "lucide-react";

export const dynamic = "force-dynamic";

export default async function InspectWorkCenterPage({
  params,
}: {
  params: Promise<{ workCenterSlug: string }>;
}) {
  const { workCenterSlug } = await params;

  const [workCenter, allWorkCenters, parts, plantConfig] = await Promise.all([
    prisma.workCenter.findUnique({ where: { slug: workCenterSlug } }),
    prisma.workCenter.findMany({
      where: { active: true },
      orderBy: { code: "asc" },
    }),
    prisma.part.findMany({ orderBy: { partNumber: "asc" } }),
    prisma.plantConfig
      .findUnique({ where: { id: "default" } })
      .catch(() => null),
  ]);

  const severityConfig = plantConfig
    ? toSeverityConfig(plantConfig)
    : DEFAULT_SEVERITY_CONFIG;

  if (!workCenter) {
    return (
      <div className="mx-auto max-w-md px-4 py-8">
        <div className="rounded-2xl border border-slate-200 bg-white p-6 text-center text-slate-900 shadow-xs space-y-4">
          <div className="mx-auto flex h-11 w-11 items-center justify-center rounded-full bg-amber-50 border border-amber-200 text-amber-700">
            <AlertTriangle className="h-5 w-5" />
          </div>
          <div>
            <h1 className="font-display-serif text-lg font-semibold text-slate-900">
              Work Center Not Found
            </h1>
            <p className="mt-1 text-xs text-slate-600">
              No active station matches{" "}
              <code className="rounded bg-slate-100 px-1.5 py-0.5 font-mono-num text-xs font-medium text-slate-900">
                {workCenterSlug}
              </code>
              . Select a station below.
            </p>
          </div>
          <div className="grid gap-2 text-left">
            {allWorkCenters.map((wc) => (
              <Link
                key={wc.id}
                href={`/inspect/${wc.slug}`}
                className="rounded-xl border border-slate-200 bg-white p-3 hover:border-[var(--brand,#D97706)] transition-colors"
              >
                <p className="font-mono-num text-xs font-semibold text-slate-900">
                  {wc.code} · /inspect/{wc.slug}
                </p>
                <p className="text-xs text-slate-500">{wc.name}</p>
              </Link>
            ))}
          </div>
          <Link
            href="/qr"
            className="inline-flex items-center gap-1.5 text-xs font-semibold text-[var(--brand-text,#92400E)] hover:underline"
          >
            <QrCode className="h-3.5 w-3.5" />
            Open QR Station Directory
          </Link>
        </div>
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-md px-4 py-5 sm:py-8">
      <ShopFloorInspectionForm
        workCenter={workCenter}
        allWorkCenters={allWorkCenters}
        parts={parts}
        severityConfig={severityConfig}
      />
    </div>
  );
}
