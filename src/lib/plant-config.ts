import type { PlantConfig, PrismaClient } from "@prisma/client";
import { prisma } from "./prisma";
import { DEFECT_TYPES, type DefectTypeId } from "./constants";
import { DEFAULT_SEVERITY_CONFIG, type SeverityConfig } from "./severity-engine";

const VALID_DEFECT_TYPE_IDS = new Set<string>(DEFECT_TYPES.map((d) => d.id));

export function getDefaultDefectWeights(): Record<DefectTypeId, number> {
  return { ...DEFAULT_SEVERITY_CONFIG.defectWeights } as Record<DefectTypeId, number>;
}

/**
 * Parses `PlantConfig.defectWeightsJson` safely and merges overrides on top of
 * the built-in default defect weights so every DefectTypeId always has a valid number.
 */
export function parseDefectWeights(
  defectWeightsJson?: string | null
): Record<DefectTypeId, number> {
  const weights = getDefaultDefectWeights();
  if (!defectWeightsJson) return weights;

  try {
    const parsed = JSON.parse(defectWeightsJson) as unknown;
    if (parsed && typeof parsed === "object" && !Array.isArray(parsed)) {
      for (const [key, value] of Object.entries(parsed as Record<string, unknown>)) {
        if (
          VALID_DEFECT_TYPE_IDS.has(key) &&
          typeof value === "number" &&
          Number.isFinite(value)
        ) {
          weights[key as DefectTypeId] = Math.min(100, Math.max(0, Math.round(value)));
        }
      }
    }
  } catch {
    // Fallback gracefully to default weights if stored JSON is malformed
  }

  return weights;
}

/**
 * Converts a persisted PlantConfig row into a SeverityConfig object consumable
 * by `calculateSeverity(input, config)`.
 */
export function toSeverityConfig(
  plantConfig: Pick<
    PlantConfig,
    | "criticalThreshold"
    | "majorThreshold"
    | "ctsPartWeight"
    | "safetyImpactWeight"
    | "lineStopWeight"
    | "defectWeightsJson"
  >
): SeverityConfig {
  return {
    criticalThreshold: plantConfig.criticalThreshold,
    majorThreshold: plantConfig.majorThreshold,
    ctsPartWeight: plantConfig.ctsPartWeight,
    safetyImpactWeight: plantConfig.safetyImpactWeight,
    lineStopWeight: plantConfig.lineStopWeight,
    defectWeights: parseDefectWeights(plantConfig.defectWeightsJson),
  };
}

/**
 * Retrieves the singleton `default` PlantConfig row, creating it with defaults if missing.
 */
export async function getOrCreatePlantConfig(
  client: PrismaClient = prisma
): Promise<PlantConfig> {
  return client.plantConfig.upsert({
    where: { id: "default" },
    update: {},
    create: {
      id: "default",
      defectWeightsJson: JSON.stringify(getDefaultDefectWeights()),
    },
  });
}
