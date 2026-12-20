import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { DEFECT_TYPES, SHIFTS, getDefectTypeLabel, getShiftLabel } from "@/lib/constants";

// Baseline monthly plant financials scaled proportionally to the selected date window
const BASELINE_30D_REVENUE = 1_850_000;
const BASELINE_STANDARD_COGS_RATIO = 0.64; // 36% standard gross margin before Cost of Quality

function round2(val: number): number {
  return Math.round((val + Number.EPSILON) * 100) / 100;
}

export async function GET(request: NextRequest) {
  try {
    const sp = request.nextUrl.searchParams;
    const days = Math.min(90, Math.max(7, Number(sp.get("days")) || 30));
    const workCenterId = sp.get("workCenterId") || undefined;
    const shift = sp.get("shift") || undefined;
    const severity = sp.get("severity") || undefined;

    const now = new Date();
    const since = new Date(now);
    since.setHours(0, 0, 0, 0);
    since.setDate(since.getDate() - (days - 1));

    const where: Record<string, unknown> = {
      createdAt: { gte: since },
    };
    if (workCenterId && workCenterId !== "ALL") where.workCenterId = workCenterId;
    if (shift && shift !== "ALL") where.shift = shift;
    if (severity && severity !== "ALL") where.severity = severity;

    const [defects, workCenters, recentAlerts] = await Promise.all([
      prisma.defectLog.findMany({
        where,
        include: {
          workCenter: true,
          part: true,
        },
        orderBy: { createdAt: "asc" },
      }),
      prisma.workCenter.findMany({
        where: { active: true },
        orderBy: { code: "asc" },
      }),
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
        take: 12,
      }),
    ]);

    let totalScrapCost = 0;
    let totalReworkLaborCost = 0;
    let totalCoq = 0;
    let pendingMaterialExposure = 0;
    let totalUnitsAffected = 0;
    let criticalCount = 0;
    let majorCount = 0;
    let minorCount = 0;
    let pendingCount = 0;
    let scrapCount = 0;
    let reworkCount = 0;
    let useAsIsCount = 0;
    let lineStopCount = 0;

    // Daily trend map
    const dailyMap = new Map<
      string,
      {
        date: string;
        scrapCost: number;
        reworkCost: number;
        totalCost: number;
        defectCount: number;
        criticalCount: number;
      }
    >();

    for (let i = 0; i < days; i++) {
      const d = new Date(since);
      d.setDate(since.getDate() + i);
      const iso = d.toISOString().slice(0, 10);
      dailyMap.set(iso, {
        date: iso,
        scrapCost: 0,
        reworkCost: 0,
        totalCost: 0,
        defectCount: 0,
        criticalCount: 0,
      });
    }

    // By Defect Type
    const byDefectTypeMap = new Map<
      string,
      {
        defectType: string;
        label: string;
        count: number;
        units: number;
        scrapCost: number;
        reworkCost: number;
        totalCost: number;
      }
    >();
    for (const dt of DEFECT_TYPES) {
      byDefectTypeMap.set(dt.id, {
        defectType: dt.id,
        label: dt.shortLabel,
        count: 0,
        units: 0,
        scrapCost: 0,
        reworkCost: 0,
        totalCost: 0,
      });
    }

    // By Shift
    const byShiftMap = new Map<
      string,
      {
        shift: string;
        label: string;
        count: number;
        criticalCount: number;
        scrapCost: number;
        reworkCost: number;
        totalCost: number;
      }
    >();
    for (const s of SHIFTS) {
      byShiftMap.set(s.id, {
        shift: s.id,
        label: s.shortLabel,
        count: 0,
        criticalCount: 0,
        scrapCost: 0,
        reworkCost: 0,
        totalCost: 0,
      });
    }

    // By Work Center
    const byWorkCenterMap = new Map<
      string,
      {
        workCenterId: string;
        code: string;
        name: string;
        slug: string;
        department: string;
        count: number;
        criticalCount: number;
        scrapCost: number;
        reworkCost: number;
        totalCost: number;
      }
    >();
    for (const wc of workCenters) {
      byWorkCenterMap.set(wc.id, {
        workCenterId: wc.id,
        code: wc.code,
        name: wc.name,
        slug: wc.slug,
        department: wc.department,
        count: 0,
        criticalCount: 0,
        scrapCost: 0,
        reworkCost: 0,
        totalCost: 0,
      });
    }

    // Top Costly Parts
    const byPartMap = new Map<
      string,
      {
        partNumber: string;
        name: string;
        customer: string;
        count: number;
        units: number;
        totalCost: number;
      }
    >();

    for (const d of defects) {
      totalUnitsAffected += d.quantityAffected;
      if (d.lineStopRequired) lineStopCount++;

      if (d.severity === "CRITICAL") criticalCount++;
      else if (d.severity === "MAJOR") majorCount++;
      else minorCount++;

      if (d.dispositionStatus === "PENDING") {
        pendingCount++;
        pendingMaterialExposure += d.quantityAffected * d.part.unitMaterialCost;
      } else if (d.dispositionStatus === "SCRAP") {
        scrapCount++;
      } else if (d.dispositionStatus === "REWORK") {
        reworkCount++;
      } else if (d.dispositionStatus === "USE_AS_IS") {
        useAsIsCount++;
      }

      totalScrapCost += d.scrapMaterialCost;
      totalReworkLaborCost += d.reworkLaborCost;
      totalCoq += d.totalCostImpact;

      // Daily bucket
      const iso = d.createdAt.toISOString().slice(0, 10);
      const dayBucket = dailyMap.get(iso);
      if (dayBucket) {
        dayBucket.scrapCost = round2(dayBucket.scrapCost + d.scrapMaterialCost);
        dayBucket.reworkCost = round2(dayBucket.reworkCost + d.reworkLaborCost);
        dayBucket.totalCost = round2(dayBucket.totalCost + d.totalCostImpact);
        dayBucket.defectCount += 1;
        if (d.severity === "CRITICAL") dayBucket.criticalCount += 1;
      }

      // Defect type bucket
      const dtBucket = byDefectTypeMap.get(d.defectType) ?? {
        defectType: d.defectType,
        label: getDefectTypeLabel(d.defectType),
        count: 0,
        units: 0,
        scrapCost: 0,
        reworkCost: 0,
        totalCost: 0,
      };
      dtBucket.count += 1;
      dtBucket.units += d.quantityAffected;
      dtBucket.scrapCost = round2(dtBucket.scrapCost + d.scrapMaterialCost);
      dtBucket.reworkCost = round2(dtBucket.reworkCost + d.reworkLaborCost);
      dtBucket.totalCost = round2(dtBucket.totalCost + d.totalCostImpact);
      byDefectTypeMap.set(d.defectType, dtBucket);

      // Shift bucket
      const shiftBucket = byShiftMap.get(d.shift) ?? {
        shift: d.shift,
        label: getShiftLabel(d.shift),
        count: 0,
        criticalCount: 0,
        scrapCost: 0,
        reworkCost: 0,
        totalCost: 0,
      };
      shiftBucket.count += 1;
      if (d.severity === "CRITICAL") shiftBucket.criticalCount += 1;
      shiftBucket.scrapCost = round2(shiftBucket.scrapCost + d.scrapMaterialCost);
      shiftBucket.reworkCost = round2(shiftBucket.reworkCost + d.reworkLaborCost);
      shiftBucket.totalCost = round2(shiftBucket.totalCost + d.totalCostImpact);
      byShiftMap.set(d.shift, shiftBucket);

      // Work center bucket
      const wcBucket = byWorkCenterMap.get(d.workCenterId);
      if (wcBucket) {
        wcBucket.count += 1;
        if (d.severity === "CRITICAL") wcBucket.criticalCount += 1;
        wcBucket.scrapCost = round2(wcBucket.scrapCost + d.scrapMaterialCost);
        wcBucket.reworkCost = round2(wcBucket.reworkCost + d.reworkLaborCost);
        wcBucket.totalCost = round2(wcBucket.totalCost + d.totalCostImpact);
      }

      // Part bucket
      const partBucket = byPartMap.get(d.partId) ?? {
        partNumber: d.part.partNumber,
        name: d.part.name,
        customer: d.part.customer,
        count: 0,
        units: 0,
        totalCost: 0,
      };
      partBucket.count += 1;
      partBucket.units += d.quantityAffected;
      partBucket.totalCost = round2(partBucket.totalCost + d.totalCostImpact);
      byPartMap.set(d.partId, partBucket);
    }

    // P&L Financial Impact Rollup
    const periodRevenue = round2((BASELINE_30D_REVENUE / 30) * days);
    const standardCogs = round2(periodRevenue * BASELINE_STANDARD_COGS_RATIO);
    const standardGrossProfit = round2(periodRevenue - standardCogs);
    const standardGrossMarginPct = round2((standardGrossProfit / periodRevenue) * 100);

    const roundedScrap = round2(totalScrapCost);
    const roundedRework = round2(totalReworkLaborCost);
    const roundedTotalCoq = round2(totalCoq);
    const netGrossProfit = round2(standardGrossProfit - roundedTotalCoq);
    const netGrossMarginPct = round2((netGrossProfit / periodRevenue) * 100);
    const coqPctOfRevenue = round2((roundedTotalCoq / periodRevenue) * 100);
    const marginErosionBps = Math.round((roundedTotalCoq / periodRevenue) * 10000);
    const annualizedCoqRunRate = round2((roundedTotalCoq / days) * 365);

    const byDefectType = Array.from(byDefectTypeMap.values())
      .filter((x) => x.count > 0)
      .sort((a, b) => b.totalCost - a.totalCost);

    const byShift = Array.from(byShiftMap.values());

    const byWorkCenter = Array.from(byWorkCenterMap.values()).sort(
      (a, b) => b.totalCost - a.totalCost
    );

    const topCostlyParts = Array.from(byPartMap.values())
      .sort((a, b) => b.totalCost - a.totalCost)
      .slice(0, 6);

    return NextResponse.json({
      periodDays: days,
      kpis: {
        totalDefects: defects.length,
        totalUnitsAffected,
        criticalCount,
        majorCount,
        minorCount,
        pendingCount,
        scrapCount,
        reworkCount,
        useAsIsCount,
        lineStopCount,
        totalScrapCost: roundedScrap,
        totalReworkLaborCost: roundedRework,
        totalCoq: roundedTotalCoq,
        pendingMaterialExposure: round2(pendingMaterialExposure),
        annualizedCoqRunRate,
      },
      pnl: {
        periodRevenue,
        standardCogs,
        standardGrossProfit,
        standardGrossMarginPct,
        scrapMaterialWriteOff: roundedScrap,
        reworkLaborVariance: roundedRework,
        totalCoqImpact: roundedTotalCoq,
        netGrossProfit,
        netGrossMarginPct,
        coqPctOfRevenue,
        marginErosionBps,
      },
      charts: {
        dailyTrend: Array.from(dailyMap.values()),
        byDefectType,
        byShift,
        byWorkCenter,
        bySeverity: [
          { severity: "CRITICAL", count: criticalCount },
          { severity: "MAJOR", count: majorCount },
          { severity: "MINOR", count: minorCount },
        ],
        byDisposition: [
          { status: "SCRAP", label: "Scrap", count: scrapCount, cost: roundedScrap },
          { status: "REWORK", label: "Rework", count: reworkCount, cost: roundedRework },
          { status: "USE_AS_IS", label: "Use-As-Is", count: useAsIsCount, cost: 0 },
          { status: "PENDING", label: "Pending MRB", count: pendingCount, cost: round2(pendingMaterialExposure) },
        ],
      },
      topCostlyParts,
      workCenters,
      recentAlerts,
    });
  } catch (error) {
    console.error("GET /api/dashboard/coq error:", error);
    return NextResponse.json(
      { error: "Failed to generate Cost of Quality rollup" },
      { status: 500 }
    );
  }
}
