import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/prisma";

const ackSchema = z.object({
  acknowledgedBy: z.string().trim().min(2).max(80).default("Shift Lead"),
});

export async function PATCH(
  request: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await context.params;
    const body = await request.json().catch(() => ({}));
    const parsed = ackSchema.safeParse(body);
    const acknowledgedBy = parsed.success ? parsed.data.acknowledgedBy : "Shift Lead";

    const alert = await prisma.smsAlertLog.update({
      where: { id },
      data: {
        acknowledgedBy,
        acknowledgedAt: new Date(),
      },
      include: {
        defectLog: {
          include: {
            workCenter: true,
            part: true,
          },
        },
      },
    });

    return NextResponse.json({ alert });
  } catch (error) {
    console.error("PATCH /api/alerts/[id]/acknowledge error:", error);
    return NextResponse.json(
      { error: "Failed to acknowledge SMS alert" },
      { status: 500 }
    );
  }
}
