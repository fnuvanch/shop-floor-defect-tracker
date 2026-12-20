import { DEFECT_TYPE_MAP, type DefectTypeId, type SeverityLevel } from "./constants";

export interface SeverityFactor {
  label: string;
  points: number;
  detail: string;
}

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
 * - MINOR    (0–39)
 * - MAJOR    (40–69)
 * - CRITICAL (70–100, or Safety Impact on a Critical-to-Safety part)
 */
export function calculateSeverity(input: SeverityInput): SeverityResult {
  const factors: SeverityFactor[] = [];
  let rawScore = 0;

  // 1. Defect Type Base Risk
  const defectMeta = DEFECT_TYPE_MAP[input.defectType as DefectTypeId];
  const basePoints = defectMeta ? defectMeta.basePoints : 15;
  rawScore += basePoints;
  factors.push({
    label: "Defect Classification",
    points: basePoints,
    detail: defectMeta ? `${defectMeta.shortLabel} (${defectMeta.code})` : input.defectType,
  });

  // 2. Critical-to-Safety (CTS) Part Flag
  if (input.partCriticalToSafety) {
    rawScore += 20;
    factors.push({
      label: "Critical-to-Safety Part",
      points: 20,
      detail: "Part designated CTS / regulatory compliance",
    });
  }

  // 3. Direct Safety / Containment Impact
  if (input.safetyImpact) {
    rawScore += 25;
    factors.push({
      label: "Safety / Field Failure Risk",
      points: 25,
      detail: "Operator flagged potential safety or containment hazard",
    });
  }

  // 4. Line Stop Required
  if (input.lineStopRequired) {
    rawScore += 20;
    factors.push({
      label: "Production Line Stop",
      points: 20,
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
  if (input.safetyImpact && input.partCriticalToSafety && score < 75) {
    const bonus = 75 - score;
    score = 75;
    factors.push({
      label: "CTS Safety Override",
      points: bonus,
      detail: "Automatic Critical floor for CTS safety hazard",
    });
  }

  let severity: SeverityLevel = "MINOR";
  if (score >= 70) {
    severity = "CRITICAL";
  } else if (score >= 40) {
    severity = "MAJOR";
  }

  return {
    score,
    severity,
    factors,
    requiresSmsEscalation: severity === "CRITICAL",
  };
}
