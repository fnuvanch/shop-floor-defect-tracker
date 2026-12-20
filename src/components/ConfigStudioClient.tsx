"use client";

import React, { useCallback, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import {
  Sliders,
  FlaskConical,
  DollarSign,
  Factory,
  Package,
  Save,
  RotateCcw,
  CheckCircle2,
  AlertOctagon,
  BellRing,
  RefreshCw,
  ShieldAlert,
  Webhook,
  ArrowUpRight,
  Check,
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

  // Section A: Severity Rules State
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

  // Section A Sandbox State
  const [sandboxDefectType, setSandboxDefectType] =
    useState<DefectTypeId>("DIMENSIONAL");
  const [sandboxQty, setSandboxQty] = useState<number>(4);
  const [sandboxUnitCost, setSandboxUnitCost] = useState<number>(215);
  const [sandboxCts, setSandboxCts] = useState<boolean>(true);
  const [sandboxSafety, setSandboxSafety] = useState<boolean>(false);
  const [sandboxLineStop, setSandboxLineStop] = useState<boolean>(true);

  // Section B: Plant P&L Financial Baselines
  const [plantName, setPlantName] = useState<string>(
    "Plant 04 — Precision Manufacturing"
  );
  const [monthlyRevenue, setMonthlyRevenue] = useState<number>(1850000);
  const [standardCogsPct, setStandardCogsPct] = useState<number>(64);
  const [erpWebhookUrl, setErpWebhookUrl] = useState<string>(
    "https://erp.plant04.internal/sap/opu/odata/sap/API_QUALITY_NOTIFICATION"
  );
  const [savingFinancials, setSavingFinancials] = useState<boolean>(false);

  // Section C: Ontology Tables
  const [workCenters, setWorkCenters] = useState<WorkCenterOntologyRow[]>([]);
  const [parts, setParts] = useState<PartOntologyRow[]>([]);
  const [savingRowId, setSavingRowId] = useState<string | null>(null);
  const [savedRowId, setSavedRowId] = useState<string | null>(null);

  const showToast = useCallback((message: string) => {
    setToast(message);
  }, []);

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
    () => monthlyRevenue * (Math.min(100, Math.max(0, standardCogsPct)) / 100),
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
    showToast("Severity rules reset to factory defaults (click Save Scoring Rules to persist).");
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
      showToast(
        `Severity engine rules persisted (Critical ≥ ${criticalThreshold}, Major ≥ ${Math.max(5, safeMajor)}). Live on Shop Floor & API.`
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
      showToast(
        `Plant P&L baselines saved (${formatCurrency(monthlyRevenue, true)}/mo rev, ${standardCogsPct.toFixed(1)}% COGS).`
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
      showToast(
        `Saved ${wc.code} (${wc.name}): ${formatCurrency(wc.hourlyLaborRate)}/hr, SMS lead ${wc.shiftLeadPhone}.`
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
      showToast(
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

  return (
    <div className="space-y-6 text-slate-100">
      {/* Header */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <p className="text-[11px] font-bold uppercase tracking-[0.16em] text-amber-400">
            Zero-Code Customer Deployment Studio
          </p>
          <h1 className="mt-1 text-2xl font-bold tracking-tight text-white">
            Plant Ontology &amp; Rules Engine Studio
          </h1>
          <p className="mt-1 text-sm text-slate-400">
            Tune deterministic severity thresholds, defect risk weights, P&amp;L cost baselines, and work-center/part ontology tables without a code deploy.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={loadConfig}
            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-800 bg-[#0E1524] px-3 py-2 text-xs font-semibold text-slate-200 hover:border-slate-700 hover:text-white transition-colors"
          >
            <RefreshCw className={`h-3.5 w-3.5 ${loading ? "animate-spin" : ""}`} />
            Reload
          </button>
          <Link
            href="/inspect/workcenter-4"
            className="inline-flex items-center gap-1.5 rounded-lg border border-amber-500/35 bg-amber-500/10 px-3.5 py-2 text-xs font-semibold text-amber-300 hover:bg-amber-500/20 transition-colors"
          >
            Test on Shop Floor
            <ArrowUpRight className="h-3.5 w-3.5" />
          </Link>
        </div>
      </div>

      {/* Notifications */}
      {toast && (
        <div className="flex items-center justify-between gap-3 rounded-xl border border-emerald-500/40 bg-emerald-500/10 px-4 py-3 text-sm font-medium text-emerald-200">
          <span className="flex items-center gap-2">
            <CheckCircle2 className="h-4 w-4 text-emerald-400 shrink-0" />
            {toast}
          </span>
          <button
            type="button"
            onClick={() => setToast(null)}
            className="text-xs font-bold text-emerald-300 hover:text-emerald-100 shrink-0"
          >
            Dismiss
          </button>
        </div>
      )}

      {error && (
        <div className="flex items-center justify-between gap-3 rounded-xl border border-rose-500/40 bg-rose-500/15 px-4 py-3 text-sm font-medium text-rose-200">
          <span className="flex items-center gap-2">
            <AlertOctagon className="h-4 w-4 text-rose-400 shrink-0" />
            {error}
          </span>
          <button
            type="button"
            onClick={() => setError(null)}
            className="text-xs font-bold text-rose-300 hover:text-rose-100 shrink-0"
          >
            Dismiss
          </button>
        </div>
      )}

      {/* ===================================================================== */}
      {/* SECTION A: SEVERITY SCORING RULES TUNER + LIVE RULE TEST SANDBOX      */}
      {/* ===================================================================== */}
      <section className="grid gap-6 lg:grid-cols-12 items-start">
        {/* Left 7 cols: Rules Tuner */}
        <div className="lg:col-span-7 rounded-2xl border border-slate-800 bg-[#0E1524] overflow-hidden">
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-800 bg-[#070B14]/80 px-5 py-4">
            <div className="flex items-center gap-2.5">
              <div className="flex h-8 w-8 items-center justify-center rounded-lg border border-amber-500/35 bg-amber-500/15 text-amber-400">
                <Sliders className="h-4 w-4" />
              </div>
              <div>
                <h2 className="text-sm font-bold text-white">
                  Section A • Severity Scoring Rules Tuner
                </h2>
                <p className="text-xs text-slate-400">
                  Deterministic 0–100 risk matrix powering SMS escalation &amp; MRB prioritization
                </p>
              </div>
            </div>

            <button
              type="button"
              onClick={handleResetRuleDefaults}
              className="inline-flex items-center gap-1.5 rounded-lg border border-slate-700 bg-[#0E1524] px-2.5 py-1.5 text-xs font-semibold text-slate-300 hover:border-slate-600 hover:text-white transition-colors"
            >
              <RotateCcw className="h-3.5 w-3.5" />
              Defaults
            </button>
          </div>

          <div className="p-5 space-y-6">
            {/* Tier Thresholds */}
            <div className="grid gap-4 sm:grid-cols-2">
              <div className="rounded-xl border border-rose-500/30 bg-[#070B14] p-4 space-y-2.5">
                <div className="flex items-center justify-between">
                  <label className="text-xs font-bold uppercase tracking-wider text-rose-300">
                    Critical Threshold
                  </label>
                  <span className="rounded border border-rose-500/40 bg-rose-500/15 px-2 py-0.5 font-mono-num text-xs font-bold text-rose-300">
                    ≥ {criticalThreshold} pts
                  </span>
                </div>
                <input
                  type="range"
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
                  className="w-full accent-rose-500 cursor-pointer"
                />
                <p className="text-[11px] text-slate-400">
                  Scores at or above this threshold automatically trigger Twilio SMS &amp; SAP QM webhooks.
                </p>
              </div>

              <div className="rounded-xl border border-amber-500/30 bg-[#070B14] p-4 space-y-2.5">
                <div className="flex items-center justify-between">
                  <label className="text-xs font-bold uppercase tracking-wider text-amber-300">
                    Major Threshold
                  </label>
                  <span className="rounded border border-amber-500/40 bg-amber-500/15 px-2 py-0.5 font-mono-num text-xs font-bold text-amber-300">
                    ≥ {majorThreshold} pts
                  </span>
                </div>
                <input
                  type="range"
                  min={15}
                  max={Math.max(20, criticalThreshold - 5)}
                  value={majorThreshold}
                  onChange={(e) => setMajorThreshold(Number(e.target.value))}
                  className="w-full accent-amber-400 cursor-pointer"
                />
                <p className="text-[11px] text-slate-400">
                  Scores between {majorThreshold} and {criticalThreshold - 1} route to priority MRB review.
                </p>
              </div>
            </div>

            {/* Escalation Multiplier Weights */}
            <div className="space-y-3">
              <h3 className="text-xs font-bold uppercase tracking-wider text-slate-400">
                Escalation Flag Weights
              </h3>
              <div className="grid gap-3 sm:grid-cols-3">
                <div className="rounded-xl border border-slate-800 bg-[#070B14] p-3.5 space-y-2">
                  <div className="flex items-center justify-between text-xs">
                    <span className="font-semibold text-slate-200">CTS Safety Part</span>
                    <span className="font-mono-num font-bold text-amber-300">
                      +{ctsPartWeight}
                    </span>
                  </div>
                  <input
                    type="range"
                    min={0}
                    max={50}
                    value={ctsPartWeight}
                    onChange={(e) => setCtsPartWeight(Number(e.target.value))}
                    className="w-full accent-amber-400 cursor-pointer"
                  />
                </div>

                <div className="rounded-xl border border-slate-800 bg-[#070B14] p-3.5 space-y-2">
                  <div className="flex items-center justify-between text-xs">
                    <span className="font-semibold text-slate-200">Safety Impact</span>
                    <span className="font-mono-num font-bold text-rose-300">
                      +{safetyImpactWeight}
                    </span>
                  </div>
                  <input
                    type="range"
                    min={0}
                    max={50}
                    value={safetyImpactWeight}
                    onChange={(e) => setSafetyImpactWeight(Number(e.target.value))}
                    className="w-full accent-rose-500 cursor-pointer"
                  />
                </div>

                <div className="rounded-xl border border-slate-800 bg-[#070B14] p-3.5 space-y-2">
                  <div className="flex items-center justify-between text-xs">
                    <span className="font-semibold text-slate-200">Line Stop</span>
                    <span className="font-mono-num font-bold text-sky-300">
                      +{lineStopWeight}
                    </span>
                  </div>
                  <input
                    type="range"
                    min={0}
                    max={50}
                    value={lineStopWeight}
                    onChange={(e) => setLineStopWeight(Number(e.target.value))}
                    className="w-full accent-sky-400 cursor-pointer"
                  />
                </div>
              </div>
            </div>

            {/* Per-Defect-Type Base Weights */}
            <div className="space-y-3">
              <div className="flex items-center justify-between">
                <h3 className="text-xs font-bold uppercase tracking-wider text-slate-400">
                  Defect Classification Base Weights (defectWeightsJson)
                </h3>
                <span className="font-mono-num text-[11px] text-slate-500">
                  0 – 60 pts
                </span>
              </div>
              <div className="grid gap-2.5 sm:grid-cols-2">
                {DEFECT_TYPES.map((dt) => {
                  const weight = defectWeights[dt.id] ?? dt.basePoints;
                  return (
                    <div
                      key={dt.id}
                      className="rounded-xl border border-slate-800 bg-[#070B14] px-3.5 py-2.5 space-y-1.5"
                    >
                      <div className="flex items-center justify-between gap-2">
                        <div className="min-w-0">
                          <span className="font-mono-num text-[10px] font-bold text-slate-500 mr-1.5">
                            {dt.code}
                          </span>
                          <span className="text-xs font-semibold text-slate-200 truncate">
                            {dt.shortLabel}
                          </span>
                        </div>
                        <input
                          type="number"
                          min={0}
                          max={60}
                          value={weight}
                          onChange={(e) => {
                            const val = Math.min(
                              60,
                              Math.max(0, Math.round(Number(e.target.value) || 0))
                            );
                            setDefectWeights((prev) => ({ ...prev, [dt.id]: val }));
                          }}
                          className="w-14 rounded-md border border-slate-700 bg-[#0E1524] px-2 py-0.5 text-right font-mono-num text-xs font-bold text-amber-300 focus:border-amber-500/60 focus:outline-none"
                        />
                      </div>
                      <input
                        type="range"
                        min={0}
                        max={60}
                        value={weight}
                        onChange={(e) =>
                          setDefectWeights((prev) => ({
                            ...prev,
                            [dt.id]: Number(e.target.value),
                          }))
                        }
                        className="w-full accent-sky-400 cursor-pointer"
                      />
                    </div>
                  );
                })}
              </div>
            </div>

            <div className="flex items-center justify-end pt-2 border-t border-slate-800">
              <button
                type="button"
                disabled={savingRules || loading}
                onClick={handleSaveScoringRules}
                className="inline-flex items-center gap-2 rounded-xl bg-amber-500 px-5 py-2.5 text-xs font-bold text-slate-950 hover:bg-amber-400 disabled:opacity-50 transition-colors"
              >
                <Save className="h-4 w-4" />
                {savingRules ? "Saving Rules…" : "Save Scoring Rules"}
              </button>
            </div>
          </div>
        </div>

        {/* Right 5 cols: Live Rule Test Sandbox */}
        <div className="lg:col-span-5 rounded-2xl border border-sky-500/30 bg-[#0E1524] overflow-hidden lg:sticky lg:top-20">
          <div className="flex items-center justify-between border-b border-slate-800 bg-[#070B14]/80 px-5 py-4">
            <div className="flex items-center gap-2.5">
              <div className="flex h-8 w-8 items-center justify-center rounded-lg border border-sky-500/40 bg-sky-500/15 text-sky-400">
                <FlaskConical className="h-4 w-4" />
              </div>
              <div>
                <h2 className="text-sm font-bold text-white">
                  Live Rule Test Sandbox
                </h2>
                <p className="text-xs text-slate-400">
                  Simulate score &amp; tier before saving rules
                </p>
              </div>
            </div>
            <span className="rounded-full border border-emerald-500/35 bg-emerald-500/15 px-2 py-0.5 font-mono-num text-[10px] font-bold uppercase text-emerald-300">
              LIVE PREVIEW
            </span>
          </div>

          <div className="p-5 space-y-4">
            {/* Simulated Score Display */}
            <div className="rounded-xl border border-slate-800 bg-[#070B14] p-4 space-y-3">
              <div className="flex items-center justify-between gap-2">
                <div>
                  <p className="text-[11px] font-semibold uppercase tracking-wider text-slate-400">
                    Simulated Output
                  </p>
                  <p className="mt-0.5 font-mono-num text-3xl font-bold text-white">
                    {sandboxResult.score}
                    <span className="text-sm font-normal text-slate-500"> / 100</span>
                  </p>
                </div>
                <SeverityBadge
                  severity={sandboxResult.severity}
                  score={sandboxResult.score}
                  size="md"
                />
              </div>

              {/* 0-100 Score Bar with Threshold Markers */}
              <div className="space-y-1.5">
                <div className="relative h-3 w-full rounded-full bg-slate-900 border border-slate-800 overflow-hidden">
                  <div
                    className={`h-full transition-all duration-150 ${
                      sandboxResult.severity === "CRITICAL"
                        ? "bg-rose-500"
                        : sandboxResult.severity === "MAJOR"
                          ? "bg-amber-400"
                          : "bg-sky-400"
                    }`}
                    style={{ width: `${Math.min(100, sandboxResult.score)}%` }}
                  />
                  {/* Major Marker */}
                  <div
                    className="absolute top-0 bottom-0 w-0.5 bg-amber-300"
                    style={{ left: `${majorThreshold}%` }}
                    title={`Major threshold (${majorThreshold})`}
                  />
                  {/* Critical Marker */}
                  <div
                    className="absolute top-0 bottom-0 w-0.5 bg-rose-300"
                    style={{ left: `${criticalThreshold}%` }}
                    title={`Critical threshold (${criticalThreshold})`}
                  />
                </div>
                <div className="flex items-center justify-between font-mono-num text-[10px] text-slate-500">
                  <span>0 MINOR</span>
                  <span className="text-amber-300">MAJOR ≥{majorThreshold}</span>
                  <span className="text-rose-300">CRIT ≥{criticalThreshold}</span>
                  <span>100</span>
                </div>
              </div>

              {sandboxResult.requiresSmsEscalation ? (
                <div className="flex items-center gap-2 rounded-lg border border-rose-500/40 bg-rose-500/15 px-3 py-2 text-xs font-semibold text-rose-200">
                  <BellRing className="h-3.5 w-3.5 text-rose-400 shrink-0" />
                  Triggers immediate Twilio SMS &amp; SAP QM escalation
                </div>
              ) : (
                <div className="rounded-lg border border-slate-800 bg-[#0E1524] px-3 py-2 text-xs text-slate-400">
                  Routes to standard MRB disposition queue (no SMS page).
                </div>
              )}
            </div>

            {/* Sandbox Controls */}
            <div className="space-y-3">
              <div>
                <label className="block text-[11px] font-semibold uppercase tracking-wider text-slate-400 mb-1">
                  Sample Defect Mode
                </label>
                <select
                  value={sandboxDefectType}
                  onChange={(e) =>
                    setSandboxDefectType(e.target.value as DefectTypeId)
                  }
                  className="w-full rounded-lg border border-slate-800 bg-[#070B14] px-3 py-2 text-xs font-semibold text-slate-100 focus:border-sky-500/60 focus:outline-none"
                >
                  {DEFECT_TYPES.map((dt) => (
                    <option key={dt.id} value={dt.id} className="bg-[#0E1524]">
                      {dt.code} — {dt.label} (+{defectWeights[dt.id] ?? dt.basePoints})
                    </option>
                  ))}
                </select>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-[11px] font-semibold uppercase tracking-wider text-slate-400 mb-1">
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
                    className="w-full rounded-lg border border-slate-800 bg-[#070B14] px-3 py-2 font-mono-num text-xs font-bold text-slate-100 focus:border-sky-500/60 focus:outline-none"
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-semibold uppercase tracking-wider text-slate-400 mb-1">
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
                    className="w-full rounded-lg border border-slate-800 bg-[#070B14] px-3 py-2 font-mono-num text-xs font-bold text-slate-100 focus:border-sky-500/60 focus:outline-none"
                  />
                </div>
              </div>

              <div className="grid grid-cols-3 gap-2">
                <button
                  type="button"
                  onClick={() => setSandboxCts((v) => !v)}
                  className={`rounded-lg border px-2.5 py-2 text-center text-[11px] font-bold transition-colors ${
                    sandboxCts
                      ? "border-amber-500/60 bg-amber-500/15 text-amber-300"
                      : "border-slate-800 bg-[#070B14] text-slate-500 hover:text-slate-300"
                  }`}
                >
                  CTS Part
                  <span className="block font-mono-num text-[10px]">
                    {sandboxCts ? `+${ctsPartWeight}` : "OFF"}
                  </span>
                </button>
                <button
                  type="button"
                  onClick={() => setSandboxSafety((v) => !v)}
                  className={`rounded-lg border px-2.5 py-2 text-center text-[11px] font-bold transition-colors ${
                    sandboxSafety
                      ? "border-rose-500/60 bg-rose-500/15 text-rose-300"
                      : "border-slate-800 bg-[#070B14] text-slate-500 hover:text-slate-300"
                  }`}
                >
                  Safety Flag
                  <span className="block font-mono-num text-[10px]">
                    {sandboxSafety ? `+${safetyImpactWeight}` : "OFF"}
                  </span>
                </button>
                <button
                  type="button"
                  onClick={() => setSandboxLineStop((v) => !v)}
                  className={`rounded-lg border px-2.5 py-2 text-center text-[11px] font-bold transition-colors ${
                    sandboxLineStop
                      ? "border-sky-500/60 bg-sky-500/15 text-sky-300"
                      : "border-slate-800 bg-[#070B14] text-slate-500 hover:text-slate-300"
                  }`}
                >
                  Line Stop
                  <span className="block font-mono-num text-[10px]">
                    {sandboxLineStop ? `+${lineStopWeight}` : "OFF"}
                  </span>
                </button>
              </div>
            </div>

            {/* Sandbox Factor Breakdown */}
            <div className="rounded-xl border border-slate-800 bg-[#070B14] p-3.5 space-y-2">
              <p className="text-[10px] font-bold uppercase tracking-wider text-slate-400">
                Simulated Rule Trace
              </p>
              <div className="space-y-1.5">
                {sandboxResult.factors.map((f, idx) => (
                  <div
                    key={idx}
                    className="flex items-center justify-between gap-2 text-xs border-b border-slate-800/70 pb-1.5 last:border-0 last:pb-0"
                  >
                    <div className="min-w-0">
                      <span className="font-semibold text-slate-200">{f.label}</span>
                      <span className="ml-1.5 text-[11px] text-slate-500">
                        {f.detail}
                      </span>
                    </div>
                    <span className="font-mono-num font-bold text-amber-300 shrink-0">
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
      {/* SECTION B: PLANT P&L FINANCIAL BASELINES                              */}
      {/* ===================================================================== */}
      <section className="rounded-2xl border border-slate-800 bg-[#0E1524] overflow-hidden">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-800 bg-[#070B14]/80 px-5 py-4">
          <div className="flex items-center gap-2.5">
            <div className="flex h-8 w-8 items-center justify-center rounded-lg border border-emerald-500/35 bg-emerald-500/15 text-emerald-400">
              <DollarSign className="h-4 w-4" />
            </div>
            <div>
              <h2 className="text-sm font-bold text-white">
                Section B • Plant P&amp;L Financial Baselines &amp; ERP Integration
              </h2>
              <p className="text-xs text-slate-400">
                Calibrates the Executive CoQ P&amp;L margin erosion statement and outbound SAP QM webhook endpoint
              </p>
            </div>
          </div>
        </div>

        <form onSubmit={handleSaveFinancials} className="p-5 space-y-5">
          <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-4">
            <div className="lg:col-span-2">
              <label className="block text-xs font-semibold text-slate-300 mb-1.5">
                Plant Name
              </label>
              <input
                type="text"
                required
                value={plantName}
                onChange={(e) => setPlantName(e.target.value)}
                className="w-full rounded-lg border border-slate-800 bg-[#070B14] px-3 py-2.5 text-xs font-medium text-slate-100 focus:border-emerald-500/60 focus:outline-none"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-300 mb-1.5">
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
                className="w-full rounded-lg border border-slate-800 bg-[#070B14] px-3 py-2.5 font-mono-num text-xs font-bold text-emerald-300 focus:border-emerald-500/60 focus:outline-none"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-300 mb-1.5">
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
                  className="w-full rounded-lg border border-slate-800 bg-[#070B14] px-3 py-2.5 pr-8 font-mono-num text-xs font-bold text-amber-300 focus:border-emerald-500/60 focus:outline-none"
                />
                <span className="pointer-events-none absolute right-3 top-1/2 -translate-y-1/2 font-mono-num text-xs font-bold text-slate-500">
                  %
                </span>
              </div>
            </div>
          </div>

          <div className="grid gap-4 lg:grid-cols-12 items-end">
            <div className="lg:col-span-7">
              <label className="flex items-center gap-1.5 text-xs font-semibold text-slate-300 mb-1.5">
                <Webhook className="h-3.5 w-3.5 text-sky-400" />
                Outbound SAP ERP QM Webhook URL
              </label>
              <input
                type="url"
                required
                value={erpWebhookUrl}
                onChange={(e) => setErpWebhookUrl(e.target.value)}
                className="w-full rounded-lg border border-slate-800 bg-[#070B14] px-3 py-2.5 font-mono-num text-xs text-sky-200 focus:border-sky-500/60 focus:outline-none"
              />
            </div>

            <div className="lg:col-span-5 grid grid-cols-2 gap-3">
              <div className="rounded-xl border border-slate-800 bg-[#070B14] px-3.5 py-2">
                <p className="text-[10px] font-semibold uppercase text-slate-500">
                  Baseline COGS / mo
                </p>
                <p className="font-mono-num text-sm font-bold text-slate-200">
                  {formatCurrency(computedMonthlyCogs, true)}
                </p>
              </div>
              <div className="rounded-xl border border-slate-800 bg-[#070B14] px-3.5 py-2">
                <p className="text-[10px] font-semibold uppercase text-slate-500">
                  Target Gross Margin
                </p>
                <p className="font-mono-num text-sm font-bold text-emerald-400">
                  {formatCurrency(computedGrossMargin, true)} (
                  {(100 - standardCogsPct).toFixed(1)}%)
                </p>
              </div>
            </div>
          </div>

          <div className="flex items-center justify-end pt-2 border-t border-slate-800">
            <button
              type="submit"
              disabled={savingFinancials || loading}
              className="inline-flex items-center gap-2 rounded-xl bg-emerald-500 px-5 py-2.5 text-xs font-bold text-slate-950 hover:bg-emerald-400 disabled:opacity-50 transition-colors"
            >
              <Save className="h-4 w-4" />
              {savingFinancials
                ? "Saving Baselines…"
                : "Save Financial & ERP Baselines"}
            </button>
          </div>
        </form>
      </section>

      {/* ===================================================================== */}
      {/* SECTION C: WORK CENTER & PART ONTOLOGY TABLES                         */}
      {/* ===================================================================== */}
      <section className="space-y-6">
        {/* Work Center Ontology Table */}
        <div className="rounded-2xl border border-slate-800 bg-[#0E1524] overflow-hidden">
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-800 bg-[#070B14]/80 px-5 py-4">
            <div className="flex items-center gap-2.5">
              <div className="flex h-8 w-8 items-center justify-center rounded-lg border border-sky-500/35 bg-sky-500/15 text-sky-400">
                <Factory className="h-4 w-4" />
              </div>
              <div>
                <h2 className="text-sm font-bold text-white">
                  Section C1 • Work Center Ontology ({workCenters.length} Stations)
                </h2>
                <p className="text-xs text-slate-400">
                  Edit fully-burdened hourly labor rates ($/hr) and Shift Lead SMS paging numbers inline
                </p>
              </div>
            </div>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="border-b border-slate-800 bg-[#070B14]/60 text-[11px] uppercase tracking-wider text-slate-400">
                <tr>
                  <th className="px-4 py-3 font-semibold">Station</th>
                  <th className="px-4 py-3 font-semibold">Department</th>
                  <th className="px-4 py-3 font-semibold">Shift Lead</th>
                  <th className="px-4 py-3 font-semibold">Hourly Rate ($/hr)</th>
                  <th className="px-4 py-3 font-semibold">Shift Lead SMS Phone</th>
                  <th className="px-4 py-3 font-semibold text-right">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-800/80">
                {workCenters.map((wc) => {
                  const isSaving = savingRowId === wc.id;
                  const isSaved = savedRowId === wc.id;
                  return (
                    <tr
                      key={wc.id}
                      className="hover:bg-slate-800/25 transition-colors"
                    >
                      <td className="px-4 py-3">
                        <div className="flex items-center gap-2">
                          <span className="rounded border border-amber-500/35 bg-amber-500/15 px-2 py-0.5 font-mono-num text-[11px] font-bold text-amber-300">
                            {wc.code}
                          </span>
                          <span className="font-semibold text-slate-100">
                            {wc.name}
                          </span>
                        </div>
                      </td>
                      <td className="px-4 py-3 text-slate-400">{wc.department}</td>
                      <td className="px-4 py-3 text-slate-200 font-medium">
                        {wc.shiftLeadName}
                      </td>
                      <td className="px-4 py-3">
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
                          className="w-24 rounded-lg border border-slate-700 bg-[#070B14] px-2.5 py-1.5 font-mono-num text-xs font-bold text-amber-300 focus:border-amber-500/60 focus:outline-none"
                        />
                      </td>
                      <td className="px-4 py-3">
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
                          className="w-40 rounded-lg border border-slate-700 bg-[#070B14] px-2.5 py-1.5 font-mono-num text-xs text-slate-100 focus:border-sky-500/60 focus:outline-none"
                        />
                      </td>
                      <td className="px-4 py-3 text-right">
                        <button
                          type="button"
                          disabled={isSaving}
                          onClick={() => handleSaveWorkCenter(wc)}
                          className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-bold transition-colors disabled:opacity-50 ${
                            isSaved
                              ? "border border-emerald-500/40 bg-emerald-500/15 text-emerald-300"
                              : "bg-slate-800 text-slate-100 hover:bg-amber-500 hover:text-slate-950"
                          }`}
                        >
                          {isSaved ? (
                            <>
                              <Check className="h-3.5 w-3.5" />
                              Saved
                            </>
                          ) : (
                            <>
                              <Save className="h-3.5 w-3.5" />
                              {isSaving ? "Saving…" : "Save"}
                            </>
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
        <div className="rounded-2xl border border-slate-800 bg-[#0E1524] overflow-hidden">
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-800 bg-[#070B14]/80 px-5 py-4">
            <div className="flex items-center gap-2.5">
              <div className="flex h-8 w-8 items-center justify-center rounded-lg border border-violet-500/35 bg-violet-500/15 text-violet-400">
                <Package className="h-4 w-4" />
              </div>
              <div>
                <h2 className="text-sm font-bold text-white">
                  Section C2 • Part Master &amp; CTS Safety Ontology ({parts.length} SKUs)
                </h2>
                <p className="text-xs text-slate-400">
                  Update unit material write-off costs, standard rework minutes, and Critical-to-Safety (CTS) regulatory flags
                </p>
              </div>
            </div>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="border-b border-slate-800 bg-[#070B14]/60 text-[11px] uppercase tracking-wider text-slate-400">
                <tr>
                  <th className="px-4 py-3 font-semibold">Part Number &amp; Name</th>
                  <th className="px-4 py-3 font-semibold">Customer</th>
                  <th className="px-4 py-3 font-semibold">Unit Cost ($)</th>
                  <th className="px-4 py-3 font-semibold">Std Rework (min)</th>
                  <th className="px-4 py-3 font-semibold">CTS Safety Flag</th>
                  <th className="px-4 py-3 font-semibold text-right">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-800/80">
                {parts.map((part) => {
                  const isSaving = savingRowId === part.id;
                  const isSaved = savedRowId === part.id;
                  return (
                    <tr
                      key={part.id}
                      className="hover:bg-slate-800/25 transition-colors"
                    >
                      <td className="px-4 py-3">
                        <p className="font-mono-num font-bold text-slate-100">
                          {part.partNumber}
                        </p>
                        <p className="text-[11px] text-slate-400">{part.name}</p>
                      </td>
                      <td className="px-4 py-3 text-slate-300">{part.customer}</td>
                      <td className="px-4 py-3">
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
                          className="w-28 rounded-lg border border-slate-700 bg-[#070B14] px-2.5 py-1.5 font-mono-num text-xs font-bold text-emerald-300 focus:border-emerald-500/60 focus:outline-none"
                        />
                      </td>
                      <td className="px-4 py-3">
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
                          className="w-24 rounded-lg border border-slate-700 bg-[#070B14] px-2.5 py-1.5 font-mono-num text-xs font-bold text-slate-100 focus:border-sky-500/60 focus:outline-none"
                        />
                      </td>
                      <td className="px-4 py-3">
                        <button
                          type="button"
                          onClick={() =>
                            updatePartField(
                              part.id,
                              "criticalToSafety",
                              !part.criticalToSafety
                            )
                          }
                          className={`inline-flex items-center gap-1.5 rounded-full border px-3 py-1 text-[11px] font-bold uppercase transition-colors ${
                            part.criticalToSafety
                              ? "border-rose-500/50 bg-rose-500/15 text-rose-300"
                              : "border-slate-700 bg-[#070B14] text-slate-400 hover:text-slate-200"
                          }`}
                        >
                          <ShieldAlert className="h-3.5 w-3.5" />
                          {part.criticalToSafety ? "CTS ON" : "Standard"}
                        </button>
                      </td>
                      <td className="px-4 py-3 text-right">
                        <button
                          type="button"
                          disabled={isSaving}
                          onClick={() => handleSavePart(part)}
                          className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-bold transition-colors disabled:opacity-50 ${
                            isSaved
                              ? "border border-emerald-500/40 bg-emerald-500/15 text-emerald-300"
                              : "bg-slate-800 text-slate-100 hover:bg-amber-500 hover:text-slate-950"
                          }`}
                        >
                          {isSaved ? (
                            <>
                              <Check className="h-3.5 w-3.5" />
                              Saved
                            </>
                          ) : (
                            <>
                              <Save className="h-3.5 w-3.5" />
                              {isSaving ? "Saving…" : "Save"}
                            </>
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
