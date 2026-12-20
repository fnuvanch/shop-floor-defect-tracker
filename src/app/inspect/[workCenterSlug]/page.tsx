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
      <div className="rounded-[6px] border border-[#D8DCE3] bg-white p-6 text-center text-[#111318] space-y-4">
        <div className="mx-auto flex h-10 w-10 items-center justify-center rounded border border-[#D8DCE3] bg-[#F9FAFB] text-[#111318]">
          <AlertTriangle className="h-5 w-5" />
        </div>
        <div>
          <h1 className="text-base font-semibold text-[#111318]">
            Work Center Not Found
          </h1>
          <p className="mt-1 text-xs text-[#4B5563]">
            No active station matches slug{" "}
            <code className="rounded bg-[#F3F4F6] px-1.5 py-0.5 font-mono-num text-xs font-medium text-[#111318]">
              {workCenterSlug}
            </code>
            . Select a valid station below.
          </p>
        </div>
        <div className="grid gap-2 text-left sm:grid-cols-2">
          {allWorkCenters.map((wc) => (
            <Link
              key={wc.id}
              href={`/inspect/${wc.slug}`}
              className="rounded-[6px] border border-[#D8DCE3] bg-white p-3 hover:border-[#111318] transition-colors duration-150"
            >
              <p className="font-mono-num text-xs font-semibold text-[#111318]">
                {wc.code} · /inspect/{wc.slug}
              </p>
              <p className="text-xs text-[#4B5563]">{wc.name}</p>
            </Link>
          ))}
        </div>
        <Link
          href="/qr"
          className="inline-flex items-center gap-1.5 text-xs font-medium text-[#111318] underline underline-offset-2"
        >
          <QrCode className="h-3.5 w-3.5" />
          Open QR Station Directory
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
