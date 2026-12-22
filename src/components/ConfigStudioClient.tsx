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
  Sparkles,
  AlertTriangle,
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

  // Persisted baseline snapshot for drift / staged detection
  const [persistedConfig, setPersistedConfig] = useState<PlantConfigRecord | null>(null);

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
  const [savingAll, setSavingAll] = useState<boolean>(false);

  // Plain-English rule editor bar
  const [showPlainEnglish, setShowPlainEnglish] = useState<boolean>(false);
  const [plainEnglishInput, setPlainEnglishInput] = useState<string>("");
  const [plainEnglishResult, setPlainEnglishResult] = useState<string | null>(null);

  // Zone C: Live Rule Test Sandbox State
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
        setPersistedConfig(pc);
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

  const hasStagedPlantChanges = useMemo(() => {
    if (!persistedConfig) return false;
    const savedWeights = parseWeightsClient(persistedConfig.defectWeightsJson);
    const weightsDiffer = DEFECT_TYPES.some(
      (dt) => (defectWeights[dt.id] ?? dt.basePoints) !== savedWeights[dt.id]
    );
    return (
      criticalThreshold !== persistedConfig.criticalThreshold ||
      majorThreshold !== persistedConfig.majorThreshold ||
      ctsPartWeight !== persistedConfig.ctsPartWeight ||
      safetyImpactWeight !== persistedConfig.safetyImpactWeight ||
      lineStopWeight !== persistedConfig.lineStopWeight ||
      weightsDiffer ||
      plantName !== persistedConfig.plantName ||
      monthlyRevenue !== persistedConfig.monthlyRevenue ||
      Number((standardCogsPct / 100).toFixed(4)) !==
        Number(persistedConfig.standardCogsRatio.toFixed(4)) ||
      erpWebhookUrl !== persistedConfig.erpWebhookUrl
    );
  }, [
    persistedConfig,
    criticalThreshold,
    majorThreshold,
    ctsPartWeight,
    safetyImpactWeight,
    lineStopWeight,
    defectWeights,
    plantName,
    monthlyRevenue,
    standardCogsPct,
    erpWebhookUrl,
  ]);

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
    setToast("Staged factory default severity rules. Click Confirm updates to write back.");
  }

  function handleApplyPlainEnglish(e: React.FormEvent) {
    e.preventDefault();
    const q = plainEnglishInput.trim();
    if (!q) return;
    const lower = q.toLowerCase();
    const applied: string[] = [];

    if (lower.includes("reset") || lower.includes("default")) {
      handleResetRuleDefaults();
      setPlainEnglishResult("Staged factory defaults.");
      setPlainEnglishInput("");
      return;
    }

    const critMatch = lower.match(/critical(?:\s+threshold)?(?:\s+to)?\s+(\d{2})/);
    if (critMatch) {
      const val = Math.min(95, Math.max(45, Number(critMatch[1])));
      setCriticalThreshold(val);
      if (majorThreshold >= val - 5) setMajorThreshold(Math.max(15, val - 10));
      applied.push(`Critical threshold → ${val}`);
    }

    const majorMatch = lower.match(/major(?:\s+threshold)?(?:\s+to)?\s+(\d{2})/);
    if (majorMatch) {
      const val = Math.min(criticalThreshold - 5, Math.max(15, Number(majorMatch[1])));
      setMajorThreshold(val);
      applied.push(`Major threshold → ${val}`);
    }

    const lineStopMatch = lower.match(/line\s*stop(?:\s+weight)?(?:\s+to)?\s+(\d{1,2})/);
    if (lineStopMatch) {
      const val = Math.min(50, Math.max(0, Number(lineStopMatch[1])));
      setLineStopWeight(val);
      applied.push(`Line Stop weight → +${val}`);
    }

    const wcRateMatch = lower.match(/(wc-?0?\d)\s+(?:rate|labor)?(?:\s+to)?\s+\$?(\d{2,3})/);
    if (wcRateMatch) {
      const rawCode = wcRateMatch[1].toUpperCase().replace(/^WC(\d)$/, "WC-0$1").replace(/^WC-(\d)$/, "WC-0$1");
      const rate = Math.min(1000, Math.max(10, Number(wcRateMatch[2])));
      setWorkCenters((prev) =>
        prev.map((wc) =>
          wc.code.toUpperCase() === rawCode ? { ...wc, hourlyLaborRate: rate } : wc
        )
      );
      applied.push(`${rawCode} rate staged → $${rate}/hr (click row Save)`);
    }

    const revMatch = lower.match(/revenue(?:\s+to)?\s+\$?([\d.]+)\s*(m|k)?/);
    if (revMatch) {
      let val = Number(revMatch[1]);
      if (revMatch[2] === "m") val *= 1_000_000;
      else if (revMatch[2] === "k") val *= 1_000;
      if (val >= 10000) {
        setMonthlyRevenue(Math.round(val));
        applied.push(`Monthly revenue → ${formatCurrency(val, true)}`);
      }
    }

    if (applied.length === 0) {
      setPlainEnglishResult(
        'Try: "Lower critical threshold to 65", "Set line stop to 25", or "Set WC-04 rate to $105".'
      );
    } else {
      setPlainEnglishResult(`Staged: ${applied.join(" · ")}`);
      setPlainEnglishInput("");
    }
  }

  async function handleConfirmPlantUpdates() {
    setSavingAll(true);
    setError(null);
    try {
      const safeMajor = Math.min(majorThreshold, criticalThreshold - 5);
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
        throw new Error(json.error || "Failed to persist plant configuration");
      }
      hydrateFromPayload(json);
      setPlainEnglishResult(null);
      setToast(
        `Confirmed updates: Critical ≥ ${criticalThreshold}, Major ≥ ${Math.max(5, safeMajor)}, ${formatCurrency(monthlyRevenue, true)}/mo baseline.`
      );
      window.dispatchEvent(new CustomEvent("qa102:refresh"));
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Failed to save configuration"
      );
    } finally {
      setSavingAll(false);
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
        `Saved ${wc.code}: ${formatCurrency(wc.hourlyLaborRate)}/hr, SMS lead ${wc.shiftLeadPhone}.`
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
      ? "bg-rose-500"
      : sandboxResult.severity === "MAJOR"
        ? "bg-amber-500"
        : "bg-slate-400";

  return (
    <div className="space-y-6 text-slate-900">
      {/* Page Header Bar */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h1 className="font-display-serif text-2xl sm:text-[28px] font-normal tracking-tight text-slate-900">
            Ontology &amp; Scoring Rules
          </h1>
          <p className="mt-1 text-sm text-slate-600">
            Adjust severity thresholds, P&amp;L baselines, and station rates. Test changes in the sandbox before saving.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => setShowPlainEnglish((v) => !v)}
            className={`inline-flex items-center gap-1.5 rounded-lg border px-3 py-2 text-xs font-semibold cursor-pointer t-press t-focus ${
              showPlainEnglish
                ? "border-[var(--brand-border,#FDE68A)] bg-[var(--brand-soft,#FEF3C7)] text-[var(--brand-text,#92400E)]"
                : "border-slate-200 bg-white text-slate-700 hover:bg-slate-50"
            }`}
          >
            <Sparkles className="h-3.5 w-3.5" />
            Edit rules in plain English
          </button>

          <button
            type="button"
            onClick={loadConfig}
            aria-label="Reload configuration"
            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-2.5 py-2 text-xs font-semibold text-slate-600 hover:bg-slate-50 cursor-pointer t-press t-focus"
          >
            <RefreshCw className={`h-3.5 w-3.5 ${loading ? "animate-spin" : ""}`} />
          </button>

          <button
            type="button"
            disabled={savingAll || loading}
            onClick={handleConfirmPlantUpdates}
            className="inline-flex items-center gap-1.5 rounded-lg bg-[var(--brand,#D97706)] px-4 py-2 text-xs font-semibold text-white hover:bg-[var(--brand-hover,#B45309)] disabled:opacity-50 shadow-xs cursor-pointer t-press t-focus"
          >
            <Save className="h-3.5 w-3.5" />
            {savingAll ? "Saving…" : "Confirm updates"}
          </button>
        </div>
      </div>

      {/* Plain-English Rule Editor Drawer */}
      {showPlainEnglish && (
        <form
          onSubmit={handleApplyPlainEnglish}
          className="rounded-xl border border-[var(--brand-border,#FDE68A)] bg-white p-4 space-y-2.5 shadow-2xs t-drawer-in"
        >
          <div className="flex items-center justify-between gap-2">
            <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-slate-900">
              <Sparkles className="h-3.5 w-3.5 text-[var(--brand,#D97706)]" />
              Natural-language rule staging
            </span>
            <span className="text-[11px] text-slate-500">
              Staged locally until you click Confirm updates
            </span>
          </div>
          <div className="flex flex-col sm:flex-row gap-2">
            <input
              type="text"
              value={plainEnglishInput}
              onChange={(e) => setPlainEnglishInput(e.target.value)}
              placeholder='e.g. "Lower critical threshold to 65" or "Set WC-04 rate to $105"'
              className="flex-1 rounded-lg border border-slate-200 bg-[#F8F9FB] px-3 py-2 text-xs text-slate-900 placeholder:text-slate-400 focus:border-[var(--brand,#D97706)] focus:bg-white focus:outline-none"
            />
            <button
              type="submit"
              className="rounded-lg bg-slate-900 px-4 py-2 text-xs font-semibold text-white hover:bg-slate-800 cursor-pointer t-press t-focus"
            >
              Stage change
            </button>
          </div>
          {plainEnglishResult && (
            <p className="text-xs font-medium text-[var(--brand-text,#92400E)]">
              {plainEnglishResult}
            </p>
          )}
        </form>
      )}

      {/* Notifications */}
      {toast && (
        <div className="flex items-center justify-between gap-3 rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-xs font-medium text-emerald-900 t-drawer-in">
          <span className="flex items-center gap-2">
            <CheckCircle2 className="h-4 w-4 text-emerald-600 shrink-0" />
            {toast}
          </span>
          <button
            type="button"
            onClick={() => setToast(null)}
            className="text-xs font-semibold text-emerald-700 hover:underline shrink-0 cursor-pointer t-focus rounded"
          >
            Dismiss
          </button>
        </div>
      )}

      {error && (
        <div className="flex items-center justify-between gap-3 rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-xs font-medium text-rose-800 t-drawer-in">
          <span className="flex items-center gap-2">
            <AlertOctagon className="h-4 w-4 text-rose-600 shrink-0" />
            {error}
          </span>
          <button
            type="button"
            onClick={() => setError(null)}
            className="text-xs font-semibold text-rose-700 hover:underline shrink-0 cursor-pointer t-focus rounded"
          >
            Dismiss
          </button>
        </div>
      )}

      {/* 3-Zone Master-Detail Split */}
      <div className="flex flex-col xl:flex-row gap-6 items-start">
        {/* ZONE B: Rules, Baselines & Ontology Tables */}
        <div className="flex-1 min-w-0 w-full space-y-6">
          {/* Card 1: Severity Scoring Rules */}
          <div className="rounded-xl border border-slate-200 bg-white overflow-hidden">
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-200 px-5 py-3.5">
              <div>
                <h2 className="text-sm font-semibold text-slate-900">
                  Severity scoring rules
                </h2>
                <p className="text-xs text-slate-500">
                  Deterministic 0–100 matrix powering Twilio SMS paging &amp; MRB priority
                </p>
              </div>
              <div className="flex items-center gap-2">
                {hasStagedPlantChanges && (
                  <span className="rounded-full border border-amber-200 bg-amber-50 px-2.5 py-0.5 text-[10px] font-semibold uppercase tracking-wider text-amber-800">
                    STAGED
                  </span>
                )}
                <button
                  type="button"
                  onClick={handleResetRuleDefaults}
                  className="inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-white px-2.5 py-1 text-xs font-medium text-slate-600 hover:bg-slate-50 cursor-pointer t-press t-focus"
                >
                  <RotateCcw className="h-3 w-3" />
                  Defaults
                </button>
              </div>
            </div>

            <div className="divide-y divide-slate-100">
              {/* Tier Thresholds */}
              <div className="px-5 py-3.5 flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
                <div className="sm:w-52 shrink-0">
                  <p className="text-xs font-semibold text-slate-900">
                    Critical Threshold
                  </p>
                  <p className="text-[11px] text-slate-500">
                    Dispatches SMS &amp; SAP QM alert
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
                    className="flex-1 accent-[var(--brand,#D97706)] cursor-pointer"
                  />
                  <span className="w-16 text-right font-mono-num text-xs font-bold text-rose-700">
                    ≥ {criticalThreshold} pts
                  </span>
                </div>
              </div>

              <div className="px-5 py-3.5 flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
                <div className="sm:w-52 shrink-0">
                  <p className="text-xs font-semibold text-slate-900">
                    Major Threshold
                  </p>
                  <p className="text-[11px] text-slate-500">
                    Routes to priority MRB review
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
                    className="flex-1 accent-[var(--brand,#D97706)] cursor-pointer"
                  />
                  <span className="w-16 text-right font-mono-num text-xs font-bold text-amber-700">
                    ≥ {majorThreshold} pts
                  </span>
                </div>
              </div>

              {/* Escalation Flag Multipliers */}
              <div className="px-5 py-2 bg-slate-50/80">
                <p className="text-[10px] font-semibold uppercase tracking-wider text-slate-500">
                  Escalation Flag Weights
                </p>
              </div>

              <div className="px-5 py-2.5 flex items-center justify-between gap-4">
                <span className="w-44 shrink-0 text-xs font-medium text-slate-800">
                  CTS Safety Part
                </span>
                <input
                  type="range"
                  aria-label="CTS Safety Part Weight"
                  min={0}
                  max={50}
                  value={ctsPartWeight}
                  onChange={(e) => setCtsPartWeight(Number(e.target.value))}
                  className="flex-1 accent-[var(--brand,#D97706)] cursor-pointer"
                />
                <span className="w-12 text-right font-mono-num text-xs font-semibold text-slate-900">
                  +{ctsPartWeight}
                </span>
              </div>

              <div className="px-5 py-2.5 flex items-center justify-between gap-4">
                <span className="w-44 shrink-0 text-xs font-medium text-slate-800">
                  Safety Impact Flag
                </span>
                <input
                  type="range"
                  aria-label="Safety Impact Weight"
                  min={0}
                  max={50}
                  value={safetyImpactWeight}
                  onChange={(e) => setSafetyImpactWeight(Number(e.target.value))}
                  className="flex-1 accent-[var(--brand,#D97706)] cursor-pointer"
                />
                <span className="w-12 text-right font-mono-num text-xs font-semibold text-slate-900">
                  +{safetyImpactWeight}
                </span>
              </div>

              <div className="px-5 py-2.5 flex items-center justify-between gap-4">
                <span className="w-44 shrink-0 text-xs font-medium text-slate-800">
                  Production Line Stop
                </span>
                <input
                  type="range"
                  aria-label="Line Stop Weight"
                  min={0}
                  max={50}
                  value={lineStopWeight}
                  onChange={(e) => setLineStopWeight(Number(e.target.value))}
                  className="flex-1 accent-[var(--brand,#D97706)] cursor-pointer"
                />
                <span className="w-12 text-right font-mono-num text-xs font-semibold text-slate-900">
                  +{lineStopWeight}
                </span>
              </div>

              {/* Defect Base Weights */}
              <div className="px-5 py-2 bg-slate-50/80 flex items-center justify-between">
                <p className="text-[10px] font-semibold uppercase tracking-wider text-slate-500">
                  Defect Classification Base Weights
                </p>
                <span className="font-mono-num text-[10px] text-slate-400">
                  0 – 60 pts
                </span>
              </div>

              {DEFECT_TYPES.map((dt) => {
                const weight = defectWeights[dt.id] ?? dt.basePoints;
                return (
                  <div
                    key={dt.id}
                    className="px-5 py-2.5 flex items-center justify-between gap-4"
                  >
                    <div className="w-44 shrink-0 truncate">
                      <span className="font-mono-num text-[10px] text-slate-400 mr-2">
                        {dt.code}
                      </span>
                      <span className="text-xs font-medium text-slate-800">
                        {dt.shortLabel}
                      </span>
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
                      className="flex-1 accent-[var(--brand,#D97706)] cursor-pointer"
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
                      className="w-14 rounded-md border border-slate-200 bg-slate-50 px-2 py-1 text-right font-mono-num text-xs font-semibold text-slate-900 focus:border-[var(--brand,#D97706)] focus:bg-white focus:outline-none"
                    />
                  </div>
                );
              })}
            </div>
          </div>

          {/* Card 2: Plant P&L Financial Baselines */}
          <div className="rounded-xl border border-slate-200 bg-white overflow-hidden">
            <div className="border-b border-slate-200 px-5 py-3.5 flex items-center justify-between">
              <div>
                <h2 className="text-sm font-semibold text-slate-900">
                  Plant P&amp;L financial baselines &amp; ERP endpoint
                </h2>
                <p className="text-xs text-slate-500">
                  Calibrates executive gross-margin bps erosion and SAP QM webhook delivery
                </p>
              </div>
              <span className="text-[10px] font-semibold uppercase tracking-wider text-slate-400">
                FROM ERP COST LEDGER
              </span>
            </div>

            <div className="p-5 space-y-4">
              <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-4">
                <div className="lg:col-span-2">
                  <label className="block text-xs font-medium text-slate-600 mb-1">
                    Plant Name
                  </label>
                  <input
                    type="text"
                    required
                    value={plantName}
                    onChange={(e) => setPlantName(e.target.value)}
                    className="w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs text-slate-900 focus:border-[var(--brand,#D97706)] focus:outline-none"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-600 mb-1">
                    Monthly Revenue ($)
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
                    className="w-full rounded-lg border border-slate-200 bg-white px-3 py-2 font-mono-num text-xs font-semibold text-slate-900 focus:border-[var(--brand,#D97706)] focus:outline-none"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-600 mb-1">
                    Standard COGS (%)
                  </label>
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
                    className="w-full rounded-lg border border-slate-200 bg-white px-3 py-2 font-mono-num text-xs font-semibold text-slate-900 focus:border-[var(--brand,#D97706)] focus:outline-none"
                  />
                </div>
              </div>

              <div className="grid gap-4 lg:grid-cols-12 items-end">
                <div className="lg:col-span-7">
                  <label className="block text-xs font-medium text-slate-600 mb-1">
                    SAP ERP QM Webhook URL
                  </label>
                  <input
                    type="url"
                    required
                    value={erpWebhookUrl}
                    onChange={(e) => setErpWebhookUrl(e.target.value)}
                    className="w-full rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 font-mono-num text-xs text-slate-700 focus:border-[var(--brand,#D97706)] focus:bg-white focus:outline-none"
                  />
                </div>
                <div className="lg:col-span-5 grid grid-cols-2 gap-2.5">
                  <div className="rounded-lg border border-slate-200 bg-slate-50 px-3 py-2">
                    <p className="text-[10px] font-semibold uppercase text-slate-500">
                      COGS / mo
                    </p>
                    <p className="font-mono-num text-sm font-bold text-slate-900">
                      {formatCurrency(computedMonthlyCogs, true)}
                    </p>
                  </div>
                  <div className="rounded-lg border border-emerald-200 bg-emerald-50/70 px-3 py-2">
                    <p className="text-[10px] font-semibold uppercase text-emerald-700">
                      Gross Margin
                    </p>
                    <p className="font-mono-num text-sm font-bold text-emerald-800">
                      {formatCurrency(computedGrossMargin, true)}
                    </p>
                  </div>
                </div>
              </div>
            </div>
          </div>

          {/* Card 3: Work Center Ontology Table */}
          <div className="rounded-xl border border-slate-200 bg-white overflow-hidden">
            <div className="flex items-center justify-between border-b border-slate-200 px-5 py-3.5">
              <div>
                <h2 className="text-sm font-semibold text-slate-900">
                  Work center ontology
                </h2>
                <p className="text-xs text-slate-500">
                  Burdened labor rates ($/hr) and Shift Lead SMS phone routing
                </p>
              </div>
              <span className="font-mono-num text-xs text-slate-500">
                {workCenters.length} stations
              </span>
            </div>

            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead className="border-b border-slate-200 bg-slate-50 text-[10px] font-semibold uppercase tracking-wider text-slate-500">
                  <tr>
                    <th className="px-4 py-2.5">Station</th>
                    <th className="px-4 py-2.5">Shift Lead</th>
                    <th className="px-4 py-2.5">Labor ($/hr)</th>
                    <th className="px-4 py-2.5">SMS Phone</th>
                    <th className="px-4 py-2.5 text-right">Action</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {workCenters.map((wc) => {
                    const isSaving = savingRowId === wc.id;
                    const isSaved = savedRowId === wc.id;
                    return (
                      <tr key={wc.id} className="hover:bg-slate-50/70">
                        <td className="px-4 py-2.5">
                          <span className="rounded bg-slate-100 px-1.5 py-0.5 font-mono-num text-[11px] font-semibold text-slate-800 mr-2">
                            {wc.code}
                          </span>
                          <span className="font-medium text-slate-900">{wc.name}</span>
                        </td>
                        <td className="px-4 py-2.5 text-slate-600">{wc.shiftLeadName}</td>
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
                            className="w-20 rounded-md border border-slate-200 bg-white px-2 py-1 font-mono-num text-xs font-semibold text-slate-900 focus:border-[var(--brand,#D97706)] focus:outline-none"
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
                            className="w-36 rounded-md border border-slate-200 bg-white px-2 py-1 font-mono-num text-xs text-slate-800 focus:border-[var(--brand,#D97706)] focus:outline-none"
                          />
                        </td>
                        <td className="px-4 py-2.5 text-right">
                          <button
                            type="button"
                            disabled={isSaving}
                            onClick={() => handleSaveWorkCenter(wc)}
                            className={`inline-flex items-center gap-1 rounded-md border px-2.5 py-1 text-xs font-semibold disabled:opacity-50 cursor-pointer t-press t-focus ${
                              isSaved
                                ? "border-emerald-200 bg-emerald-50 text-emerald-800"
                                : "border-slate-200 bg-white text-slate-700 hover:border-[var(--brand,#D97706)] hover:text-[var(--brand-text,#92400E)]"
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

          {/* Card 4: Part Master & CTS Ontology Table */}
          <div className="rounded-xl border border-slate-200 bg-white overflow-hidden">
            <div className="flex items-center justify-between border-b border-slate-200 px-5 py-3.5">
              <div>
                <h2 className="text-sm font-semibold text-slate-900">
                  Part master &amp; CTS ontology
                </h2>
                <p className="text-xs text-slate-500">
                  Unit material cost, standard rework time, and Critical-to-Safety switches
                </p>
              </div>
              <span className="font-mono-num text-xs text-slate-500">
                {parts.length} SKUs
              </span>
            </div>

            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead className="border-b border-slate-200 bg-slate-50 text-[10px] font-semibold uppercase tracking-wider text-slate-500">
                  <tr>
                    <th className="px-4 py-2.5">Part Number</th>
                    <th className="px-4 py-2.5">Unit Cost ($)</th>
                    <th className="px-4 py-2.5">Rework (min)</th>
                    <th className="px-4 py-2.5">CTS Safety</th>
                    <th className="px-4 py-2.5 text-right">Action</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {parts.map((part) => {
                    const isSaving = savingRowId === part.id;
                    const isSaved = savedRowId === part.id;
                    return (
                      <tr key={part.id} className="hover:bg-slate-50/70">
                        <td className="px-4 py-2.5">
                          <p className="font-mono-num font-semibold text-slate-900">
                            {part.partNumber}
                          </p>
                          <p className="text-[11px] text-slate-500">{part.name}</p>
                        </td>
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
                            className="w-24 rounded-md border border-slate-200 bg-white px-2 py-1 font-mono-num text-xs font-semibold text-slate-900 focus:border-[var(--brand,#D97706)] focus:outline-none"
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
                            className="w-20 rounded-md border border-slate-200 bg-white px-2 py-1 font-mono-num text-xs font-semibold text-slate-900 focus:border-[var(--brand,#D97706)] focus:outline-none"
                          />
                        </td>
                        <td className="px-4 py-2.5">
                          <button
                            type="button"
                            aria-pressed={part.criticalToSafety}
                            onClick={() =>
                              updatePartField(
                                part.id,
                                "criticalToSafety",
                                !part.criticalToSafety
                              )
                            }
                            className={`rounded-full border px-2.5 py-0.5 text-[10px] font-semibold uppercase cursor-pointer t-press t-focus ${
                              part.criticalToSafety
                                ? "border-rose-200 bg-rose-50 text-rose-800"
                                : "border-slate-200 bg-slate-50 text-slate-500 hover:text-slate-800"
                            }`}
                          >
                            {part.criticalToSafety ? "CTS ON" : "CTS OFF"}
                          </button>
                        </td>
                        <td className="px-4 py-2.5 text-right">
                          <button
                            type="button"
                            disabled={isSaving}
                            onClick={() => handleSavePart(part)}
                            className={`inline-flex items-center gap-1 rounded-md border px-2.5 py-1 text-xs font-semibold disabled:opacity-50 cursor-pointer t-press t-focus ${
                              isSaved
                                ? "border-emerald-200 bg-emerald-50 text-emerald-800"
                                : "border-slate-200 bg-white text-slate-700 hover:border-[var(--brand,#D97706)] hover:text-[var(--brand-text,#92400E)]"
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
        </div>

        {/* ZONE C: Right-Hand Live Rule Test Sandbox Drawer */}
        <div className="w-full xl:w-[360px] shrink-0 xl:sticky xl:top-6 space-y-4">
          {/* Configuration Drift / Staged Warning */}
          {hasStagedPlantChanges && (
            <div className="rounded-xl border border-amber-200 bg-amber-50 p-4 space-y-2 text-amber-950 t-drawer-in">
              <div className="flex items-center gap-1.5 text-xs font-semibold">
                <AlertTriangle className="h-4 w-4 text-amber-700 shrink-0" />
                Unsaved rule changes
              </div>
              <p className="text-xs leading-relaxed opacity-90">
                Your staged rules differ from the live plant setup. Test a sample defect below, then click Confirm updates.
              </p>
            </div>
          )}

          {/* Live Rule Test Sandbox Card */}
          <div className="rounded-xl border border-slate-200 bg-white overflow-hidden">
            <div className="flex items-center justify-between border-b border-slate-200 px-4 py-3.5">
              <div>
                <p className="text-[10px] font-semibold uppercase tracking-wider text-slate-400">
                  TEST A DEFECT
                </p>
                <h2 className="text-sm font-semibold text-slate-900">
                  Live Rule Sandbox
                </h2>
              </div>
              <SeverityBadge
                key={`${sandboxResult.severity}-${sandboxResult.score}`}
                severity={sandboxResult.severity}
                score={sandboxResult.score}
                surface="light"
                animatePop
              />
            </div>

            <div className="p-4 space-y-4">
              {/* Score Meter */}
              <div className="rounded-lg border border-slate-200 bg-slate-50 p-3.5 space-y-2.5">
                <div className="flex items-baseline justify-between">
                  <span className="micro-label">
                    Simulated Score
                  </span>
                  <div className="font-mono-num">
                    <span
                      key={sandboxResult.score}
                      className="inline-block text-2xl font-bold text-slate-900 t-score-pop"
                    >
                      {sandboxResult.score}
                    </span>
                    <span className="text-xs text-slate-400"> / 100</span>
                  </div>
                </div>

                <div className="space-y-1">
                  <div className="relative h-2.5 w-full rounded-full bg-slate-200">
                    <div
                      className={`h-full rounded-full transition-[width,background-color] duration-200 ease-out ${meterFillClass}`}
                      style={{ width: `${Math.min(100, sandboxResult.score)}%` }}
                    />
                    <div
                      className="absolute -top-0.5 -bottom-0.5 w-0.5 bg-amber-600"
                      style={{ left: `${majorThreshold}%` }}
                      title={`Major ≥ ${majorThreshold}`}
                    />
                    <div
                      className="absolute -top-0.5 -bottom-0.5 w-0.5 bg-rose-600"
                      style={{ left: `${criticalThreshold}%` }}
                      title={`Critical ≥ ${criticalThreshold}`}
                    />
                  </div>
                  <div className="flex items-center justify-between font-mono-num text-[10px] text-slate-500">
                    <span>0</span>
                    <span className="text-amber-700">MAJ ≥{majorThreshold}</span>
                    <span className="text-rose-700">CRIT ≥{criticalThreshold}</span>
                    <span>100</span>
                  </div>
                </div>

                <p
                  className={`text-xs font-medium ${
                    sandboxResult.requiresSmsEscalation
                      ? "text-rose-700"
                      : "text-slate-600"
                  }`}
                >
                  {sandboxResult.requiresSmsEscalation
                    ? "Triggers Twilio SMS escalation + SAP QM webhook."
                    : "Queues for standard MRB review (no SMS page)."}
                </p>
              </div>

              {/* Controls */}
              <div className="space-y-3">
                <div>
                  <label className="block text-[11px] font-medium text-slate-600 mb-1">
                    Defect Classification
                  </label>
                  <select
                    value={sandboxDefectType}
                    onChange={(e) =>
                      setSandboxDefectType(e.target.value as DefectTypeId)
                    }
                    className="w-full rounded-lg border border-slate-200 bg-white px-2.5 py-2 text-xs font-medium text-slate-900 focus:border-[var(--brand,#D97706)] focus:outline-none"
                  >
                    {DEFECT_TYPES.map((dt) => (
                      <option key={dt.id} value={dt.id}>
                        {dt.code} — {dt.shortLabel} (+{defectWeights[dt.id] ?? dt.basePoints})
                      </option>
                    ))}
                  </select>
                </div>

                <div className="grid grid-cols-2 gap-2.5">
                  <div>
                    <label className="block text-[11px] font-medium text-slate-600 mb-1">
                      Qty Affected
                    </label>
                    <input
                      type="number"
                      min={1}
                      max={500}
                      value={sandboxQty}
                      onChange={(e) =>
                        setSandboxQty(Math.max(1, Number(e.target.value) || 1))
                      }
                      className="w-full rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 font-mono-num text-xs font-semibold text-slate-900 focus:border-[var(--brand,#D97706)] focus:outline-none"
                    />
                  </div>
                  <div>
                    <label className="block text-[11px] font-medium text-slate-600 mb-1">
                      Unit Cost ($)
                    </label>
                    <input
                      type="number"
                      min={1}
                      max={10000}
                      value={sandboxUnitCost}
                      onChange={(e) =>
                        setSandboxUnitCost(Math.max(1, Number(e.target.value) || 1))
                      }
                      className="w-full rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 font-mono-num text-xs font-semibold text-slate-900 focus:border-[var(--brand,#D97706)] focus:outline-none"
                    />
                  </div>
                </div>

                <div className="grid grid-cols-3 gap-1.5">
                  <button
                    type="button"
                    aria-pressed={sandboxCts}
                    onClick={() => setSandboxCts((v) => !v)}
                    className={`rounded-lg border px-2 py-2 text-center text-[11px] font-semibold cursor-pointer t-press t-focus ${
                      sandboxCts
                        ? "border-amber-300 bg-amber-50 text-amber-900"
                        : "border-slate-200 bg-white text-slate-500"
                    }`}
                  >
                    CTS
                    <span className="block font-mono-num text-[10px]">
                      {sandboxCts ? `+${ctsPartWeight}` : "OFF"}
                    </span>
                  </button>
                  <button
                    type="button"
                    aria-pressed={sandboxSafety}
                    onClick={() => setSandboxSafety((v) => !v)}
                    className={`rounded-lg border px-2 py-2 text-center text-[11px] font-semibold cursor-pointer t-press t-focus ${
                      sandboxSafety
                        ? "border-rose-300 bg-rose-50 text-rose-900"
                        : "border-slate-200 bg-white text-slate-500"
                    }`}
                  >
                    Safety
                    <span className="block font-mono-num text-[10px]">
                      {sandboxSafety ? `+${safetyImpactWeight}` : "OFF"}
                    </span>
                  </button>
                  <button
                    type="button"
                    aria-pressed={sandboxLineStop}
                    onClick={() => setSandboxLineStop((v) => !v)}
                    className={`rounded-lg border px-2 py-2 text-center text-[11px] font-semibold cursor-pointer t-press t-focus ${
                      sandboxLineStop
                        ? "border-rose-300 bg-rose-50 text-rose-900"
                        : "border-slate-200 bg-white text-slate-500"
                    }`}
                  >
                    Line Stop
                    <span className="block font-mono-num text-[10px]">
                      {sandboxLineStop ? `+${lineStopWeight}` : "OFF"}
                    </span>
                  </button>
                </div>
              </div>

              {/* Rule Trace */}
              <div className="rounded-lg border border-slate-200 divide-y divide-slate-100">
                <div className="bg-slate-50 px-3 py-1.5 text-[10px] font-semibold uppercase tracking-wider text-slate-500">
                  Factor Trace
                </div>
                {sandboxResult.factors.map((f, idx) => (
                  <div
                    key={idx}
                    className="flex items-center justify-between gap-2 px-3 py-1.5 text-xs"
                  >
                    <span className="text-slate-700 truncate">{f.label}</span>
                    <span className="font-mono-num font-semibold text-slate-900 shrink-0">
                      +{f.points}
                    </span>
                  </div>
                ))}
              </div>

              {/* Paired Footer Controls */}
              <div className="flex items-center gap-2 pt-1">
                <button
                  type="button"
                  onClick={handleResetRuleDefaults}
                  className="rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50 cursor-pointer t-press t-focus"
                >
                  Reset defaults
                </button>
                <button
                  type="button"
                  disabled={savingAll || loading}
                  onClick={handleConfirmPlantUpdates}
                  className="flex-1 rounded-lg bg-[var(--brand,#D97706)] px-3 py-2 text-xs font-semibold text-white hover:bg-[var(--brand-hover,#B45309)] disabled:opacity-50 cursor-pointer t-press t-focus"
                >
                  {savingAll ? "Saving…" : "Confirm updates"}
                </button>
              </div>
            </div>
          </div>

          <Link
            href="/inspect/workcenter-4"
            className="flex items-center justify-between rounded-xl border border-slate-200 bg-white px-4 py-3 text-xs font-semibold text-slate-700 hover:bg-slate-50 cursor-pointer t-press t-focus"
          >
            <span>Test live scoring on Shop Floor QR</span>
            <ArrowUpRight className="h-4 w-4 text-slate-400" />
          </Link>
        </div>
      </div>
    </div>
  );
}
