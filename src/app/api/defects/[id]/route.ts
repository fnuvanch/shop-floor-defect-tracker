import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";

export async function GET(
  _request: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await context.params;
    const defect = await prisma.defectLog.findUnique({
      where: { id },
      include: {
        workCenter: true,
        part: true,
        smsAlerts: {
          orderBy: { createdAt: "desc" },
        },
        auditEvents: {
          orderBy: { createdAt: "asc" },
        },
        webhookLogs: {
          orderBy: { createdAt: "desc" },
        },
      },
    });

    if (!defect) {
      return NextResponse.json({ error: "Defect record not found" }, { status: 404 });
    }

    return NextResponse.json({ defect });
  } catch (error) {
    console.error("GET /api/defects/[id] error:", error);
    return NextResponse.json(
      { error: "Failed to load defect record" },
      { status: 500 }
    );
  }
}
