import { prisma } from "@/lib/prisma";
import { QrStationsClient } from "@/components/QrStationsClient";

export const dynamic = "force-dynamic";

export default async function QrStationsPage() {
  const workCenters = await prisma.workCenter.findMany({
    where: { active: true },
    orderBy: { code: "asc" },
    include: {
      _count: { select: { defects: true } },
    },
  });

  return <QrStationsClient workCenters={workCenters} />;
}
