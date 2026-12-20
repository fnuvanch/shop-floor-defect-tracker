import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { getOrCreatePlantConfig } from "@/lib/plant-config";
import { buildSapQmNotificationPayload } from "@/lib/enterprise-sync";

function escapeCsvCell(value: string | number | boolean | null | undefined): string {
  if (value === null || value === undefined) return "";
  const str = String(value);
  if (str.includes(",") || str.includes('"') || str.includes("\n") || str.includes("\r")) {
    return `"${str.replace(/"/g, '""')}"`;
  }
  return str;
}

export async function GET(request: NextRequest) {
  try {
    const sp = request.nextUrl.searchParams;
    const format = (sp.get("format") || "csv").toLowerCase();
    const days = Math.min(365, Math.max(1, Number(sp.get("days")) || 30));
    const workCenterId = sp.get("workCenterId") || undefined;
    const shift = sp.get("shift") || undefined;
    const severity = sp.get("severity") || undefined;
    const dispositionStatus = sp.get("dispositionStatus") || undefined;

    if (format !== "csv" && format !== "sap-json") {
      return NextResponse.json(
        { error: "Unsupported export format. Use 'csv' or 'sap-json'." },
        { status: 400 }
      );
    }

    const since = new Date();
    since.setHours(0, 0, 0, 0);
    since.setDate(since.getDate() - (days - 1));

    const where: Record<string, unknown> = {
      createdAt: { gte: since },
    };
    if (workCenterId && workCenterId !== "ALL") where.workCenterId = workCenterId;
    if (shift && shift !== "ALL") where.shift = shift;
    if (severity && severity !== "ALL") where.severity = severity;
    if (dispositionStatus && dispositionStatus !== "ALL") {
      where.dispositionStatus = dispositionStatus;
    }

    const [plantConfig, defects] = await Promise.all([
      getOrCreatePlantConfig(),
      prisma.defectLog.findMany({
        where,
        include: {
          workCenter: true,
          part: true,
        },
        orderBy: { createdAt: "desc" },
      }),
    ]);

    const dateStamp = new Date().toISOString().slice(0, 10);

    if (format === "sap-json") {
      const sapBundle = {
        "@odata.context": "$metadata#A_QualityNotification",
        plantName: plantConfig.plantName,
        endpoint: plantConfig.erpWebhookUrl,
        exportedAt: new Date().toISOString(),
        periodDays: days,
        totalRecords: defects.length,
        value: defects.map((d) =>
          buildSapQmNotificationPayload({
            ticketNumber: d.ticketNumber,
            lotNumber: d.lotNumber,
            workCenterCode: d.workCenter.code,
            workCenterName: d.workCenter.name,
            partNumber: d.part.partNumber,
            partName: d.part.name,
            customer: d.part.customer,
            shift: d.shift,
            operatorName: d.operatorName,
            defectType: d.defectType,
            quantityAffected: d.quantityAffected,
            measurementDeviation: d.measurementDeviation,
            severity: d.severity,
            severityScore: d.severityScore,
            safetyImpact: d.safetyImpact,
            lineStopRequired: d.lineStopRequired,
            dispositionStatus: d.dispositionStatus,
            dispositionBy: d.dispositionBy,
            dispositionNotes: d.dispositionNotes,
            reworkMinutes: d.reworkMinutes,
            scrapMaterialCost: d.scrapMaterialCost,
            reworkLaborCost: d.reworkLaborCost,
            totalCostImpact: d.totalCostImpact,
            notes: d.notes,
            createdAt: d.createdAt,
          })
        ),
      };

      return new NextResponse(JSON.stringify(sapBundle, null, 2), {
        status: 200,
        headers: {
          "Content-Type": "application/json; charset=utf-8",
          "Content-Disposition": `attachment; filename="qa-102-sap-qm-${dateStamp}.json"`,
        },
      });
    }

    const headers = [
      "TicketNumber",
      "CreatedAt",
      "Shift",
      "WorkCenterCode",
      "WorkCenterName",
      "PartNumber",
      "PartName",
      "Customer",
      "LotNumber",
      "Operator",
      "DefectType",
      "QuantityAffected",
      "MeasurementDeviation",
      "SafetyImpact",
      "LineStopRequired",
      "Severity",
      "SeverityScore",
      "DispositionStatus",
      "DispositionBy",
      "DispositionAt",
      "ReworkMinutes",
      "ScrapMaterialCostUSD",
      "ReworkLaborCostUSD",
      "TotalCostImpactUSD",
      "Notes",
    ];

    const rows = defects.map((d) =>
      [
        d.ticketNumber,
        d.createdAt.toISOString(),
        d.shift,
        d.workCenter.code,
        d.workCenter.name,
        d.part.partNumber,
        d.part.name,
        d.part.customer,
        d.lotNumber,
        d.operatorName,
        d.defectType,
        d.quantityAffected,
        d.measurementDeviation ?? "",
        d.safetyImpact,
        d.lineStopRequired,
        d.severity,
        d.severityScore,
        d.dispositionStatus,
        d.dispositionBy ?? "",
        d.dispositionAt ? d.dispositionAt.toISOString() : "",
        d.reworkMinutes,
        d.scrapMaterialCost.toFixed(2),
        d.reworkLaborCost.toFixed(2),
        d.totalCostImpact.toFixed(2),
        d.notes,
      ]
        .map(escapeCsvCell)
        .join(",")
    );

    const csvContent = [headers.join(","), ...rows].join("\n");

    return new NextResponse(csvContent, {
      status: 200,
      headers: {
        "Content-Type": "text/csv; charset=utf-8",
        "Content-Disposition": `attachment; filename="qa-102-defects-${dateStamp}.csv"`,
      },
    });
  } catch (error) {
    console.error("GET /api/export error:", error);
    return NextResponse.json(
      { error: "Failed to export quality records" },
      { status: 500 }
    );
  }
}
