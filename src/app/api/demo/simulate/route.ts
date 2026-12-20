import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { getCurrentShift } from "@/lib/constants";
import { calculateSeverity } from "@/lib/severity-engine";
import { dispatchCriticalSmsAlert } from "@/lib/twilio-alert";
import { getOrCreatePlantConfig, toSeverityConfig } from "@/lib/plant-config";
import {
  dispatchOutboundWebhooks,
  recordAuditEvent,
} from "@/lib/enterprise-sync";

const simulateSchema = z.object({
  scenario: z
    .enum(["CRITICAL_CNC_ESCAPE", "STAMPER_BATCH_DEFECT", "MINOR_COSMETIC"])
    .default("CRITICAL_CNC_ESCAPE"),
});

type ScenarioId = z.infer<typeof simulateSchema>["scenario"];

interface ScenarioBlueprint {
  workCenterSlug: string;
  preferredPartNumbers: string[];
  defectType:
    | "STRUCTURAL_CRACK"
    | "FUNCTIONAL_FAIL"
    | "DIMENSIONAL"
    | "CONTAMINATION"
    | "ASSEMBLY_MISSING"
    | "SURFACE_FINISH"
    | "COSMETIC"
    | "PACKAGING";
  quantityAffected: number;
  safetyImpact: boolean;
  lineStopRequired: boolean;
  photoUrl: string;
  measurementDeviation: string;
  operatorName: string;
  notes: string;
}

const SCENARIO_BLUEPRINTS: Record<ScenarioId, ScenarioBlueprint> = {
  CRITICAL_CNC_ESCAPE: {
    workCenterSlug: "workcenter-4",
    preferredPartNumbers: ["PN-4820-AL", "PN-7310-TI"],
    defectType: "STRUCTURAL_CRACK",
    quantityAffected: 4,
    safetyImpact: true,
    lineStopRequired: true,
    photoUrl: "/uploads/samples/bore-oot.svg",
    measurementDeviation: "+0.22mm bore wall crack",
    operatorName: "J. Morales (OP-1042)",
    notes:
      "Simulated critical CNC escape: Hairline structural crack and +0.22mm primary bore out-of-tolerance detected on 5-Axis Milling Cell 4 during CMM probe. Cell immediately halted for MRB containment.",
  },
  STAMPER_BATCH_DEFECT: {
    workCenterSlug: "workcenter-2",
    preferredPartNumbers: ["PN-2190-ST", "PN-1145-ST"],
    defectType: "DIMENSIONAL",
    quantityAffected: 14,
    safetyImpact: false,
    lineStopRequired: true,
    photoUrl: "/uploads/samples/weld-crack.svg",
    measurementDeviation: "+0.17mm flange bend",
    operatorName: "D. Kowalczyk (OP-1103)",
    notes:
      "Simulated stamper batch defect: Progressive die drift caused +0.17mm flange geometry out-of-spec across 14 sequential stamped parts on 400T Press. Lot quarantined pending rework verification.",
  },
  MINOR_COSMETIC: {
    workCenterSlug: "workcenter-6",
    preferredPartNumbers: ["PN-8840-AL", "PN-3318-AL"],
    defectType: "COSMETIC",
    quantityAffected: 2,
    safetyImpact: false,
    lineStopRequired: false,
    photoUrl: "/uploads/samples/surface-chatter.svg",
    measurementDeviation: "6mm housing scuff",
    operatorName: "L. Nguyen (OP-1188)",
    notes:
      "Simulated minor cosmetic blemish: Light 6mm anodize scuff observed on non-functional external wall at vision packaging gate. All critical tolerances pass.",
  },
};

