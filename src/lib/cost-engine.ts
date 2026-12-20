import type { DispositionStatus } from "./constants";

export interface CostCalculationInput {
  dispositionStatus: DispositionStatus;
  quantityAffected: number;
  unitMaterialCost: number;
  hourlyLaborRate: number;
  reworkMinutes: number;
}

export interface CostCalculationResult {
  scrapMaterialCost: number;
  reworkLaborCost: number;
  totalCostImpact: number;
  formulaSummary: string;
}

function roundCurrency(value: number): number {
  return Math.round((value + Number.EPSILON) * 100) / 100;
}

/**
 * Automatically calculates Material + Labor Cost of Quality impact
 * based on lead disposition (Scrap, Rework, Use-As-Is, or Pending).
 */
export function calculateDispositionCost(
  input: CostCalculationInput
): CostCalculationResult {
  const qty = Math.max(0, input.quantityAffected);
  const unitCost = Math.max(0, input.unitMaterialCost);
  const laborRate = Math.max(0, input.hourlyLaborRate);
  const minutes = Math.max(0, input.reworkMinutes);

  if (input.dispositionStatus === "SCRAP") {
    const scrapMaterialCost = roundCurrency(qty * unitCost);
    const reworkLaborCost = roundCurrency((minutes / 60) * laborRate);
    const totalCostImpact = roundCurrency(scrapMaterialCost + reworkLaborCost);
    const formulaSummary =
      minutes > 0
        ? `${qty} units × $${unitCost.toFixed(2)} material + (${minutes}m / 60) × $${laborRate.toFixed(2)}/hr triage`
        : `${qty} units × $${unitCost.toFixed(2)} material write-off`;
    return {
      scrapMaterialCost,
      reworkLaborCost,
      totalCostImpact,
      formulaSummary,
    };
  }

  if (input.dispositionStatus === "REWORK") {
    const scrapMaterialCost = 0;
    const reworkLaborCost = roundCurrency((minutes / 60) * laborRate);
    const totalCostImpact = reworkLaborCost;
    const formulaSummary = `(${minutes} min / 60) × $${laborRate.toFixed(2)}/hr burdened work center rate`;
    return {
      scrapMaterialCost,
      reworkLaborCost,
      totalCostImpact,
      formulaSummary,
    };
  }

  if (input.dispositionStatus === "USE_AS_IS") {
    const scrapMaterialCost = 0;
    const reworkLaborCost = roundCurrency((minutes / 60) * laborRate);
    const totalCostImpact = reworkLaborCost;
    const formulaSummary =
      minutes > 0
        ? `Material salvaged; (${minutes} min / 60) × $${laborRate.toFixed(2)}/hr MRB concession review`
        : "Concession approved — $0 direct scrap or rework cost";
    return {
      scrapMaterialCost,
      reworkLaborCost,
      totalCostImpact,
      formulaSummary,
    };
  }

  return {
    scrapMaterialCost: 0,
    reworkLaborCost: 0,
    totalCostImpact: 0,
    formulaSummary: "Pending MRB disposition",
  };
}
