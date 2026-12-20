"use client";

import React, { useCallback, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import {
  Save,
  RotateCcw,
  RefreshCw,
  ArrowUpRight,
  Check,
  AlertOctagon,
  CheckCircle2,
} from "lucide-react";
import { DEFECT_TYPES, type DefectTypeId } from "@/lib/constants";
import {
  calculateSeverity,
  DEFAULT_SEVERITY_CONFIG,
  type SeverityConfig,
} from "@/lib/severity-engine";
import { formatCurrency } from "@/lib/format";
import { SeverityBadge } from "./Badges";

interface PlantConfigRecord {
  id: string;
  plantName: string;
  monthlyRevenue: number;
  standardCogsRatio: number;
  criticalThreshold: number;
  majorThreshold: number;
  ctsPartWeight: number;
  safetyImpactWeight: number;
  lineStopWeight: number;
  defectWeightsJson: string;
  erpWebhookUrl: string;
  updatedAt?: string;
}

interface WorkCenterOntologyRow {
  id: string;
  slug: string;
  code: string;
  name: string;
  department: string;
  hourlyLaborRate: number;
  shiftLeadName: string;
  shiftLeadPhone: string;
  active?: boolean;
}

interface PartOntologyRow {
  id: string;
  partNumber: string;
  name: string;
  customer: string;
  unitMaterialCost: number;
  standardReworkMinutes: number;
  criticalToSafety: boolean;
}

function parseWeightsClient(rawJson?: string | null): Record<DefectTypeId, number> {
  const base = {
    ...DEFAULT_SEVERITY_CONFIG.defectWeights,
  } as Record<DefectTypeId, number>;
  if (!rawJson) return base;
  try {
    const parsed = JSON.parse(rawJson) as Record<string, unknown>;
    if (parsed && typeof parsed === "object" && !Array.isArray(parsed)) {
      for (const dt of DEFECT_TYPES) {
        const val = parsed[dt.id];
        if (typeof val === "number" && Number.isFinite(val)) {
          base[dt.id] = Math.min(100, Math.max(0, Math.round(val)));
        }
      }
    }
  } catch {
    // Fallback to defaults
  }
  return base;
}

export function ConfigStudioClient() {
  const [loading, setLoading] = useState<boolean>(true);
  const [error, setError] = useState<string | null>(null);
  const [toast, setToast] = useState<string | null>(null);

  // Severity Rules State
  const [criticalThreshold, setCriticalThreshold] = useState<number>(
    DEFAULT_SEVERITY_CONFIG.criticalThreshold
  );
  const [majorThreshold, setMajorThreshold] = useState<number>(
    DEFAULT_SEVERITY_CONFIG.majorThreshold
  );
  const [ctsPartWeight, setCtsPartWeight] = useState<number>(
    DEFAULT_SEVERITY_CONFIG.ctsPartWeight
  );
  const [safetyImpactWeight, setSafetyImpactWeight] = useState<number>(
    DEFAULT_SEVERITY_CONFIG.safetyImpactWeight
  );
  const [lineStopWeight, setLineStopWeight] = useState<number>(
    DEFAULT_SEVERITY_CONFIG.lineStopWeight
  );
  const [defectWeights, setDefectWeights] = useState<Record<DefectTypeId, number>>(
    () =>
      ({
        ...DEFAULT_SEVERITY_CONFIG.defectWeights,
      }) as Record<DefectTypeId, number>
  );
  const [savingRules, setSavingRules] = useState<boolean>(false);

  // Live Rule Test Sandbox State
  const [sandboxDefectType, setSandboxDefectType] =
    useState<DefectTypeId>("DIMENSIONAL");
  const [sandboxQty, setSandboxQty] = useState<number>(4);
  const [sandboxUnitCost, setSandboxUnitCost] = useState<number>(215);
  const [sandboxCts, setSandboxCts] = useState<boolean>(true);
  const [sandboxSafety, setSandboxSafety] = useState<boolean>(false);
  const [sandboxLineStop, setSandboxLineStop] = useState<boolean>(true);

  // Plant P&L Financial Baselines
  const [plantName, setPlantName] = useState<string>(
    "Plant 04 — Precision Manufacturing"
  );
  const [monthlyRevenue, setMonthlyRevenue] = useState<number>(1850000);
  const [standardCogsPct, setStandardCogsPct] = useState<number>(64);
  const [erpWebhookUrl, setErpWebhookUrl] = useState<string>(
    "https://erp.plant04.internal/sap/opu/odata/sap/API_QUALITY_NOTIFICATION"
  );
  const [savingFinancials, setSavingFinancials] = useState<boolean>(false);

  // Ontology Tables
  const [workCenters, setWorkCenters] = useState<WorkCenterOntologyRow[]>([]);
  const [parts, setParts] = useState<PartOntologyRow[]>([]);
  const [savingRowId, setSavingRowId] = useState<string | null>(null);
  const [savedRowId, setSavedRowId] = useState<string | null>(null);

  const hydrateFromPayload = useCallback(
    (payload: {
      plantConfig?: PlantConfigRecord;
      workCenters?: WorkCenterOntologyRow[];
      parts?: PartOntologyRow[];
    }) => {
      if (payload.plantConfig) {
        const pc = payload.plantConfig;
        setCriticalThreshold(pc.criticalThreshold);
        setMajorThreshold(pc.majorThreshold);
        setCtsPartWeight(pc.ctsPartWeight);
        setSafetyImpactWeight(pc.safetyImpactWeight);
        setLineStopWeight(pc.lineStopWeight);
        setDefectWeights(parseWeightsClient(pc.defectWeightsJson));
        setPlantName(pc.plantName);
        setMonthlyRevenue(pc.monthlyRevenue);
        setStandardCogsPct(Number((pc.standardCogsRatio * 100).toFixed(1)));
        setErpWebhookUrl(pc.erpWebhookUrl);
      }
      if (payload.workCenters) {
        setWorkCenters(payload.workCenters);
      }
      if (payload.parts) {
        setParts(payload.parts);
      }
    },
    []
  );

  const loadConfig = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await fetch("/api/config", { cache: "no-store" });
      if (!res.ok) throw new Error("Failed to load plant configuration");
      const json = (await res.json()) as {
        plantConfig: PlantConfigRecord;
        workCenters: WorkCenterOntologyRow[];
        parts: PartOntologyRow[];
      };
      hydrateFromPayload(json);
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Unable to load configuration"
      );
    } finally {
      setLoading(false);
    }
  }, [hydrateFromPayload]);

  useEffect(() => {
    loadConfig();
  }, [loadConfig]);

  useEffect(() => {
    const onRefresh = () => {
      loadConfig();
    };
    window.addEventListener("qa102:refresh", onRefresh);
    return () => window.removeEventListener("qa102:refresh", onRefresh);
  }, [loadConfig]);

  const liveSeverityConfig: SeverityConfig = useMemo(
    () => ({
      criticalThreshold,
      majorThreshold,
      ctsPartWeight,
      safetyImpactWeight,
      lineStopWeight,
      defectWeights,
    }),
    [
      criticalThreshold,
      majorThreshold,
      ctsPartWeight,
      safetyImpactWeight,
      lineStopWeight,
      defectWeights,
    ]
  );

  const sandboxResult = useMemo(
    () =>
      calculateSeverity(
        {
          defectType: sandboxDefectType,
          quantityAffected: sandboxQty,
          safetyImpact: sandboxSafety,
          lineStopRequired: sandboxLineStop,
          partCriticalToSafety: sandboxCts,
          unitMaterialCost: sandboxUnitCost,
        },
        liveSeverityConfig
      ),
    [
      sandboxDefectType,
      sandboxQty,
      sandboxSafety,
      sandboxLineStop,
      sandboxCts,
      sandboxUnitCost,
      liveSeverityConfig,
    ]
  );

  const computedMonthlyCogs = useMemo(
    () => monthlyRevenue * (Math.min(95, Math.max(5, standardCogsPct)) / 100),
    [monthlyRevenue, standardCogsPct]
  );

  const computedGrossMargin = useMemo(
    () => monthlyRevenue - computedMonthlyCogs,
    [monthlyRevenue, computedMonthlyCogs]
  );

  function handleResetRuleDefaults() {
    setCriticalThreshold(DEFAULT_SEVERITY_CONFIG.criticalThreshold);
    setMajorThreshold(DEFAULT_SEVERITY_CONFIG.majorThreshold);
    setCtsPartWeight(DEFAULT_SEVERITY_CONFIG.ctsPartWeight);
    setSafetyImpactWeight(DEFAULT_SEVERITY_CONFIG.safetyImpactWeight);
    setLineStopWeight(DEFAULT_SEVERITY_CONFIG.lineStopWeight);
    setDefectWeights({
      ...DEFAULT_SEVERITY_CONFIG.defectWeights,
    } as Record<DefectTypeId, number>);
    setToast("Severity rules reset to factory defaults. Save rules to persist.");
  }

  async function handleSaveScoringRules() {
    setSavingRules(true);
    setError(null);
    try {
      const safeMajor = Math.min(majorThreshold, criticalThreshold - 5);
      const res = await fetch("/api/config", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          plantConfig: {
            criticalThreshold,
            majorThreshold: Math.max(5, safeMajor),
            ctsPartWeight,
            safetyImpactWeight,
            lineStopWeight,
            defectWeightsJson: JSON.stringify(defectWeights),
          },
        }),
      });
      const json = await res.json();
      if (!res.ok) {
        throw new Error(json.error || "Failed to save severity rules");
      }
      hydrateFromPayload(json);
      setToast(
        `Severity rules saved (Critical ≥ ${criticalThreshold}, Major ≥ ${Math.max(5, safeMajor)}).`
      );
      window.dispatchEvent(new CustomEvent("qa102:refresh"));
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Failed to save scoring rules"
      );
    } finally {
      setSavingRules(false);
    }
  }

  async function handleSaveFinancials(e: React.FormEvent) {
    e.preventDefault();
    setSavingFinancials(true);
    setError(null);
    try {
      const ratio = Number(
        (Math.min(95, Math.max(5, standardCogsPct)) / 100).toFixed(4)
      );
      const res = await fetch("/api/config", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          plantConfig: {
            plantName: plantName.trim(),
            monthlyRevenue: Math.max(10000, Number(monthlyRevenue) || 1850000),
            standardCogsRatio: ratio,
            erpWebhookUrl: erpWebhookUrl.trim(),
          },
        }),
      });
      const json = await res.json();
      if (!res.ok) {
        throw new Error(json.error || "Failed to save financial baselines");
      }
      hydrateFromPayload(json);
      setToast(
        `Financial baselines saved (${formatCurrency(monthlyRevenue, true)}/mo revenue, ${standardCogsPct.toFixed(1)}% COGS).`
      );
      window.dispatchEvent(new CustomEvent("qa102:refresh"));
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Failed to save financial baselines"
      );
    } finally {
      setSavingFinancials(false);
    }
  }

  async function handleSaveWorkCenter(wc: WorkCenterOntologyRow) {
    setSavingRowId(wc.id);
    setError(null);
    try {
      const res = await fetch("/api/config", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          workCenter: {
            id: wc.id,
            hourlyLaborRate: Math.max(10, Number(wc.hourlyLaborRate) || 10),
            shiftLeadName: wc.shiftLeadName.trim(),
            shiftLeadPhone: wc.shiftLeadPhone.trim(),
          },
        }),
      });
      const json = await res.json();
      if (!res.ok) {
        throw new Error(json.error || `Failed to update ${wc.code}`);
      }
      hydrateFromPayload(json);
      setSavedRowId(wc.id);
      setTimeout(() => setSavedRowId((curr) => (curr === wc.id ? null : curr)), 2500);
      setToast(
        `Saved ${wc.code}: ${formatCurrency(wc.hourlyLaborRate)}/hr, lead phone ${wc.shiftLeadPhone}.`
      );
      window.dispatchEvent(new CustomEvent("qa102:refresh"));
    } catch (err) {
      setError(
        err instanceof Error ? err.message : `Failed to update ${wc.code}`
      );
    } finally {
      setSavingRowId(null);
    }
  }

  async function handleSavePart(part: PartOntologyRow) {
    setSavingRowId(part.id);
    setError(null);
    try {
      const res = await fetch("/api/config", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          part: {
            id: part.id,
            unitMaterialCost: Math.max(0.01, Number(part.unitMaterialCost) || 0.01),
            standardReworkMinutes: Math.max(
              0,
              Math.round(Number(part.standardReworkMinutes) || 0)
            ),
            criticalToSafety: part.criticalToSafety,
          },
        }),
      });
      const json = await res.json();
      if (!res.ok) {
        throw new Error(json.error || `Failed to update ${part.partNumber}`);
      }
      hydrateFromPayload(json);
      setSavedRowId(part.id);
      setTimeout(
        () => setSavedRowId((curr) => (curr === part.id ? null : curr)),
        2500
      );
      setToast(
        `Saved ${part.partNumber}: ${formatCurrency(part.unitMaterialCost)}/ea, ${part.standardReworkMinutes} min rework, CTS ${part.criticalToSafety ? "ON" : "OFF"}.`
      );
      window.dispatchEvent(new CustomEvent("qa102:refresh"));
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : `Failed to update ${part.partNumber}`
      );
    } finally {
      setSavingRowId(null);
    }
  }

  function updateWorkCenterField(
    id: string,
    field: "hourlyLaborRate" | "shiftLeadPhone" | "shiftLeadName",
    value: string | number
  ) {
    setWorkCenters((prev) =>
      prev.map((wc) => (wc.id === id ? { ...wc, [field]: value } : wc))
    );
  }

  function updatePartField(
    id: string,
    field: "unitMaterialCost" | "standardReworkMinutes" | "criticalToSafety",
    value: number | boolean
  ) {
    setParts((prev) =>
      prev.map((p) => (p.id === id ? { ...p, [field]: value } : p))
    );
  }

  const meterFillClass =
    sandboxResult.severity === "CRITICAL"
      ? "bg-[#E5484D]"
      : sandboxResult.severity === "MAJOR"
        ? "bg-[#E5A00D]"
        : "bg-[#6B7280]";

  return (
    <div className="space-y-6 text-[#F3F4F6]">
      {/* Header */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between border-b border-[#1F2430] pb-4">
        <div>
          <h1 className="text-xl font-semibold tracking-tight text-[#F3F4F6]">
            Plant 04 / Ontology &amp; Rules
          </h1>
          <p className="mt-1 text-sm text-[#9CA3AF]">
            Configure deterministic severity weights, P&amp;L financial baselines, work-center labor rates, and CTS part parameters.
          </p>
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={loadConfig}
            className="inline-flex items-center gap-1.5 rounded border border-[#1F2430] bg-[#11141B] px-3 py-1.5 text-xs font-medium text-[#9CA3AF] hover:border-[#2A3140] hover:text-[#F3F4F6] transition-colors duration-150"
          >
            <RefreshCw className={`h-3.5 w-3.5 ${loading ? "animate-spin" : ""}`} />
            Reload
          </button>
          <Link
            href="/inspect/workcenter-4"
            className="inline-flex items-center gap-1.5 rounded border border-[#1F2430] bg-[#11141B] px-3 py-1.5 text-xs font-medium text-[#F3F4F6] hover:border-[#2A3140] transition-colors duration-150"
          >
            Shop Floor Form
            <ArrowUpRight className="h-3.5 w-3.5 text-[#6B7280]" />
          </Link>
        </div>
      </div>

      {/* Notifications */}
      {toast && (
        <div className="flex items-center justify-between gap-3 rounded border border-[#30A46C]/40 bg-[#30A46C]/10 px-4 py-2.5 text-xs text-[#F3F4F6]">
          <span className="flex items-center gap-2">
            <CheckCircle2 className="h-3.5 w-3.5 text-[#30A46C] shrink-0" />
            {toast}
          </span>
          <button
            type="button"
            onClick={() => setToast(null)}
            className="text-xs font-medium text-[#9CA3AF] hover:text-[#F3F4F6] shrink-0"
          >
            Dismiss
          </button>
        </div>
      )}

      {error && (
        <div className="flex items-center justify-between gap-3 rounded border border-[#E5484D]/45 bg-[#E5484D]/10 px-4 py-2.5 text-xs text-[#FCA5A5]">
          <span className="flex items-center gap-2">
            <AlertOctagon className="h-3.5 w-3.5 text-[#E5484D] shrink-0" />
            {error}
          </span>
          <button
            type="button"
            onClick={() => setError(null)}
            className="text-xs font-medium text-[#FCA5A5] hover:text-[#F3F4F6] shrink-0"
          >
            Dismiss
          </button>
        </div>
      )}

      {/* ===================================================================== */}
      {/* SEVERITY SCORING RULES TUNER + LIVE RULE TEST SANDBOX                 */}
      {/* ===================================================================== */}
      <section className="grid gap-6 lg:grid-cols-12 items-start">
        {/* Left 7 cols: Unified Hairline Scoring Ledger */}
        <div className="lg:col-span-7 rounded border border-[#1F2430] bg-[#11141B]">
          <div className="flex items-center justify-between gap-3 border-b border-[#1F2430] px-4 py-3">
            <div>
              <h2 className="text-sm font-medium text-[#F3F4F6]">
                Severity Scoring Rules
              </h2>
              <p className="text-xs text-[#6B7280]">
                0–100 deterministic risk thresholds and additive weights
              </p>
            </div>
            <button
              type="button"
              onClick={handleResetRuleDefaults}
              className="inline-flex items-center gap-1.5 rounded border border-[#1F2430] bg-[#0E1117] px-2.5 py-1 text-xs font-medium text-[#9CA3AF] hover:border-[#2A3140] hover:text-[#F3F4F6] transition-colors duration-150"
            >
              <RotateCcw className="h-3 w-3" />
              Defaults
            </button>
          </div>

          <div className="divide-y divide-[#1F2430]">
            {/* Thresholds */}
            <div className="px-4 py-3 flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
              <div className="sm:w-52 shrink-0">
                <p className="text-xs font-medium text-[#F3F4F6]">
                  Critical Threshold
                </p>
                <p className="text-[11px] text-[#6B7280]">
                  Triggers SMS &amp; SAP QM sync
                </p>
              </div>
              <div className="flex flex-1 items-center gap-3">
                <input
                  type="range"
                  aria-label="Critical Threshold"
                  min={45}
                  max={95}
                  value={criticalThreshold}
                  onChange={(e) => {
                    const next = Number(e.target.value);
                    setCriticalThreshold(next);
                    if (majorThreshold >= next - 5) {
                      setMajorThreshold(Math.max(10, next - 10));
                    }
                  }}
                  className="flex-1 accent-[#E5A00D] cursor-pointer"
                />
                <span className="w-16 text-right font-mono-num text-xs font-medium text-[#E5484D]">
                  ≥ {criticalThreshold} pts
                </span>
              </div>
            </div>

            <div className="px-4 py-3 flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
              <div className="sm:w-52 shrink-0">
                <p className="text-xs font-medium text-[#F3F4F6]">
                  Major Threshold
                </p>
                <p className="text-[11px] text-[#6B7280]">
                  Routes to priority MRB queue
                </p>
              </div>
              <div className="flex flex-1 items-center gap-3">
                <input
                  type="range"
                  aria-label="Major Threshold"
                  min={15}
                  max={Math.max(20, criticalThreshold - 5)}
                  value={majorThreshold}
                  onChange={(e) => setMajorThreshold(Number(e.target.value))}
                  className="flex-1 accent-[#E5A00D] cursor-pointer"
                />
                <span className="w-16 text-right font-mono-num text-xs font-medium text-[#E5A00D]">
                  ≥ {majorThreshold} pts
                </span>
              </div>
            </div>

            {/* Escalation Flag Weights */}
            <div className="px-4 py-2 bg-[#0E1117]">
              <p className="font-mono-num text-[10px] uppercase tracking-wider text-[#6B7280]">
                Escalation Flag Multipliers
              </p>
            </div>

            <div className="px-4 py-2.5 flex items-center justify-between gap-4">
              <span className="w-44 shrink-0 text-xs text-[#F3F4F6]">
                CTS Safety Part
              </span>
              <input
                type="range"
                aria-label="CTS Safety Part Weight"
                min={0}
                max={50}
                value={ctsPartWeight}
                onChange={(e) => setCtsPartWeight(Number(e.target.value))}
                className="flex-1 accent-[#E5A00D] cursor-pointer"
              />
              <span className="w-12 text-right font-mono-num text-xs text-[#F3F4F6]">
                +{ctsPartWeight}
              </span>
            </div>

            <div className="px-4 py-2.5 flex items-center justify-between gap-4">
              <span className="w-44 shrink-0 text-xs text-[#F3F4F6]">
                Safety Impact Flag
              </span>
              <input
                type="range"
                aria-label="Safety Impact Weight"
                min={0}
                max={50}
                value={safetyImpactWeight}
                onChange={(e) => setSafetyImpactWeight(Number(e.target.value))}
                className="flex-1 accent-[#E5A00D] cursor-pointer"
              />
              <span className="w-12 text-right font-mono-num text-xs text-[#F3F4F6]">
                +{safetyImpactWeight}
              </span>
            </div>

            <div className="px-4 py-2.5 flex items-center justify-between gap-4">
              <span className="w-44 shrink-0 text-xs text-[#F3F4F6]">
                Production Line Stop
              </span>
              <input
                type="range"
                aria-label="Line Stop Weight"
                min={0}
                max={50}
                value={lineStopWeight}
                onChange={(e) => setLineStopWeight(Number(e.target.value))}
                className="flex-1 accent-[#E5A00D] cursor-pointer"
              />
              <span className="w-12 text-right font-mono-num text-xs text-[#F3F4F6]">
                +{lineStopWeight}
              </span>
            </div>

            {/* Per-Defect-Type Base Weights */}
            <div className="px-4 py-2 bg-[#0E1117] flex items-center justify-between">
              <p className="font-mono-num text-[10px] uppercase tracking-wider text-[#6B7280]">
                Defect Classification Base Weights
              </p>
              <span className="font-mono-num text-[10px] text-[#6B7280]">
                0 – 60 pts
              </span>
            </div>

            {DEFECT_TYPES.map((dt) => {
              const weight = defectWeights[dt.id] ?? dt.basePoints;
              return (
                <div
                  key={dt.id}
                  className="px-4 py-2.5 flex items-center justify-between gap-4"
                >
                  <div className="w-44 shrink-0 truncate">
                    <span className="font-mono-num text-[10px] text-[#6B7280] mr-2">
                      {dt.code}
                    </span>
                    <span className="text-xs text-[#F3F4F6]">{dt.shortLabel}</span>
                  </div>
                  <input
                    type="range"
                    aria-label={`${dt.shortLabel} base weight`}
                    min={0}
                    max={60}
                    value={weight}
                    onChange={(e) =>
                      setDefectWeights((prev) => ({
                        ...prev,
                        [dt.id]: Number(e.target.value),
                      }))
                    }
                    className="flex-1 accent-[#E5A00D] cursor-pointer"
                  />
                  <input
                    type="number"
                    min={0}
                    max={60}
                    aria-label={`${dt.shortLabel} numeric weight`}
                    value={weight}
                    onChange={(e) => {
                      const val = Math.min(
                        60,
                        Math.max(0, Math.round(Number(e.target.value) || 0))
                      );
                      setDefectWeights((prev) => ({ ...prev, [dt.id]: val }));
                    }}
                    className="w-14 rounded border border-[#1F2430] bg-[#0E1117] px-2 py-1 text-right font-mono-num text-xs text-[#F3F4F6] focus:border-[#E5A00D] focus:outline-none"
                  />
                </div>
              );
            })}
          </div>

          <div className="flex items-center justify-end border-t border-[#1F2430] px-4 py-3 bg-[#0E1117]">
            <button
              type="button"
              disabled={savingRules || loading}
              onClick={handleSaveScoringRules}
              className="inline-flex items-center gap-1.5 rounded bg-[#E5A00D] px-4 py-2 text-xs font-semibold text-[#0B0D11] hover:bg-[#F0AD1E] disabled:opacity-50 transition-colors duration-150"
            >
              <Save className="h-3.5 w-3.5" />
              {savingRules ? "Saving Rules…" : "Save Scoring Rules"}
            </button>
          </div>
        </div>

        {/* Right 5 cols: Live Rule Test Sandbox */}
        <div className="lg:col-span-5 rounded border border-[#1F2430] bg-[#11141B] lg:sticky lg:top-20">
          <div className="flex items-center justify-between border-b border-[#1F2430] px-4 py-3">
            <div>
              <h2 className="text-sm font-medium text-[#F3F4F6]">
                Live Rule Test Sandbox
              </h2>
              <p className="text-xs text-[#6B7280]">
                Verify score &amp; tier before persisting changes
              </p>
            </div>
            <SeverityBadge
              severity={sandboxResult.severity}
              score={sandboxResult.score}
              size="sm"
            />
          </div>

          <div className="divide-y divide-[#1F2430]">
            {/* Precision Horizontal Meter */}
            <div className="p-4 space-y-3">
              <div className="flex items-baseline justify-between">
                <span className="font-mono-num text-[11px] uppercase tracking-wider text-[#6B7280]">
                  Simulated Score
                </span>
                <div className="font-mono-num">
                  <span className="text-2xl font-semibold text-[#F3F4F6]">
                    {sandboxResult.score}
                  </span>
                  <span className="text-xs text-[#6B7280]"> / 100</span>
                </div>
              </div>

              <div className="space-y-1.5">
                <div className="relative h-2 w-full rounded-[2px] bg-[#1F2430]">
                  <div
                    className={`h-full rounded-[2px] transition-all duration-150 ${meterFillClass}`}
                    style={{ width: `${Math.min(100, sandboxResult.score)}%` }}
                  />
                  {/* Major Tick */}
                  <div
                    className="absolute -top-1 -bottom-1 w-px bg-[#9CA3AF]"
                    style={{ left: `${majorThreshold}%` }}
                    title={`Major ≥ ${majorThreshold}`}
                  />
                  {/* Critical Tick */}
                  <div
                    className="absolute -top-1 -bottom-1 w-px bg-[#E5484D]"
                    style={{ left: `${criticalThreshold}%` }}
                    title={`Critical ≥ ${criticalThreshold}`}
                  />
                </div>
                <div className="flex items-center justify-between font-mono-num text-[10px] text-[#6B7280]">
                  <span>0</span>
                  <span>MAJOR ≥{majorThreshold}</span>
                  <span className="text-[#E5484D]">CRIT ≥{criticalThreshold}</span>
                  <span>100</span>
                </div>
              </div>

              <p
                className={`text-xs ${
                  sandboxResult.requiresSmsEscalation
                    ? "text-[#E5484D]"
                    : "text-[#9CA3AF]"
                }`}
              >
                {sandboxResult.requiresSmsEscalation
                  ? "Dispatches Twilio SMS escalation & SAP QM webhook."
                  : "Routes to MRB disposition queue without SMS escalation."}
              </p>
            </div>

            {/* Sandbox Input Controls */}
            <div className="p-4 space-y-3">
              <div>
                <label className="block text-[11px] text-[#9CA3AF] mb-1">
                  Sample Defect Mode
                </label>
                <select
                  value={sandboxDefectType}
                  onChange={(e) =>
                    setSandboxDefectType(e.target.value as DefectTypeId)
                  }
                  className="w-full rounded border border-[#1F2430] bg-[#0E1117] px-3 py-2 text-xs text-[#F3F4F6] focus:border-[#E5A00D] focus:outline-none"
                >
                  {DEFECT_TYPES.map((dt) => (
                    <option key={dt.id} value={dt.id}>
                      {dt.code} — {dt.label} (+{defectWeights[dt.id] ?? dt.basePoints})
                    </option>
                  ))}
                </select>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-[11px] text-[#9CA3AF] mb-1">
                    Qty Affected (pcs)
                  </label>
                  <input
                    type="number"
                    min={1}
                    max={500}
                    value={sandboxQty}
                    onChange={(e) =>
                      setSandboxQty(Math.max(1, Number(e.target.value) || 1))
                    }
                    className="w-full rounded border border-[#1F2430] bg-[#0E1117] px-3 py-1.5 font-mono-num text-xs text-[#F3F4F6] focus:border-[#E5A00D] focus:outline-none"
                  />
                </div>
                <div>
                  <label className="block text-[11px] text-[#9CA3AF] mb-1">
                    Unit Material Cost ($)
                  </label>
                  <input
                    type="number"
                    min={1}
                    max={10000}
                    value={sandboxUnitCost}
                    onChange={(e) =>
                      setSandboxUnitCost(Math.max(1, Number(e.target.value) || 1))
                    }
                    className="w-full rounded border border-[#1F2430] bg-[#0E1117] px-3 py-1.5 font-mono-num text-xs text-[#F3F4F6] focus:border-[#E5A00D] focus:outline-none"
                  />
                </div>
              </div>

              {/* Segmented Flag Toggles */}
              <div className="grid grid-cols-3 rounded border border-[#1F2430] divide-x divide-[#1F2430] bg-[#0E1117] overflow-hidden">
                <button
                  type="button"
                  onClick={() => setSandboxCts((v) => !v)}
                  className={`px-2 py-2 text-center text-[11px] transition-colors duration-150 ${
                    sandboxCts
                      ? "bg-[#E5A00D]/15 text-[#E5A00D]"
                      : "text-[#6B7280] hover:text-[#9CA3AF]"
                  }`}
                >
                  <span className="block font-medium">CTS Part</span>
                  <span className="font-mono-num text-[10px]">
                    {sandboxCts ? `+${ctsPartWeight}` : "OFF"}
                  </span>
                </button>
                <button
                  type="button"
                  onClick={() => setSandboxSafety((v) => !v)}
                  className={`px-2 py-2 text-center text-[11px] transition-colors duration-150 ${
                    sandboxSafety
                      ? "bg-[#E5484D]/15 text-[#E5484D]"
                      : "text-[#6B7280] hover:text-[#9CA3AF]"
                  }`}
                >
                  <span className="block font-medium">Safety</span>
                  <span className="font-mono-num text-[10px]">
                    {sandboxSafety ? `+${safetyImpactWeight}` : "OFF"}
                  </span>
                </button>
                <button
                  type="button"
                  onClick={() => setSandboxLineStop((v) => !v)}
                  className={`px-2 py-2 text-center text-[11px] transition-colors duration-150 ${
                    sandboxLineStop
                      ? "bg-[#E5484D]/15 text-[#E5484D]"
                      : "text-[#6B7280] hover:text-[#9CA3AF]"
                  }`}
                >
                  <span className="block font-medium">Line Stop</span>
                  <span className="font-mono-num text-[10px]">
                    {sandboxLineStop ? `+${lineStopWeight}` : "OFF"}
                  </span>
                </button>
              </div>
            </div>

            {/* Flat Hairline Rule Trace */}
            <div>
              <div className="px-4 py-2 bg-[#0E1117]">
                <span className="font-mono-num text-[10px] uppercase tracking-wider text-[#6B7280]">
                  Rule Trace
                </span>
              </div>
              <div className="divide-y divide-[#1F2430]">
                {sandboxResult.factors.map((f, idx) => (
                  <div
                    key={idx}
                    className="flex items-center justify-between gap-2 px-4 py-2 text-xs"
                  >
                    <div className="min-w-0 truncate">
                      <span className="text-[#F3F4F6]">{f.label}</span>
                      <span className="ml-2 text-[11px] text-[#6B7280]">
                        {f.detail}
                      </span>
                    </div>
                    <span className="font-mono-num text-xs text-[#E5A00D] shrink-0">
                      +{f.points}
                    </span>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* ===================================================================== */}
      {/* PLANT P&L FINANCIAL BASELINES                                         */}
      {/* ===================================================================== */}
      <section className="rounded border border-[#1F2430] bg-[#11141B]">
        <div className="flex items-center justify-between border-b border-[#1F2430] px-4 py-3">
          <div>
            <h2 className="text-sm font-medium text-[#F3F4F6]">
              Plant P&amp;L Financial Baselines &amp; ERP Endpoint
            </h2>
            <p className="text-xs text-[#6B7280]">
              Drives executive gross-margin erosion calculations and outbound SAP QM webhook routing
            </p>
          </div>
        </div>

        <form onSubmit={handleSaveFinancials} className="divide-y divide-[#1F2430]">
          <div className="grid gap-4 p-4 md:grid-cols-2 lg:grid-cols-4">
            <div className="lg:col-span-2">
              <label className="block text-[11px] text-[#9CA3AF] mb-1.5">
                Plant Name
              </label>
              <input
                type="text"
                required
                value={plantName}
                onChange={(e) => setPlantName(e.target.value)}
                className="w-full rounded border border-[#1F2430] bg-[#0E1117] px-3 py-2 text-xs text-[#F3F4F6] focus:border-[#E5A00D] focus:outline-none"
              />
            </div>

            <div>
              <label className="block text-[11px] text-[#9CA3AF] mb-1.5">
                Monthly Plant Revenue ($)
              </label>
              <input
                type="number"
                required
                min={10000}
                step={10000}
                value={monthlyRevenue}
                onChange={(e) =>
                  setMonthlyRevenue(Math.max(0, Number(e.target.value) || 0))
                }
                className="w-full rounded border border-[#1F2430] bg-[#0E1117] px-3 py-2 font-mono-num text-xs text-[#F3F4F6] focus:border-[#E5A00D] focus:outline-none"
              />
            </div>

            <div>
              <label className="block text-[11px] text-[#9CA3AF] mb-1.5">
                Standard COGS Ratio (%)
              </label>
              <div className="relative">
                <input
                  type="number"
                  required
                  min={5}
                  max={95}
                  step={0.5}
                  value={standardCogsPct}
                  onChange={(e) =>
                    setStandardCogsPct(
                      Math.min(95, Math.max(5, Number(e.target.value) || 5))
                    )
                  }
                  className="w-full rounded border border-[#1F2430] bg-[#0E1117] px-3 py-2 pr-7 font-mono-num text-xs text-[#F3F4F6] focus:border-[#E5A00D] focus:outline-none"
                />
                <span className="pointer-events-none absolute right-2.5 top-1/2 -translate-y-1/2 font-mono-num text-xs text-[#6B7280]">
                  %
                </span>
              </div>
            </div>
          </div>

          <div className="grid lg:grid-cols-12 divide-y lg:divide-y-0 lg:divide-x divide-[#1F2430]">
            <div className="lg:col-span-7 p-4">
              <label className="block text-[11px] text-[#9CA3AF] mb-1.5">
                Outbound SAP ERP QM Webhook URL
              </label>
              <input
                type="url"
                required
                value={erpWebhookUrl}
                onChange={(e) => setErpWebhookUrl(e.target.value)}
                className="w-full rounded border border-[#1F2430] bg-[#0E1117] px-3 py-2 font-mono-num text-xs text-[#9CA3AF] focus:border-[#E5A00D] focus:text-[#F3F4F6] focus:outline-none"
              />
            </div>

            <div className="lg:col-span-5 grid grid-cols-2 divide-x divide-[#1F2430]">
              <div className="p-4 flex flex-col justify-center">
                <p className="font-mono-num text-[10px] uppercase tracking-wider text-[#6B7280]">
                  Baseline COGS / mo
                </p>
                <p className="mt-1 font-mono-num text-base font-medium text-[#F3F4F6]">
                  {formatCurrency(computedMonthlyCogs, true)}
                </p>
              </div>
              <div className="p-4 flex flex-col justify-center">
                <p className="font-mono-num text-[10px] uppercase tracking-wider text-[#6B7280]">
                  Target Gross Margin
                </p>
                <p className="mt-1 font-mono-num text-base font-medium text-[#30A46C]">
                  {formatCurrency(computedGrossMargin, true)}{" "}
                  <span className="text-xs text-[#6B7280]">
                    ({(100 - standardCogsPct).toFixed(1)}%)
                  </span>
                </p>
              </div>
            </div>
          </div>

          <div className="flex items-center justify-end px-4 py-3 bg-[#0E1117]">
            <button
              type="submit"
              disabled={savingFinancials || loading}
              className="inline-flex items-center gap-1.5 rounded border border-[#2A3140] bg-[#11141B] px-4 py-2 text-xs font-medium text-[#F3F4F6] hover:border-[#E5A00D] hover:text-[#E5A00D] disabled:opacity-50 transition-colors duration-150"
            >
              <Save className="h-3.5 w-3.5" />
              {savingFinancials ? "Saving Baselines…" : "Save Financial Baselines"}
            </button>
          </div>
        </form>
      </section>

      {/* ===================================================================== */}
      {/* WORK CENTER & PART ONTOLOGY TABLES                                    */}
      {/* ===================================================================== */}
      <section className="space-y-6">
        {/* Work Center Ontology Table */}
        <div className="rounded border border-[#1F2430] bg-[#11141B] overflow-hidden">
          <div className="flex items-center justify-between border-b border-[#1F2430] px-4 py-3">
            <div>
              <h2 className="text-sm font-medium text-[#F3F4F6]">
                Work Center Ontology
              </h2>
              <p className="text-xs text-[#6B7280]">
                Burdened labor rates ($/hr) and Shift Lead SMS paging numbers
              </p>
            </div>
            <span className="font-mono-num text-xs text-[#6B7280]">
              {workCenters.length} stations
            </span>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="border-b border-[#1F2430] bg-[#0E1117] font-mono-num text-[10px] uppercase tracking-wider text-[#6B7280]">
                <tr>
                  <th className="px-4 py-2.5 font-medium">Station</th>
                  <th className="px-4 py-2.5 font-medium">Department</th>
                  <th className="px-4 py-2.5 font-medium">Shift Lead</th>
                  <th className="px-4 py-2.5 font-medium">Hourly Rate ($/hr)</th>
                  <th className="px-4 py-2.5 font-medium">SMS Phone</th>
                  <th className="px-4 py-2.5 font-medium text-right">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#1F2430]">
                {workCenters.map((wc) => {
                  const isSaving = savingRowId === wc.id;
                  const isSaved = savedRowId === wc.id;
                  return (
                    <tr
                      key={wc.id}
                      className="hover:bg-[#151922] transition-colors duration-150"
                    >
                      <td className="px-4 py-2.5">
                        <span className="rounded-[3px] border border-[#2A3140] bg-[#0E1117] px-1.5 py-0.5 font-mono-num text-[10px] text-[#F3F4F6] mr-2">
                          {wc.code}
                        </span>
                        <span className="text-[#F3F4F6]">{wc.name}</span>
                      </td>
                      <td className="px-4 py-2.5 text-[#9CA3AF]">{wc.department}</td>
                      <td className="px-4 py-2.5 text-[#9CA3AF]">{wc.shiftLeadName}</td>
                      <td className="px-4 py-2.5">
                        <input
                          type="number"
                          min={10}
                          max={1000}
                          step={1}
                          aria-label={`${wc.code} hourly labor rate`}
                          value={wc.hourlyLaborRate}
                          onChange={(e) =>
                            updateWorkCenterField(
                              wc.id,
                              "hourlyLaborRate",
                              Number(e.target.value)
                            )
                          }
                          className="w-24 rounded border border-[#1F2430] bg-[#0E1117] px-2.5 py-1 font-mono-num text-xs text-[#F3F4F6] focus:border-[#E5A00D] focus:outline-none"
                        />
                      </td>
                      <td className="px-4 py-2.5">
                        <input
                          type="text"
                          aria-label={`${wc.code} shift lead phone`}
                          value={wc.shiftLeadPhone}
                          onChange={(e) =>
                            updateWorkCenterField(
                              wc.id,
                              "shiftLeadPhone",
                              e.target.value
                            )
                          }
                          className="w-36 rounded border border-[#1F2430] bg-[#0E1117] px-2.5 py-1 font-mono-num text-xs text-[#F3F4F6] focus:border-[#E5A00D] focus:outline-none"
                        />
                      </td>
                      <td className="px-4 py-2.5 text-right">
                        <button
                          type="button"
                          disabled={isSaving}
                          onClick={() => handleSaveWorkCenter(wc)}
                          className={`inline-flex items-center gap-1 rounded border px-2.5 py-1 text-xs font-medium transition-colors duration-150 disabled:opacity-50 ${
                            isSaved
                              ? "border-[#30A46C]/45 bg-[#30A46C]/10 text-[#30A46C]"
                              : "border-[#2A3140] bg-[#0E1117] text-[#F3F4F6] hover:border-[#E5A00D] hover:text-[#E5A00D]"
                          }`}
                        >
                          {isSaved ? (
                            <>
                              <Check className="h-3 w-3" />
                              Saved
                            </>
                          ) : isSaving ? (
                            "Saving…"
                          ) : (
                            "Save"
                          )}
                        </button>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>

        {/* Part Master Ontology Table */}
        <div className="rounded border border-[#1F2430] bg-[#11141B] overflow-hidden">
          <div className="flex items-center justify-between border-b border-[#1F2430] px-4 py-3">
            <div>
              <h2 className="text-sm font-medium text-[#F3F4F6]">
                Part Master &amp; CTS Ontology
              </h2>
              <p className="text-xs text-[#6B7280]">
                Unit material write-off cost, standard rework time, and Critical-to-Safety flags
              </p>
            </div>
            <span className="font-mono-num text-xs text-[#6B7280]">
              {parts.length} SKUs
            </span>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="border-b border-[#1F2430] bg-[#0E1117] font-mono-num text-[10px] uppercase tracking-wider text-[#6B7280]">
                <tr>
                  <th className="px-4 py-2.5 font-medium">Part Number &amp; Name</th>
                  <th className="px-4 py-2.5 font-medium">Customer</th>
                  <th className="px-4 py-2.5 font-medium">Unit Cost ($)</th>
                  <th className="px-4 py-2.5 font-medium">Std Rework (min)</th>
                  <th className="px-4 py-2.5 font-medium">CTS Flag</th>
                  <th className="px-4 py-2.5 font-medium text-right">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#1F2430]">
                {parts.map((part) => {
                  const isSaving = savingRowId === part.id;
                  const isSaved = savedRowId === part.id;
                  return (
                    <tr
                      key={part.id}
                      className="hover:bg-[#151922] transition-colors duration-150"
                    >
                      <td className="px-4 py-2.5">
                        <p className="font-mono-num font-medium text-[#F3F4F6]">
                          {part.partNumber}
                        </p>
                        <p className="text-[11px] text-[#6B7280]">{part.name}</p>
                      </td>
                      <td className="px-4 py-2.5 text-[#9CA3AF]">{part.customer}</td>
                      <td className="px-4 py-2.5">
                        <input
                          type="number"
                          min={0.01}
                          max={100000}
                          step={0.5}
                          aria-label={`${part.partNumber} unit material cost`}
                          value={part.unitMaterialCost}
                          onChange={(e) =>
                            updatePartField(
                              part.id,
                              "unitMaterialCost",
                              Number(e.target.value)
                            )
                          }
                          className="w-24 rounded border border-[#1F2430] bg-[#0E1117] px-2.5 py-1 font-mono-num text-xs text-[#F3F4F6] focus:border-[#E5A00D] focus:outline-none"
                        />
                      </td>
                      <td className="px-4 py-2.5">
                        <input
                          type="number"
                          min={0}
                          max={2000}
                          step={5}
                          aria-label={`${part.partNumber} standard rework minutes`}
                          value={part.standardReworkMinutes}
                          onChange={(e) =>
                            updatePartField(
                              part.id,
                              "standardReworkMinutes",
                              Number(e.target.value)
                            )
                          }
                          className="w-20 rounded border border-[#1F2430] bg-[#0E1117] px-2.5 py-1 font-mono-num text-xs text-[#F3F4F6] focus:border-[#E5A00D] focus:outline-none"
                        />
                      </td>
                      <td className="px-4 py-2.5">
                        <button
                          type="button"
                          onClick={() =>
                            updatePartField(
                              part.id,
                              "criticalToSafety",
                              !part.criticalToSafety
                            )
                          }
                          className={`rounded-[3px] border px-2 py-0.5 font-mono-num text-[10px] uppercase tracking-wider transition-colors duration-150 ${
                            part.criticalToSafety
                              ? "border-[#E5484D]/50 bg-[#E5484D]/12 text-[#E5484D]"
                              : "border-[#1F2430] bg-[#0E1117] text-[#6B7280] hover:text-[#9CA3AF]"
                          }`}
                        >
                          {part.criticalToSafety ? "CTS" : "STD"}
                        </button>
                      </td>
                      <td className="px-4 py-2.5 text-right">
                        <button
                          type="button"
                          disabled={isSaving}
                          onClick={() => handleSavePart(part)}
                          className={`inline-flex items-center gap-1 rounded border px-2.5 py-1 text-xs font-medium transition-colors duration-150 disabled:opacity-50 ${
                            isSaved
                              ? "border-[#30A46C]/45 bg-[#30A46C]/10 text-[#30A46C]"
                              : "border-[#2A3140] bg-[#0E1117] text-[#F3F4F6] hover:border-[#E5A00D] hover:text-[#E5A00D]"
                          }`}
                        >
                          {isSaved ? (
                            <>
                              <Check className="h-3 w-3" />
                              Saved
                            </>
                          ) : isSaving ? (
                            "Saving…"
                          ) : (
                            "Save"
                          )}
                        </button>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      </section>
    </div>
  );
}
