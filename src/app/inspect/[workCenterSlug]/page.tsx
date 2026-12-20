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
      <div className="rounded-2xl border-2 border-slate-300 bg-white p-6 text-center text-slate-950 shadow-xs space-y-4">
        <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-xl bg-amber-100 text-amber-800">
          <AlertTriangle className="h-6 w-6" />
        </div>
        <div>
          <h1 className="text-lg font-extrabold text-slate-950">
            Work Center Not Found
          </h1>
          <p className="mt-1 text-sm text-slate-700">
            No active station matches slug{" "}
            <code className="rounded bg-slate-100 px-1.5 py-0.5 font-mono-num text-xs font-bold text-slate-950">
              {workCenterSlug}
            </code>
            . Select a valid shop floor station below:
          </p>
        </div>
        <div className="grid gap-2 text-left sm:grid-cols-2">
          {allWorkCenters.map((wc) => (
            <Link
              key={wc.id}
              href={`/inspect/${wc.slug}`}
              className="rounded-xl border-2 border-slate-300 bg-white p-3 hover:border-slate-950 hover:bg-slate-50 transition-colors"
            >
              <p className="font-mono-num text-xs font-bold text-slate-950">
                {wc.code} • /inspect/{wc.slug}
              </p>
              <p className="text-xs font-medium text-slate-700">{wc.name}</p>
            </Link>
          ))}
        </div>
        <Link
          href="/qr"
          className="inline-flex items-center gap-2 text-xs font-bold text-sky-700 hover:underline"
        >
          <QrCode className="h-4 w-4" />
          Open Printable QR Station Directory
        </Link>
      </div>
    );
  }

  return (
    <ShopFloorInspectionForm
      workCenter={workCenter}
      allWorkCenters={allWorkCenters}
      parts={parts}
      severityConfig={severityConfig}
    />
  );
}
