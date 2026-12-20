import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";

export async function GET(request: NextRequest) {
  try {
    const slug = request.nextUrl.searchParams.get("slug");

    if (slug) {
      const workCenter = await prisma.workCenter.findUnique({
        where: { slug },
      });
      if (!workCenter) {
        return NextResponse.json(
          { error: `Work center '${slug}' not found` },
          { status: 404 }
        );
      }
      return NextResponse.json({ workCenter });
    }

    const workCenters = await prisma.workCenter.findMany({
      where: { active: true },
      orderBy: { code: "asc" },
      include: {
        _count: {
          select: { defects: true },
        },
      },
    });

    return NextResponse.json({ workCenters });
  } catch (error) {
    console.error("GET /api/workcenters error:", error);
    return NextResponse.json(
      { error: "Failed to load work centers" },
      { status: 500 }
    );
  }
}
