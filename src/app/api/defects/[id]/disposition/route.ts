import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { calculateDispositionCost } from "@/lib/cost-engine";
import { getOrCreatePlantConfig } from "@/lib/plant-config";
import {
  dispatchOutboundWebhooks,
  recordAuditEvent,
} from "@/lib/enterprise-sync";

const dispositionSchema = z.object({
  dispositionStatus: z.enum(["SCRAP", "REWORK", "USE_AS_IS"]),
  dispositionBy: z.string().trim().min(2).max(80),
  dispositionNotes: z.string().trim().max(1000).optional().default(""),
  reworkMinutes: z.coerce.number().int().min(0).max(10000).optional(),
});

export async function PATCH(
  request: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await context.params;
    const body = await request.json();
    const parsed = dispositionSchema.safeParse(body);

    if (!parsed.success) {
      return NextResponse.json(
        {
          error: "Invalid disposition payload",
          details: parsed.error.flatten().fieldErrors,
        },
        { status: 400 }
      );
    }

    const [existing, plantConfig] = await Promise.all([
      prisma.defectLog.findUnique({
        where: { id },
        include: {
          part: true,
          workCenter: true,
        },
      }),
      getOrCreatePlantConfig(),
    ]);

    if (!existing) {
      return NextResponse.json({ error: "Defect record not found" }, { status: 404 });
    }

    const { dispositionStatus, dispositionBy, dispositionNotes } = parsed.data;

    // Default rework minutes sensibly if caller didn't override
    const resolvedMinutes =
      parsed.data.reworkMinutes !== undefined
        ? parsed.data.reworkMinutes
        : dispositionStatus === "REWORK"
          ? existing.part.standardReworkMinutes * existing.quantityAffected
          : dispositionStatus === "SCRAP"
            ? 15
            : 0;

    const costImpact = calculateDispositionCost({
      dispositionStatus,
      quantityAffected: existing.quantityAffected,
      unitMaterialCost: existing.part.unitMaterialCost,
      hourlyLaborRate: existing.workCenter.hourlyLaborRate,
      reworkMinutes: resolvedMinutes,
    });

    const dispositionAt = new Date();

    await prisma.defectLog.update({
      where: { id },
      data: {
        dispositionStatus,
        dispositionBy,
        dispositionAt,
        dispositionNotes: dispositionNotes || null,
        reworkMinutes: resolvedMinutes,
        scrapMaterialCost: costImpact.scrapMaterialCost,
        reworkLaborCost: costImpact.reworkLaborCost,
        totalCostImpact: costImpact.totalCostImpact,
      },
    });

    await recordAuditEvent({
      defectLogId: existing.id,
      eventType: "DISPOSITIONED",
      actor: dispositionBy,
      summary: `MRB disposition set to ${dispositionStatus} — Total CoQ $${costImpact.totalCostImpact.toFixed(2)}`,
      metadata: {
        dispositionStatus,
        reworkMinutes: resolvedMinutes,
        scrapMaterialCost: costImpact.scrapMaterialCost,
        reworkLaborCost: costImpact.reworkLaborCost,
        totalCostImpact: costImpact.totalCostImpact,
        formulaSummary: costImpact.formulaSummary,
      },
      createdAt: dispositionAt,
    });

    const webhooks = await dispatchOutboundWebhooks({
      defectLogId: existing.id,
      ticketNumber: existing.ticketNumber,
      lotNumber: existing.lotNumber,
      workCenterCode: existing.workCenter.code,
      workCenterName: existing.workCenter.name,
      partNumber: existing.part.partNumber,
      partName: existing.part.name,
      customer: existing.part.customer,
      shift: existing.shift,
      operatorName: existing.operatorName,
      defectType: existing.defectType,
      quantityAffected: existing.quantityAffected,
      measurementDeviation: existing.measurementDeviation,
      severity: existing.severity,
      severityScore: existing.severityScore,
      safetyImpact: existing.safetyImpact,
      lineStopRequired: existing.lineStopRequired,
      dispositionStatus,
      dispositionBy,
      dispositionNotes: dispositionNotes || null,
      reworkMinutes: resolvedMinutes,
      scrapMaterialCost: costImpact.scrapMaterialCost,
      reworkLaborCost: costImpact.reworkLaborCost,
      totalCostImpact: costImpact.totalCostImpact,
      notes: existing.notes,
      eventName: "MRB_DISPOSITION_POSTED",
      erpWebhookUrl: plantConfig.erpWebhookUrl,
      createdAt: new Date(dispositionAt.getTime() + 500),
    });

    const updated = await prisma.defectLog.findUniqueOrThrow({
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

    return NextResponse.json({
      defect: updated,
      costImpact,
      webhooks,
    });
  } catch (error) {
    console.error("PATCH /api/defects/[id]/disposition error:", error);
    return NextResponse.json(
      { error: "Failed to save disposition" },
      { status: 500 }
    );
  }
}
