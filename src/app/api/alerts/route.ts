import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";

export async function GET() {
  try {
    const [alerts, webhooks] = await Promise.all([
      prisma.smsAlertLog.findMany({
        include: {
          defectLog: {
            include: {
              workCenter: true,
              part: true,
            },
          },
        },
        orderBy: { createdAt: "desc" },
        take: 100,
      }),
      prisma.webhookEventLog.findMany({
        include: {
          defectLog: {
            include: {
              workCenter: true,
              part: true,
            },
          },
        },
        orderBy: { createdAt: "desc" },
        take: 100,
      }),
    ]);

    return NextResponse.json({ alerts, webhooks });
  } catch (error) {
    console.error("GET /api/alerts error:", error);
    return NextResponse.json(
      { error: "Failed to load SMS alert and webhook logs" },
      { status: 500 }
    );
  }
}
