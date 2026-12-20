import { describe, it } from "node:test";
import assert from "node:assert/strict";
import {
  calculateSeverity,
  DEFAULT_SEVERITY_CONFIG,
  type SeverityConfig,
} from "../severity-engine";
import { calculateDispositionCost } from "../cost-engine";
import { parseDefectWeights, toSeverityConfig } from "../plant-config";

describe("Backend Severity-Scoring Engine", () => {
  it("categorizes low-risk cosmetic defect on non-CTS part as MINOR", () => {
    const res = calculateSeverity({
      defectType: "COSMETIC",
      quantityAffected: 1,
      safetyImpact: false,
      lineStopRequired: false,
      partCriticalToSafety: false,
      unitMaterialCost: 25,
    });
    assert.equal(res.severity, "MINOR");
    assert.equal(res.requiresSmsEscalation, false);
    assert.ok(res.score < 40);
  });

  it("categorizes dimensional OOT on CTS part with multi-unit count as MAJOR", () => {
    const res = calculateSeverity({
      defectType: "DIMENSIONAL",
      quantityAffected: 5,
      safetyImpact: false,
      lineStopRequired: false,
      partCriticalToSafety: true,
      unitMaterialCost: 95,
    });
    assert.equal(res.severity, "MAJOR");
    assert.equal(res.requiresSmsEscalation, false);
    assert.ok(res.score >= 40 && res.score < 70);
  });

  it("categorizes structural crack with safety impact and line stop as CRITICAL with SMS escalation", () => {
    const res = calculateSeverity({
      defectType: "STRUCTURAL_CRACK",
      quantityAffected: 6,
      safetyImpact: true,
      lineStopRequired: true,
      partCriticalToSafety: true,
      unitMaterialCost: 148.5,
    });
    assert.equal(res.severity, "CRITICAL");
    assert.equal(res.requiresSmsEscalation, true);
    assert.ok(res.score >= 70 && res.score <= 100);
  });

  it("enforces CTS Safety Override floor (≥ 75 CRITICAL) even on low base-point defect", () => {
    const res = calculateSeverity({
      defectType: "PACKAGING",
      quantityAffected: 1,
      safetyImpact: true,
      lineStopRequired: false,
      partCriticalToSafety: true,
      unitMaterialCost: 30,
    });
    assert.equal(res.severity, "CRITICAL");
    assert.equal(res.score, 75);
    assert.equal(res.requiresSmsEscalation, true);
  });

  it("respects custom SeverityConfig threshold and defect weight overrides", () => {
    const customConfig: Partial<SeverityConfig> = {
      criticalThreshold: 55,
      majorThreshold: 25,
      ctsPartWeight: 30,
      defectWeights: {
        COSMETIC: 28,
      },
    };

    // With default config, COSMETIC qty 1 on non-CTS = 8 (MINOR).
    // With custom override (COSMETIC = 28, majorThreshold = 25), it becomes MAJOR!
    const cosmeticRes = calculateSeverity(
      {
        defectType: "COSMETIC",
        quantityAffected: 1,
        safetyImpact: false,
        lineStopRequired: false,
        partCriticalToSafety: false,
        unitMaterialCost: 25,
      },
      customConfig
    );
    assert.equal(cosmeticRes.score, 28);
    assert.equal(cosmeticRes.severity, "MAJOR");
    assert.equal(cosmeticRes.requiresSmsEscalation, false);

    // On a CTS part with custom ctsPartWeight=30, 28 + 30 = 58 >= 55 -> CRITICAL!
    const ctsCosmeticRes = calculateSeverity(
      {
        defectType: "COSMETIC",
        quantityAffected: 1,
        safetyImpact: false,
        lineStopRequired: false,
        partCriticalToSafety: true,
        unitMaterialCost: 25,
      },
      customConfig
    );
    assert.equal(ctsCosmeticRes.score, 58);
    assert.equal(ctsCosmeticRes.severity, "CRITICAL");
    assert.equal(ctsCosmeticRes.requiresSmsEscalation, true);
  });

  it("applies custom lineStopWeight and safetyImpactWeight overrides via PlantConfig conversion", () => {
    const converted = toSeverityConfig({
      criticalThreshold: 80,
      majorThreshold: 45,
      ctsPartWeight: 15,
      safetyImpactWeight: 35,
      lineStopWeight: 30,
      defectWeightsJson: JSON.stringify({ SURFACE_FINISH: 20 }),
    });

    assert.equal(converted.criticalThreshold, 80);
    assert.equal(converted.majorThreshold, 45);
    assert.equal(converted.defectWeights.SURFACE_FINISH, 20);
    // Unspecified weights fall back to DEFAULT_SEVERITY_CONFIG
    assert.equal(
      converted.defectWeights.DIMENSIONAL,
      DEFAULT_SEVERITY_CONFIG.defectWeights.DIMENSIONAL
    );

    // SURFACE_FINISH (20) + lineStop (30) = 50 -> MAJOR (between 45 and 80)
    const res = calculateSeverity(
      {
        defectType: "SURFACE_FINISH",
        quantityAffected: 1,
        safetyImpact: false,
        lineStopRequired: true,
        partCriticalToSafety: false,
        unitMaterialCost: 40,
      },
      converted
    );
    assert.equal(res.score, 50);
    assert.equal(res.severity, "MAJOR");
    assert.equal(res.requiresSmsEscalation, false);
  });

  it("handles malformed defectWeightsJson gracefully in parseDefectWeights", () => {
    const parsed = parseDefectWeights("{not-valid-json");
    assert.equal(
      parsed.STRUCTURAL_CRACK,
      DEFAULT_SEVERITY_CONFIG.defectWeights.STRUCTURAL_CRACK
    );
  });
});

describe("MRB Disposition Cost Impact Engine", () => {
  it("calculates Scrap material write-off plus triage labor accurately", () => {
    const cost = calculateDispositionCost({
      dispositionStatus: "SCRAP",
      quantityAffected: 4,
      unitMaterialCost: 148.5,
      hourlyLaborRate: 95,
      reworkMinutes: 15,
    });
    assert.equal(cost.scrapMaterialCost, 594);
    assert.equal(cost.reworkLaborCost, 23.75);
    assert.equal(cost.totalCostImpact, 617.75);
  });

  it("calculates Rework labor cost with $0 material write-off", () => {
    const cost = calculateDispositionCost({
      dispositionStatus: "REWORK",
      quantityAffected: 3,
      unitMaterialCost: 148.5,
      hourlyLaborRate: 90,
      reworkMinutes: 90,
    });
    assert.equal(cost.scrapMaterialCost, 0);
    assert.equal(cost.reworkLaborCost, 135);
    assert.equal(cost.totalCostImpact, 135);
  });

  it("calculates Use-As-Is concession with $0 direct cost when review minutes is 0", () => {
    const cost = calculateDispositionCost({
      dispositionStatus: "USE_AS_IS",
      quantityAffected: 10,
      unitMaterialCost: 148.5,
      hourlyLaborRate: 95,
      reworkMinutes: 0,
    });
    assert.equal(cost.scrapMaterialCost, 0);
    assert.equal(cost.reworkLaborCost, 0);
    assert.equal(cost.totalCostImpact, 0);
  });
});