export async function POST(request: NextRequest) {
  try {
    const rawBody = await request.json().catch(() => ({}));
    const parsed = simulateSchema.safeParse(rawBody);

    if (!parsed.success) {
      return NextResponse.json(
        {
          error: "Invalid simulation scenario",
          details: parsed.error.flatten().fieldErrors,
        },
        { status: 400 }
      );
    }

    const scenario = parsed.data.scenario;
    const blueprint = SCENARIO_BLUEPRINTS[scenario];

    const [plantConfig, workCenters, parts] = await Promise.all([
      getOrCreatePlantConfig(),
      prisma.workCenter.findMany({ orderBy: { code: "asc" } }),
      prisma.part.findMany({ orderBy: { partNumber: "asc" } }),
    ]);

    const workCenter =
      workCenters.find((w) => w.slug === blueprint.workCenterSlug) ??
      workCenters[0];

    const part =
      blueprint.preferredPartNumbers
        .map((pn) => parts.find((p) => p.partNumber === pn))
        .find(Boolean) ?? parts[0];

    if (!workCenter || !part) {
      return NextResponse.json(
        { error: "Database is missing seed work centers or parts. Run demo reset first." },
        { status: 400 }
      );
    }

    const severityResult = calculateSeverity(
      {
        defectType: blueprint.defectType,
        quantityAffected: blueprint.quantityAffected,
        safetyImpact: blueprint.safetyImpact,
        lineStopRequired: blueprint.lineStopRequired,
        partCriticalToSafety: part.criticalToSafety,
        unitMaterialCost: part.unitMaterialCost,
      },
      toSeverityConfig(plantConfig)
    );

    const now = new Date();
    const shift = getCurrentShift();
    const dateStamp = now.toISOString().slice(2, 10).replace(/-/g, "");
    const lotSuffix = shift === "SHIFT_1" ? "A" : shift === "SHIFT_2" ? "B" : "C";

    const count = await prisma.defectLog.count();
    const year = now.getFullYear();
    const suffix = String(count + 1001).padStart(4, "0");
    const rand = Math.floor(Math.random() * 90 + 10);
    const ticketNumber = `NCR-${year}-${suffix}${rand}`;

    const createdDefect = await prisma.defectLog.create({
      data: {
        ticketNumber,
        lotNumber: `LOT-${dateStamp}-${lotSuffix}`,
        workCenterId: workCenter.id,
        partId: part.id,
        operatorName: blueprint.operatorName,
        shift,
        defectType: blueprint.defectType,
        quantityAffected: blueprint.quantityAffected,
        measurementDeviation: blueprint.measurementDeviation,
        safetyImpact: blueprint.safetyImpact,
        lineStopRequired: blueprint.lineStopRequired,
        notes: blueprint.notes,
        photoUrl: blueprint.photoUrl,
        severityScore: severityResult.score,
        severity: severityResult.severity,
        severityRationale: JSON.stringify(severityResult.factors),
        dispositionStatus: "PENDING",
      },
    });

    const baseTime = createdDefect.createdAt.getTime();
    await recordAuditEvent({
      defectLogId: createdDefect.id,
      eventType: "LOGGED",
      actor: blueprint.operatorName,
      summary: `Simulated ${scenario} (${ticketNumber}) at ${workCenter.code} (${part.partNumber} × ${blueprint.quantityAffected} pcs)`,
      metadata: {
        scenario,
        workCenterCode: workCenter.code,
        partNumber: part.partNumber,
      },
      createdAt: new Date(baseTime),
    });

    await recordAuditEvent({
      defectLogId: createdDefect.id,
      eventType: "SCORED",
      actor: "Severity Engine",
      summary: `Scored ${severityResult.score}/100 (${severityResult.severity}) across ${severityResult.factors.length} risk factors`,
      metadata: {
        score: severityResult.score,
        severity: severityResult.severity,
        factors: severityResult.factors,
      },
      createdAt: new Date(baseTime + 500),
    });

    let smsAlert = null;
    if (severityResult.requiresSmsEscalation) {
      smsAlert = await dispatchCriticalSmsAlert({
        defectLogId: createdDefect.id,
        ticketNumber: createdDefect.ticketNumber,
        workCenterCode: workCenter.code,
        workCenterName: workCenter.name,
        shift: createdDefect.shift,
        partNumber: part.partNumber,
        partName: part.name,
        defectType: createdDefect.defectType,
        quantityAffected: createdDefect.quantityAffected,
        severityScore: severityResult.score,
        recipientName: workCenter.shiftLeadName,
        recipientPhone: workCenter.shiftLeadPhone,
      });

      await recordAuditEvent({
        defectLogId: createdDefect.id,
        eventType: "SMS_DISPATCHED",
        actor: "Twilio Escalation Engine",
        summary: `Dispatched Critical SMS to ${workCenter.shiftLeadName} (${workCenter.shiftLeadPhone})`,
        metadata: {
          messageSid: smsAlert.messageSid,
          provider: smsAlert.provider,
          status: smsAlert.status,
        },
        createdAt: new Date(baseTime + 1000),
      });
    }

    const webhooks = await dispatchOutboundWebhooks({
      defectLogId: createdDefect.id,
      ticketNumber: createdDefect.ticketNumber,
      lotNumber: createdDefect.lotNumber,
      workCenterCode: workCenter.code,
      workCenterName: workCenter.name,
      partNumber: part.partNumber,
      partName: part.name,
      customer: part.customer,
      shift: createdDefect.shift,
      operatorName: createdDefect.operatorName,
      defectType: createdDefect.defectType,
      quantityAffected: createdDefect.quantityAffected,
      measurementDeviation: createdDefect.measurementDeviation,
      severity: createdDefect.severity,
      severityScore: createdDefect.severityScore,
      safetyImpact: createdDefect.safetyImpact,
      lineStopRequired: createdDefect.lineStopRequired,
      dispositionStatus: createdDefect.dispositionStatus,
      notes: createdDefect.notes,
      eventName: severityResult.requiresSmsEscalation
        ? "CRITICAL_ESCALATION"
        : "QUALITY_NOTIFICATION_CREATED",
      erpWebhookUrl: plantConfig.erpWebhookUrl,
      createdAt: new Date(baseTime + 1500),
    });

    const defect = await prisma.defectLog.findUniqueOrThrow({
      where: { id: createdDefect.id },
      include: {
        workCenter: true,
        part: true,
        smsAlerts: { orderBy: { createdAt: "desc" } },
        auditEvents: { orderBy: { createdAt: "asc" } },
        webhookLogs: { orderBy: { createdAt: "desc" } },
      },
    });

    return NextResponse.json(
      {
        defect,
        severityResult,
        smsAlert,
        webhooks,
        scenario,
      },
      { status: 201 }
    );
  } catch (error) {
    console.error("POST /api/demo/simulate error:", error);
    return NextResponse.json(
      { error: "Failed to run defect simulation" },
      { status: 500 }
    );
  }
}
