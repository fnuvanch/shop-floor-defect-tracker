import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { recordAuditEvent } from "@/lib/enterprise-sync";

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
    const acknowledgedAt = new Date();

    const updatedAlert = await prisma.smsAlertLog.update({
      where: { id },
      data: {
        acknowledgedBy,
        acknowledgedAt,
      },
    });

    await recordAuditEvent({
      defectLogId: updatedAlert.defectLogId,
      eventType: "SMS_ACKNOWLEDGED",
      actor: acknowledgedBy,
      summary: `Shift lead acknowledged escalation SMS (${updatedAlert.messageSid.slice(0, 12)}…)`,
      metadata: {
        smsAlertId: updatedAlert.id,
        messageSid: updatedAlert.messageSid,
        recipientName: updatedAlert.recipientName,
      },
      createdAt: acknowledgedAt,
    });

    const alert = await prisma.smsAlertLog.findUniqueOrThrow({
      where: { id },
      include: {
        defectLog: {
          include: {
            workCenter: true,
            part: true,
            auditEvents: {
              orderBy: { createdAt: "asc" },
            },
            webhookLogs: {
              orderBy: { createdAt: "desc" },
            },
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
