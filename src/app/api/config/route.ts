import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { getOrCreatePlantConfig, parseDefectWeights } from "@/lib/plant-config";
import { DEFECT_TYPES } from "@/lib/constants";

const VALID_DEFECT_TYPE_IDS = new Set<string>(DEFECT_TYPES.map((d) => d.id));

const patchConfigSchema = z.object({
  plantConfig: z
    .object({
      plantName: z.string().trim().min(2).max(120).optional(),
      monthlyRevenue: z.coerce.number().min(10000).max(1_000_000_000).optional(),
      standardCogsRatio: z.coerce.number().min(0.05).max(0.95).optional(),
      criticalThreshold: z.coerce.number().int().min(20).max(100).optional(),
      majorThreshold: z.coerce.number().int().min(5).max(95).optional(),
      ctsPartWeight: z.coerce.number().int().min(0).max(60).optional(),
      safetyImpactWeight: z.coerce.number().int().min(0).max(60).optional(),
      lineStopWeight: z.coerce.number().int().min(0).max(60).optional(),
      defectWeightsJson: z.string().optional(),
      defectWeights: z.record(z.string(), z.coerce.number().int().min(0).max(100)).optional(),
      erpWebhookUrl: z.string().trim().min(5).max(500).optional(),
    })
    .optional(),
  workCenter: z
    .object({
      id: z.string().min(1),
      hourlyLaborRate: z.coerce.number().min(10).max(1000).optional(),
      shiftLeadName: z.string().trim().min(2).max(80).optional(),
      shiftLeadPhone: z.string().trim().min(5).max(40).optional(),
    })
    .optional(),
  part: z
    .object({
      id: z.string().min(1),
      unitMaterialCost: z.coerce.number().min(0.01).max(100000).optional(),
      standardReworkMinutes: z.coerce.number().int().min(0).max(2400).optional(),
      criticalToSafety: z.boolean().optional(),
    })
    .optional(),
});

export async function GET() {
  try {
    const [plantConfig, workCenters, parts] = await Promise.all([
      getOrCreatePlantConfig(),
      prisma.workCenter.findMany({ orderBy: { code: "asc" } }),
      prisma.part.findMany({ orderBy: { partNumber: "asc" } }),
    ]);

    return NextResponse.json({
      plantConfig,
      workCenters,
      parts,
    });
  } catch (error) {
    console.error("GET /api/config error:", error);
    return NextResponse.json(
      { error: "Failed to load plant configuration" },
      { status: 500 }
    );
  }
}

