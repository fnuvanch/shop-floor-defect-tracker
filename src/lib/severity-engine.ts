import {
  DEFECT_TYPES,
  DEFECT_TYPE_MAP,
  type DefectTypeId,
  type SeverityLevel,
} from "./constants";

export interface SeverityFactor {
  label: string;
  points: number;
  detail: string;
}

export interface SeverityConfig {
  criticalThreshold: number;
  majorThreshold: number;
  ctsPartWeight: number;
  safetyImpactWeight: number;
  lineStopWeight: number;
  defectWeights: Partial<Record<DefectTypeId, number>>;
}

export const DEFAULT_SEVERITY_CONFIG: SeverityConfig = {
  criticalThreshold: 70,
  majorThreshold: 40,
  ctsPartWeight: 20,
  safetyImpactWeight: 25,
  lineStopWeight: 20,
  defectWeights: Object.fromEntries(
    DEFECT_TYPES.map((d) => [d.id, d.basePoints])
  ) as Record<DefectTypeId, number>,
};

export interface SeverityInput {
  defectType: string;
  quantityAffected: number;
  safetyImpact: boolean;
  lineStopRequired: boolean;
  partCriticalToSafety: boolean;
  unitMaterialCost: number;
}

export interface SeverityResult {
  score: number;
  severity: SeverityLevel;
  factors: SeverityFactor[];
  requiresSmsEscalation: boolean;
}

/**
 * Deterministic backend severity-scoring engine.
 * Evaluates defect risk on a 0–100 scale and categorizes into:
 * - MINOR    (0 to majorThreshold - 1, default 0–39)
 * - MAJOR    (majorThreshold to criticalThreshold - 1, default 40–69)
 * - CRITICAL (criticalThreshold–100, default 70–100, or Safety Impact on a Critical-to-Safety part)
 */
export function calculateSeverity(
  input: SeverityInput,
  config?: Partial<SeverityConfig>
): SeverityResult {
  const mergedConfig: SeverityConfig = {
    criticalThreshold:
      config?.criticalThreshold ?? DEFAULT_SEVERITY_CONFIG.criticalThreshold,
    majorThreshold:
      config?.majorThreshold ?? DEFAULT_SEVERITY_CONFIG.majorThreshold,
    ctsPartWeight:
      config?.ctsPartWeight ?? DEFAULT_SEVERITY_CONFIG.ctsPartWeight,
    safetyImpactWeight:
      config?.safetyImpactWeight ?? DEFAULT_SEVERITY_CONFIG.safetyImpactWeight,
    lineStopWeight:
      config?.lineStopWeight ?? DEFAULT_SEVERITY_CONFIG.lineStopWeight,
    defectWeights: {
      ...DEFAULT_SEVERITY_CONFIG.defectWeights,
      ...(config?.defectWeights ?? {}),
    },
  };

  const factors: SeverityFactor[] = [];
  let rawScore = 0;

  // 1. Defect Type Base Risk
  const defectMeta = DEFECT_TYPE_MAP[input.defectType as DefectTypeId];
  const configuredWeight =
    mergedConfig.defectWeights[input.defectType as DefectTypeId];
  const basePoints =
    typeof configuredWeight === "number" && Number.isFinite(configuredWeight)
      ? Math.max(0, Math.round(configuredWeight))
      : defectMeta
        ? defectMeta.basePoints
        : 15;
  rawScore += basePoints;
  factors.push({
    label: "Defect Classification",
    points: basePoints,
    detail: defectMeta
      ? `${defectMeta.shortLabel} (${defectMeta.code})`
      : input.defectType,
  });

  // 2. Critical-to-Safety (CTS) Part Flag
  if (input.partCriticalToSafety) {
    rawScore += mergedConfig.ctsPartWeight;
    factors.push({
      label: "Critical-to-Safety Part",
      points: mergedConfig.ctsPartWeight,
      detail: "Part designated CTS / regulatory compliance",
    });
  }

  // 3. Direct Safety / Containment Impact
  if (input.safetyImpact) {
    rawScore += mergedConfig.safetyImpactWeight;
    factors.push({
      label: "Safety / Field Failure Risk",
      points: mergedConfig.safetyImpactWeight,
      detail: "Operator flagged potential safety or containment hazard",
    });
  }

  // 4. Line Stop Required
  if (input.lineStopRequired) {
    rawScore += mergedConfig.lineStopWeight;
    factors.push({
      label: "Production Line Stop",
      points: mergedConfig.lineStopWeight,
      detail: "Work center halted pending quality containment",
    });
  }

  // 5. Quantity Affected Escalation
  const qty = Math.max(1, Math.floor(input.quantityAffected));
  if (qty >= 25) {
    rawScore += 18;
    factors.push({
      label: "High-Volume Lot Impact",
      points: 18,
      detail: `${qty} units affected (≥ 25 batch threshold)`,
    });
  } else if (qty >= 10) {
    rawScore += 12;
    factors.push({
      label: "Elevated Lot Impact",
      points: 12,
      detail: `${qty} units affected (10–24 units)`,
    });
  } else if (qty >= 5) {
    rawScore += 6;
    factors.push({
      label: "Multi-Unit Defect",
      points: 6,
      detail: `${qty} units affected (5–9 units)`,
    });
  } else if (qty >= 2) {
    rawScore += 3;
    factors.push({
      label: "Repeat Unit Occurrence",
      points: 3,
      detail: `${qty} units affected`,
    });
  }

  // 6. Financial Exposure Factor
  const materialExposure = qty * input.unitMaterialCost;
  if (materialExposure >= 2500) {
    rawScore += 12;
    factors.push({
      label: "High Material Exposure",
      points: 12,
      detail: `$${materialExposure.toFixed(0)} at risk (≥ $2,500)`,
    });
  } else if (materialExposure >= 750) {
    rawScore += 6;
    factors.push({
      label: "Moderate Material Exposure",
      points: 6,
      detail: `$${materialExposure.toFixed(0)} at risk (≥ $750)`,
    });
  }

  // Safety override: direct safety flag on a CTS part automatically escalates to Critical
  let score = Math.min(100, rawScore);
  const ctsSafetyFloor = Math.min(100, Math.max(75, mergedConfig.criticalThreshold));
  if (input.safetyImpact && input.partCriticalToSafety && score < ctsSafetyFloor) {
    const bonus = ctsSafetyFloor - score;
    score = ctsSafetyFloor;
    factors.push({
      label: "CTS Safety Override",
      points: bonus,
      detail: "Automatic Critical floor for CTS safety hazard",
    });
  }

  let severity: SeverityLevel = "MINOR";
  if (score >= mergedConfig.criticalThreshold) {
    severity = "CRITICAL";
  } else if (score >= mergedConfig.majorThreshold) {
    severity = "MAJOR";
  }

  return {
    score,
    severity,
    factors,
    requiresSmsEscalation: severity === "CRITICAL",
  };
}
