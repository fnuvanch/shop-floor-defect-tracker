import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { calculateSeverity } from "@/lib/severity-engine";
import { dispatchCriticalSmsAlert } from "@/lib/twilio-alert";

const createDefectSchema = z.object({
  workCenterId: z.string().min(1),
  partId: z.string().min(1),
  lotNumber: z.string().trim().min(2).max(60),
  operatorName: z.string().trim().min(2).max(80),
  shift: z.enum(["SHIFT_1", "SHIFT_2", "SHIFT_3"]),
  defectType: z.enum([
    "STRUCTURAL_CRACK",
    "FUNCTIONAL_FAIL",
    "DIMENSIONAL",
    "CONTAMINATION",
    "ASSEMBLY_MISSING",
    "SURFACE_FINISH",
    "COSMETIC",
    "PACKAGING",
  ]),
  quantityAffected: z.coerce.number().int().min(1).max(10000),
  measurementDeviation: z.string().trim().max(120).optional().nullable(),
  safetyImpact: z.boolean().default(false),
  lineStopRequired: z.boolean().default(false),
  notes: z.string().trim().min(3).max(1500),
  photoUrl: z
    .string()
    .trim()
    .refine(
      (val) => !val || val.startsWith("/uploads/"),
      "Photo URL must be a valid local upload path"
    )
    .optional()
    .nullable(),
});

export async function GET(request: NextRequest) {
  try {
    const sp = request.nextUrl.searchParams;
    const workCenterId = sp.get("workCenterId") || undefined;
    const shift = sp.get("shift") || undefined;
    const severity = sp.get("severity") || undefined;
    const dispositionStatus = sp.get("dispositionStatus") || undefined;
    const defectType = sp.get("defectType") || undefined;
    const search = sp.get("search")?.trim() || undefined;
    const daysParam = sp.get("days");
    const limitParam = sp.get("limit");

    const where: Record<string, unknown> = {};

    if (workCenterId && workCenterId !== "ALL") where.workCenterId = workCenterId;
    if (shift && shift !== "ALL") where.shift = shift;
    if (severity && severity !== "ALL") where.severity = severity;
    if (dispositionStatus && dispositionStatus !== "ALL") {
      where.dispositionStatus = dispositionStatus;
    }
    if (defectType && defectType !== "ALL") where.defectType = defectType;

    if (daysParam) {
      const days = Math.min(365, Math.max(1, Number(daysParam) || 30));
      const since = new Date();
      since.setDate(since.getDate() - days);
      where.createdAt = { gte: since };
    }

    if (search) {
      where.OR = [
        { ticketNumber: { contains: search } },
        { lotNumber: { contains: search } },
        { operatorName: { contains: search } },
        { notes: { contains: search } },
        { part: { partNumber: { contains: search } } },
        { part: { name: { contains: search } } },
        { workCenter: { name: { contains: search } } },
      ];
    }

    const limit = limitParam ? Math.min(500, Math.max(1, Number(limitParam) || 100)) : 200;

    const defects = await prisma.defectLog.findMany({
      where,
      include: {
        workCenter: true,
        part: true,
        smsAlerts: {
          orderBy: { createdAt: "desc" },
        },
      },
      orderBy: { createdAt: "desc" },
      take: limit,
    });

    return NextResponse.json({ defects });
  } catch (error) {
    console.error("GET /api/defects error:", error);
    return NextResponse.json(
      { error: "Failed to query defect logs" },
      { status: 500 }
    );
  }
}

export async function POST(request: NextRequest) {
  try {
    const body = await request.json();
    const parsed = createDefectSchema.safeParse(body);

    if (!parsed.success) {
      return NextResponse.json(
        {
          error: "Validation failed",
          details: parsed.error.flatten().fieldErrors,
        },
        { status: 400 }
      );
    }

    const data = parsed.data;

    const [workCenter, part] = await Promise.all([
      prisma.workCenter.findUnique({ where: { id: data.workCenterId } }),
      prisma.part.findUnique({ where: { id: data.partId } }),
    ]);

    if (!workCenter) {
      return NextResponse.json({ error: "Invalid work center" }, { status: 404 });
    }
    if (!part) {
      return NextResponse.json({ error: "Invalid part number" }, { status: 404 });
    }

    // Run backend severity-scoring engine
    const severityResult = calculateSeverity({
      defectType: data.defectType,
      quantityAffected: data.quantityAffected,
      safetyImpact: data.safetyImpact,
      lineStopRequired: data.lineStopRequired,
      partCriticalToSafety: part.criticalToSafety,
      unitMaterialCost: part.unitMaterialCost,
    });

    // Generate sequential-looking unique NCR ticket number
    const count = await prisma.defectLog.count();
    const year = new Date().getFullYear();
    const suffix = String(count + 1001).padStart(4, "0");
    const rand = Math.floor(Math.random() * 90 + 10);
    const ticketNumber = `NCR-${year}-${suffix}${rand}`;

    const defect = await prisma.defectLog.create({
      data: {
        ticketNumber,
        lotNumber: data.lotNumber,
        workCenterId: workCenter.id,
        partId: part.id,
        operatorName: data.operatorName,
        shift: data.shift,
        defectType: data.defectType,
        quantityAffected: data.quantityAffected,
        measurementDeviation: data.measurementDeviation || null,
        safetyImpact: data.safetyImpact,
        lineStopRequired: data.lineStopRequired,
        notes: data.notes,
        photoUrl: data.photoUrl || null,
        severityScore: severityResult.score,
        severity: severityResult.severity,
        severityRationale: JSON.stringify(severityResult.factors),
        dispositionStatus: "PENDING",
      },
      include: {
        workCenter: true,
        part: true,
      },
    });

    // Trigger simulated (or live) Twilio SMS alert to shift lead for CRITICAL issues
    let smsAlert = null;
    if (severityResult.requiresSmsEscalation) {
      smsAlert = await dispatchCriticalSmsAlert({
        defectLogId: defect.id,
        ticketNumber: defect.ticketNumber,
        workCenterCode: workCenter.code,
        workCenterName: workCenter.name,
        shift: defect.shift,
        partNumber: part.partNumber,
        partName: part.name,
        defectType: defect.defectType,
        quantityAffected: defect.quantityAffected,
        severityScore: severityResult.score,
        recipientName: workCenter.shiftLeadName,
        recipientPhone: workCenter.shiftLeadPhone,
      });
    }

    return NextResponse.json(
      {
        defect,
        severityResult,
        smsAlert,
      },
      { status: 201 }
    );
  } catch (error) {
    console.error("POST /api/defects error:", error);
    return NextResponse.json(
      { error: "Failed to log shop floor defect" },
      { status: 500 }
    );
  }
}