export async function PATCH(request: NextRequest) {
  try {
    const body = await request.json();
    const parsed = patchConfigSchema.safeParse(body);

    if (!parsed.success) {
      return NextResponse.json(
        {
          error: "Invalid configuration payload",
          details: parsed.error.flatten().fieldErrors,
        },
        { status: 400 }
      );
    }

    const { plantConfig: pcUpdate, workCenter: wcUpdate, part: partUpdate } = parsed.data;
    const currentConfig = await getOrCreatePlantConfig();

    if (pcUpdate) {
      const nextMajor = pcUpdate.majorThreshold ?? currentConfig.majorThreshold;
      const nextCritical = pcUpdate.criticalThreshold ?? currentConfig.criticalThreshold;
      if (nextMajor >= nextCritical) {
        return NextResponse.json(
          { error: "Major threshold must be strictly lower than Critical threshold" },
          { status: 400 }
        );
      }

      let resolvedDefectWeightsJson = currentConfig.defectWeightsJson;
      if (pcUpdate.defectWeights) {
        const merged = parseDefectWeights(currentConfig.defectWeightsJson);
        for (const [k, v] of Object.entries(pcUpdate.defectWeights)) {
          if (VALID_DEFECT_TYPE_IDS.has(k)) {
            merged[k as keyof typeof merged] = Math.min(100, Math.max(0, Math.round(v)));
          }
        }
        resolvedDefectWeightsJson = JSON.stringify(merged);
      } else if (pcUpdate.defectWeightsJson !== undefined) {
        const parsedWeights = parseDefectWeights(pcUpdate.defectWeightsJson);
        resolvedDefectWeightsJson = JSON.stringify(parsedWeights);
      }

      await prisma.plantConfig.upsert({
        where: { id: "default" },
        update: {
          ...(pcUpdate.plantName !== undefined ? { plantName: pcUpdate.plantName } : {}),
          ...(pcUpdate.monthlyRevenue !== undefined
            ? { monthlyRevenue: pcUpdate.monthlyRevenue }
            : {}),
          ...(pcUpdate.standardCogsRatio !== undefined
            ? { standardCogsRatio: pcUpdate.standardCogsRatio }
            : {}),
          ...(pcUpdate.criticalThreshold !== undefined
            ? { criticalThreshold: pcUpdate.criticalThreshold }
            : {}),
          ...(pcUpdate.majorThreshold !== undefined
            ? { majorThreshold: pcUpdate.majorThreshold }
            : {}),
          ...(pcUpdate.ctsPartWeight !== undefined
            ? { ctsPartWeight: pcUpdate.ctsPartWeight }
            : {}),
          ...(pcUpdate.safetyImpactWeight !== undefined
            ? { safetyImpactWeight: pcUpdate.safetyImpactWeight }
            : {}),
          ...(pcUpdate.lineStopWeight !== undefined
            ? { lineStopWeight: pcUpdate.lineStopWeight }
            : {}),
          ...(pcUpdate.erpWebhookUrl !== undefined
            ? { erpWebhookUrl: pcUpdate.erpWebhookUrl }
            : {}),
          defectWeightsJson: resolvedDefectWeightsJson,
        },
        create: {
          id: "default",
          plantName: pcUpdate.plantName ?? currentConfig.plantName,
          monthlyRevenue: pcUpdate.monthlyRevenue ?? currentConfig.monthlyRevenue,
          standardCogsRatio: pcUpdate.standardCogsRatio ?? currentConfig.standardCogsRatio,
          criticalThreshold: nextCritical,
          majorThreshold: nextMajor,
          ctsPartWeight: pcUpdate.ctsPartWeight ?? currentConfig.ctsPartWeight,
          safetyImpactWeight: pcUpdate.safetyImpactWeight ?? currentConfig.safetyImpactWeight,
          lineStopWeight: pcUpdate.lineStopWeight ?? currentConfig.lineStopWeight,
          erpWebhookUrl: pcUpdate.erpWebhookUrl ?? currentConfig.erpWebhookUrl,
          defectWeightsJson: resolvedDefectWeightsJson,
        },
      });
    }

    if (wcUpdate) {
      await prisma.workCenter.update({
        where: { id: wcUpdate.id },
        data: {
          ...(wcUpdate.hourlyLaborRate !== undefined
            ? { hourlyLaborRate: wcUpdate.hourlyLaborRate }
            : {}),
          ...(wcUpdate.shiftLeadName !== undefined
            ? { shiftLeadName: wcUpdate.shiftLeadName }
            : {}),
          ...(wcUpdate.shiftLeadPhone !== undefined
            ? { shiftLeadPhone: wcUpdate.shiftLeadPhone }
            : {}),
        },
      });
    }

    if (partUpdate) {
      await prisma.part.update({
        where: { id: partUpdate.id },
        data: {
          ...(partUpdate.unitMaterialCost !== undefined
            ? { unitMaterialCost: partUpdate.unitMaterialCost }
            : {}),
          ...(partUpdate.standardReworkMinutes !== undefined
            ? { standardReworkMinutes: partUpdate.standardReworkMinutes }
            : {}),
          ...(partUpdate.criticalToSafety !== undefined
            ? { criticalToSafety: partUpdate.criticalToSafety }
            : {}),
        },
      });
    }

    const [plantConfig, workCenters, parts] = await Promise.all([
      getOrCreatePlantConfig(),
      prisma.workCenter.findMany({ orderBy: { code: "asc" } }),
      prisma.part.findMany({ orderBy: { partNumber: "asc" } }),
    ]);

    return NextResponse.json({
      ok: true,
      plantConfig,
      workCenters,
      parts,
    });
  } catch (error) {
    console.error("PATCH /api/config error:", error);
    return NextResponse.json(
      { error: "Failed to update plant configuration" },
      { status: 500 }
    );
  }
}
