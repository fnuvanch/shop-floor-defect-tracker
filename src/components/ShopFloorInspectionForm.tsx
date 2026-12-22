"use client";

import React, { useMemo, useRef, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  Camera,
  CheckCircle2,
  AlertOctagon,
  X,
  ArrowRight,
  RotateCcw,
  Pencil,
  Check,
  Plus,
} from "lucide-react";
import { DEFECT_TYPES, getCurrentShift, type ShiftId } from "@/lib/constants";
import {
  calculateSeverity,
  DEFAULT_SEVERITY_CONFIG,
  type SeverityConfig,
  type SeverityFactor,
} from "@/lib/severity-engine";
import { formatCurrency } from "@/lib/format";
import { SeverityBadge } from "./Badges";

export interface WorkCenterRecord {
  id: string;
  slug: string;
  code: string;
  name: string;
  department: string;
  hourlyLaborRate: number;
  shiftLeadName: string;
  shiftLeadPhone: string;
}

export interface PartRecord {
  id: string;
  partNumber: string;
  name: string;
  customer: string;
  unitMaterialCost: number;
  standardReworkMinutes: number;
  criticalToSafety: boolean;
}

interface SubmissionReceipt {
  defect: {
    id: string;
    ticketNumber: string;
    severity: string;
    severityScore: number;
    quantityAffected: number;
    lotNumber: string;
    photoUrl: string | null;
    workCenter: WorkCenterRecord;
    part: PartRecord;
  };
  severityResult: {
    score: number;
    severity: string;
    factors: SeverityFactor[];
    requiresSmsEscalation: boolean;
  };
  smsAlert: {
    id: string;
    recipientName: string;
    recipientPhone: string;
    provider: string;
    messageSid: string;
    messageBody: string;
    status: string;
  } | null;
}

type DefectBucket = "0" | "1" | "2" | "3+";

function generateDefaultLot(shift: ShiftId): string {
  const now = new Date();
  const stamp = now.toISOString().slice(2, 10).replace(/-/g, "");
  const suffix = shift === "SHIFT_1" ? "A" : shift === "SHIFT_2" ? "B" : "C";
  return `LOT-${stamp}-${suffix}`;
}

export function ShopFloorInspectionForm({
  workCenter,
  allWorkCenters,
  parts,
  severityConfig = DEFAULT_SEVERITY_CONFIG,
}: {
  workCenter: WorkCenterRecord;
  allWorkCenters: WorkCenterRecord[];
  parts: PartRecord[];
  severityConfig?: Partial<SeverityConfig>;
}) {
  const router = useRouter();
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const initialShift = getCurrentShift();
  const [shift] = useState<ShiftId>(initialShift);

  // Editable submitter chip in top bar
  const [operatorName, setOperatorName] = useState<string>("R. Okafor");
  const [editingOperator, setEditingOperator] = useState<boolean>(false);

  // Form fields
  const [partId, setPartId] = useState<string>(parts[0]?.id ?? "");
  const [lotNumber, setLotNumber] = useState<string>(() => generateDefaultLot(initialShift));
  const [qtyInspected, setQtyInspected] = useState<number>(25);
  const [defectBucket, setDefectBucket] = useState<DefectBucket>("1");
  const [exactDefectQty, setExactDefectQty] = useState<number>(4);
  const [defectType, setDefectType] = useState<string>("DIMENSIONAL");
  const [measurementDeviation, setMeasurementDeviation] = useState<string>("");
  const [safetyImpact, setSafetyImpact] = useState<boolean>(false);
  const [lineStopRequired, setLineStopRequired] = useState<boolean>(false);
  const [notes, setNotes] = useState<string>("");
  const [photoUrl, setPhotoUrl] = useState<string | null>(null);

  const [uploadingPhoto, setUploadingPhoto] = useState<boolean>(false);
  const [submitting, setSubmitting] = useState<boolean>(false);
  const [error, setError] = useState<string | null>(null);
  const [receipt, setReceipt] = useState<SubmissionReceipt | null>(null);
  const [passConfirmed, setPassConfirmed] = useState<{
    partNumber: string;
    lotNumber: string;
    qtyInspected: number;
    operatorName: string;
  } | null>(null);

  const selectedPart = useMemo(
    () => parts.find((p) => p.id === partId) ?? parts[0],
    [parts, partId]
  );

  const quantityAffected = useMemo(() => {
    if (defectBucket === "0") return 0;
    if (defectBucket === "1") return 1;
    if (defectBucket === "2") return 2;
    return Math.max(3, exactDefectQty);
  }, [defectBucket, exactDefectQty]);

  const liveSeverity = useMemo(() => {
    if (!selectedPart || quantityAffected <= 0) return null;
    return calculateSeverity(
      {
        defectType,
        quantityAffected,
        safetyImpact,
        lineStopRequired,
        partCriticalToSafety: selectedPart.criticalToSafety,
        unitMaterialCost: selectedPart.unitMaterialCost,
      },
      severityConfig
    );
  }, [
    defectType,
    quantityAffected,
    safetyImpact,
    lineStopRequired,
    selectedPart,
    severityConfig,
  ]);

  async function handlePhotoUpload(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;
    setUploadingPhoto(true);
    setError(null);

    try {
      const formData = new FormData();
      formData.append("file", file);
      const res = await fetch("/api/uploads", {
        method: "POST",
        body: formData,
      });
      const json = (await res.json()) as { url?: string; error?: string };
      if (!res.ok || !json.url) {
        throw new Error(json.error || "Upload failed");
      }
      setPhotoUrl(json.url);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Photo upload failed");
    } finally {
      setUploadingPhoto(false);
    }
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!selectedPart) return;
    setError(null);

    const cleanOperator = operatorName.trim() || "R. Okafor";

    // Zero-defect quick pass confirmation
    if (defectBucket === "0") {
      setPassConfirmed({
        partNumber: selectedPart.partNumber,
        lotNumber: lotNumber.trim() || generateDefaultLot(shift),
        qtyInspected,
        operatorName: cleanOperator,
      });
      window.scrollTo({ top: 0, behavior: "smooth" });
      return;
    }

    const cleanNotes =
      notes.trim() ||
      `Observed ${quantityAffected} ${defectType.toLowerCase().replace(/_/g, " ")} unit(s) out of ${qtyInspected} inspected on ${workCenter.code}.`;

    setSubmitting(true);
    try {
      const res = await fetch("/api/defects", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          workCenterId: workCenter.id,
          partId: selectedPart.id,
          lotNumber: lotNumber.trim() || generateDefaultLot(shift),
          operatorName: cleanOperator,
          shift,
          defectType,
          quantityAffected,
          measurementDeviation: measurementDeviation.trim() || null,
          safetyImpact,
          lineStopRequired,
          notes: cleanNotes,
          photoUrl,
        }),
      });
      const json = await res.json();
      if (!res.ok) {
        throw new Error(json.error || "Failed to log defect");
      }
      setReceipt(json as SubmissionReceipt);
      window.scrollTo({ top: 0, behavior: "smooth" });
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to submit inspection");
    } finally {
      setSubmitting(false);
    }
  }

  function resetForm() {
    setReceipt(null);
    setPassConfirmed(null);
    setDefectBucket("1");
    setExactDefectQty(4);
    setMeasurementDeviation("");
    setSafetyImpact(false);
    setLineStopRequired(false);
    setNotes("");
    setPhotoUrl(null);
    setError(null);
    if (fileInputRef.current) fileInputRef.current.value = "";
  }

  // Zero-defect Pass Confirmation Screen
  if (passConfirmed) {
    return (
      <div className="space-y-4">
        <div className="rounded-2xl border border-emerald-200 bg-white p-5 shadow-xs space-y-4 t-drawer-in">
          <div className="flex items-center gap-3">
            <div className="flex h-11 w-11 items-center justify-center rounded-full bg-emerald-50 text-emerald-700 border border-emerald-200">
              <CheckCircle2 className="h-6 w-6" />
            </div>
            <div>
              <p className="text-[11px] font-semibold uppercase tracking-wider text-emerald-700">
                Clean Pass Logged
              </p>
              <h1 className="font-display-serif text-xl font-semibold text-slate-900">
                All {passConfirmed.qtyInspected} units passed
              </h1>
            </div>
          </div>

          <div className="grid grid-cols-2 gap-3 rounded-xl border border-slate-200 bg-[#F8F9FB] p-3.5 text-xs">
            <div>
              <p className="text-slate-500">Work Center</p>
              <p className="font-semibold text-slate-900">{workCenter.code}</p>
            </div>
            <div>
              <p className="text-slate-500">Part / Lot</p>
              <p className="font-mono-num font-semibold text-slate-900">
                {passConfirmed.partNumber} · {passConfirmed.lotNumber}
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={resetForm}
            className="min-h-[48px] w-full rounded-xl bg-[var(--brand,#D97706)] px-4 py-3 text-sm font-semibold text-white hover:bg-[var(--brand-hover,#B45309)] cursor-pointer t-press t-focus"
          >
            Start next inspection
          </button>
        </div>
      </div>
    );
  }

  // Post-Submission Defect Receipt
  if (receipt) {
    const isCritical = receipt.severityResult.severity === "CRITICAL";
    return (
      <div className="space-y-4">
        <div
          className={`rounded-2xl border bg-white p-5 shadow-xs space-y-4 t-drawer-in ${
            isCritical ? "border-rose-300" : "border-slate-200"
          }`}
        >
          <div className="flex items-start justify-between gap-3">
            <div className="flex items-center gap-3">
              <div
                className={`flex h-10 w-10 items-center justify-center rounded-full border ${
                  isCritical
                    ? "border-rose-200 bg-rose-50 text-rose-700"
                    : "border-emerald-200 bg-emerald-50 text-emerald-700"
                }`}
              >
                {isCritical ? (
                  <AlertOctagon className="h-5 w-5" />
                ) : (
                  <CheckCircle2 className="h-5 w-5" />
                )}
              </div>
              <div>
                <p className="text-[11px] font-semibold uppercase tracking-wider text-slate-500">
                  NCR Logged &amp; Scored
                </p>
                <h1 className="font-mono-num text-lg font-bold text-slate-900">
                  {receipt.defect.ticketNumber}
                </h1>
              </div>
            </div>
            <SeverityBadge
              severity={receipt.severityResult.severity}
              score={receipt.severityResult.score}
              size="md"
              surface="light"
            />
          </div>

          <div className="grid grid-cols-2 gap-3 rounded-xl border border-slate-200 bg-[#F8F9FB] p-3.5 text-xs">
            <div>
              <p className="text-slate-500">Station</p>
              <p className="font-semibold text-slate-900">
                {receipt.defect.workCenter.code} · {receipt.defect.workCenter.name}
              </p>
            </div>
            <div>
              <p className="text-slate-500">Part / Defective</p>
              <p className="font-mono-num font-semibold text-slate-900">
                {receipt.defect.part.partNumber} ({receipt.defect.quantityAffected} pcs)
              </p>
            </div>
          </div>

          {/* Authoritative Severity Scorecard */}
          <div className="rounded-xl border border-slate-200 p-3.5 space-y-2">
            <div className="flex items-center justify-between text-xs">
              <span className="font-semibold uppercase tracking-wider text-slate-500 text-[10px]">
                Severity Scorecard
              </span>
              <span className="font-mono-num font-bold text-slate-900">
                {receipt.severityResult.score} / 100
              </span>
            </div>
            <div className="divide-y divide-slate-100">
              {receipt.severityResult.factors.map((f, idx) => (
                <div
                  key={idx}
                  className="flex items-center justify-between py-1.5 text-xs"
                >
                  <span className="text-slate-700">{f.label}</span>
                  <span className="font-mono-num font-semibold text-slate-900">
                    +{f.points}
                  </span>
                </div>
              ))}
            </div>
          </div>

          {/* Native SMS Escalation Bubble Preview */}
          {receipt.smsAlert && (
            <div className="rounded-xl border border-slate-200 bg-[#F8F9FB] p-3.5 space-y-2">
              <div className="flex items-center justify-between text-[11px]">
                <span className="font-semibold text-slate-900">
                  SMS paged to {receipt.smsAlert.recipientName}
                </span>
                <span className="font-mono-num text-emerald-700 font-semibold">
                  {receipt.smsAlert.status}
                </span>
              </div>
              <div className="rounded-2xl rounded-br-sm bg-[var(--brand,#D97706)] px-3.5 py-2.5 text-white">
                <pre className="whitespace-pre-wrap font-sans text-xs leading-relaxed">
                  {receipt.smsAlert.messageBody}
                </pre>
              </div>
              <p className="font-mono-num text-[10px] text-slate-400">
                SID: {receipt.smsAlert.messageSid} · {receipt.smsAlert.recipientPhone}
              </p>
            </div>
          )}

          <div className="flex flex-col gap-2">
            <button
              type="button"
              onClick={resetForm}
              className="min-h-[48px] w-full inline-flex items-center justify-center gap-2 rounded-xl bg-[var(--brand,#D97706)] px-4 py-3 text-sm font-semibold text-white hover:bg-[var(--brand-hover,#B45309)] cursor-pointer t-press t-focus"
            >
              <RotateCcw className="h-4 w-4" />
              Log another inspection
            </button>
            <Link
              href={`/disposition?ticket=${receipt.defect.ticketNumber}`}
              className="min-h-[44px] w-full inline-flex items-center justify-center gap-1.5 rounded-xl border border-slate-200 bg-white px-4 py-2.5 text-xs font-semibold text-slate-700 hover:bg-slate-50 cursor-pointer t-press t-focus"
            >
              Open in MRB Queue
              <ArrowRight className="h-3.5 w-3.5" />
            </Link>
          </div>
        </div>
      </div>
    );
  }

  return (
    <form onSubmit={handleSubmit} className="space-y-4">
      {/* Minimal Top Bar: Form Title Left + Editable Submitter Chip Right */}
      <header className="flex items-center justify-between gap-3 px-1">
        <div className="min-w-0">
          <h1 className="font-display-serif text-xl font-semibold tracking-tight text-slate-900 truncate">
            {workCenter.code} inspection
          </h1>
          <p className="text-xs text-slate-500 truncate">{workCenter.name}</p>
        </div>

        {editingOperator ? (
          <div className="flex items-center gap-1 shrink-0">
            <input
              type="text"
              value={operatorName}
              onChange={(e) => setOperatorName(e.target.value)}
              aria-label="Operator name"
              className="w-28 rounded-full border border-slate-300 bg-white px-2.5 py-1 text-xs font-medium text-slate-900 focus:border-[var(--brand,#D97706)] focus:outline-none"
              autoFocus
            />
            <button
              type="button"
              onClick={() => setEditingOperator(false)}
              aria-label="Save operator name"
              className="flex h-7 w-7 items-center justify-center rounded-full bg-[var(--brand,#D97706)] text-white cursor-pointer t-press t-focus"
            >
              <Check className="h-3.5 w-3.5" />
            </button>
          </div>
        ) : (
          <button
            type="button"
            onClick={() => setEditingOperator(true)}
            className="inline-flex items-center gap-1.5 rounded-full border border-slate-200 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 hover:border-slate-300 shrink-0 shadow-2xs cursor-pointer t-press t-focus"
          >
            <span className="flex h-5 w-5 items-center justify-center rounded-full bg-[var(--brand-soft,#FEF3C7)] text-[10px] font-bold text-[var(--brand-text,#92400E)]">
              {operatorName.slice(0, 1).toUpperCase()}
            </span>
            <span className="max-w-[92px] truncate">{operatorName}</span>
            <Pencil className="h-3 w-3 text-slate-400" />
          </button>
        )}
      </header>

      {error && (
        <div className="rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-xs font-medium text-rose-800 t-drawer-in">
          {error}
        </div>
      )}

      {/* Single-Column Inspection Card */}
      <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs space-y-4">
        {/* Part Number */}
        <div>
          <div className="flex items-center justify-between mb-1.5">
            <label
              htmlFor="part-select"
              className="text-xs font-semibold text-slate-700"
            >
              Part number
            </label>
            {selectedPart?.criticalToSafety && (
              <span className="rounded-full border border-rose-200 bg-rose-50 px-2 py-0.5 text-[10px] font-semibold text-rose-800">
                CTS Safety Part
              </span>
            )}
          </div>
          <select
            id="part-select"
            value={partId}
            onChange={(e) => setPartId(e.target.value)}
            className="min-h-[48px] w-full rounded-xl border border-slate-200 bg-[#F8F9FB] px-3.5 py-2.5 text-sm font-medium text-slate-900 focus:border-[var(--brand,#D97706)] focus:bg-white focus:outline-none"
          >
            {parts.map((p) => (
              <option key={p.id} value={p.id}>
                {p.partNumber} — {p.name} ({formatCurrency(p.unitMaterialCost)})
              </option>
            ))}
          </select>
        </div>

        {/* Serial / Lot */}
        <div>
          <label
            htmlFor="lot-input"
            className="block text-xs font-semibold text-slate-700 mb-1.5"
          >
            Serial / Lot
          </label>
          <input
            id="lot-input"
            type="text"
            required
            value={lotNumber}
            onChange={(e) => setLotNumber(e.target.value)}
            placeholder="LOT-261220-A"
            className="min-h-[48px] w-full rounded-xl border border-slate-200 bg-[#F8F9FB] px-3.5 py-2.5 font-mono-num text-sm font-medium text-slate-900 focus:border-[var(--brand,#D97706)] focus:bg-white focus:outline-none"
          />
        </div>

        {/* 2-Column Row: Work Center + Qty Inspected */}
        <div className="grid grid-cols-2 gap-3">
          <div className="min-w-0">
            <label
              htmlFor="wc-select"
              className="block text-xs font-semibold text-slate-700 mb-1.5"
            >
              Work center
            </label>
            <select
              id="wc-select"
              aria-label="Switch work center"
              value={workCenter.slug}
              onChange={(e) => router.push(`/inspect/${e.target.value}`)}
              className="min-h-[48px] w-full min-w-0 truncate rounded-xl border border-slate-200 bg-[#F8F9FB] px-3 py-2.5 text-sm font-medium text-slate-900 focus:border-[var(--brand,#D97706)] focus:bg-white focus:outline-none"
            >
              {allWorkCenters.map((wc) => (
                <option key={wc.id} value={wc.slug}>
                  {wc.code} · {wc.name}
                </option>
              ))}
            </select>
          </div>

          <div className="min-w-0">
            <label
              htmlFor="qty-inspected"
              className="block text-xs font-semibold text-slate-700 mb-1.5"
            >
              Qty inspected
            </label>
            <input
              id="qty-inspected"
              type="number"
              min={1}
              max={10000}
              value={qtyInspected}
              onChange={(e) =>
                setQtyInspected(Math.max(1, Number(e.target.value) || 1))
              }
              className="min-h-[48px] w-full rounded-xl border border-slate-200 bg-[#F8F9FB] px-3 py-2.5 font-mono-num text-sm font-semibold text-slate-900 focus:border-[var(--brand,#D97706)] focus:bg-white focus:outline-none"
            />
          </div>
        </div>

        {/* Segmented Defect Selector: 0 | 1 | 2 | 3+ */}
        <div>
          <div className="flex items-center justify-between mb-1.5">
            <span className="text-xs font-semibold text-slate-700">
              Defects found
            </span>
            <span className="font-mono-num text-[11px] text-slate-500">
              {defectBucket === "0"
                ? "Clean pass"
                : `${quantityAffected} defective ${quantityAffected === 1 ? "unit" : "units"}`}
            </span>
          </div>
          <div className="grid grid-cols-4 gap-2">
            {(["0", "1", "2", "3+"] as const).map((bucket) => {
              const active = defectBucket === bucket;
              return (
                <button
                  key={bucket}
                  type="button"
                  aria-pressed={active}
                  onClick={() => setDefectBucket(bucket)}
                  className={`min-h-[48px] rounded-xl border font-mono-num text-sm font-bold cursor-pointer t-press t-focus ${
                    active
                      ? "border-[var(--brand,#D97706)] bg-[var(--brand,#D97706)] text-white shadow-xs"
                      : "border-slate-200 bg-[#F8F9FB] text-slate-700 hover:bg-slate-100"
                  }`}
                >
                  {bucket}
                </button>
              );
            })}
          </div>

          {defectBucket === "3+" && (
            <div className="mt-2.5 flex items-center justify-between gap-3 rounded-xl border border-slate-200 bg-[#F8F9FB] px-3.5 py-2 t-drawer-in">
              <label
                htmlFor="exact-defect-qty"
                className="text-xs font-medium text-slate-600"
              >
                Exact defective count
              </label>
              <input
                id="exact-defect-qty"
                type="number"
                min={3}
                max={10000}
                value={exactDefectQty}
                onChange={(e) =>
                  setExactDefectQty(Math.max(3, Number(e.target.value) || 3))
                }
                className="w-24 rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-center font-mono-num text-sm font-bold text-slate-900 focus:border-[var(--brand,#D97706)] focus:outline-none"
              />
            </div>
          )}
        </div>

        {/* Defect Details (shown when defects > 0) */}
        {defectBucket !== "0" && (
          <div className="space-y-4 t-drawer-in">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label
                  htmlFor="defect-type"
                  className="block text-xs font-semibold text-slate-700 mb-1.5"
                >
                  Defect type
                </label>
                <select
                  id="defect-type"
                  value={defectType}
                  onChange={(e) => setDefectType(e.target.value)}
                  className="min-h-[48px] w-full rounded-xl border border-slate-200 bg-[#F8F9FB] px-3 py-2.5 text-sm font-medium text-slate-900 focus:border-[var(--brand,#D97706)] focus:bg-white focus:outline-none"
                >
                  {DEFECT_TYPES.map((dt) => (
                    <option key={dt.id} value={dt.id}>
                      {dt.shortLabel} ({dt.code})
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label
                  htmlFor="gauge-reading"
                  className="block text-xs font-semibold text-slate-700 mb-1.5"
                >
                  Measurement (optional)
                </label>
                <input
                  id="gauge-reading"
                  type="text"
                  value={measurementDeviation}
                  onChange={(e) => setMeasurementDeviation(e.target.value)}
                  placeholder="+0.18mm OOT"
                  className="min-h-[48px] w-full rounded-xl border border-slate-200 bg-[#F8F9FB] px-3 py-2.5 font-mono-num text-sm text-slate-900 placeholder:text-slate-400 focus:border-[var(--brand,#D97706)] focus:bg-white focus:outline-none"
                />
              </div>
            </div>

            {/* Compact Escalation Switches */}
            <div className="grid grid-cols-2 gap-2.5">
              <button
                type="button"
                aria-pressed={safetyImpact}
                onClick={() => setSafetyImpact((v) => !v)}
                className={`min-h-[48px] flex items-center justify-between rounded-xl border px-3 py-2.5 text-xs font-semibold cursor-pointer t-press t-focus ${
                  safetyImpact
                    ? "border-rose-300 bg-rose-50 text-rose-900"
                    : "border-slate-200 bg-[#F8F9FB] text-slate-700"
                }`}
              >
                <span>Safety hazard</span>
                <span
                  className={`rounded-full px-2 py-0.5 text-[10px] font-bold ${
                    safetyImpact
                      ? "bg-rose-600 text-white"
                      : "bg-slate-200 text-slate-600"
                  }`}
                >
                  {safetyImpact ? "YES" : "NO"}
                </span>
              </button>

              <button
                type="button"
                aria-pressed={lineStopRequired}
                onClick={() => setLineStopRequired((v) => !v)}
                className={`min-h-[48px] flex items-center justify-between rounded-xl border px-3 py-2.5 text-xs font-semibold cursor-pointer t-press t-focus ${
                  lineStopRequired
                    ? "border-amber-300 bg-amber-50 text-amber-950"
                    : "border-slate-200 bg-[#F8F9FB] text-slate-700"
                }`}
              >
                <span>Line stop</span>
                <span
                  className={`rounded-full px-2 py-0.5 text-[10px] font-bold ${
                    lineStopRequired
                      ? "bg-amber-600 text-white"
                      : "bg-slate-200 text-slate-600"
                  }`}
                >
                  {lineStopRequired ? "YES" : "NO"}
                </span>
              </button>
            </div>

            {/* Notes */}
            <div>
              <label
                htmlFor="notes-input"
                className="block text-xs font-semibold text-slate-700 mb-1.5"
              >
                Notes
              </label>
              <textarea
                id="notes-input"
                rows={2}
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
                placeholder="Where on the part, tool wear, or quick note…"
                className="w-full rounded-xl border border-slate-200 bg-[#F8F9FB] px-3.5 py-2.5 text-sm text-slate-900 placeholder:text-slate-400 focus:border-[var(--brand,#D97706)] focus:bg-white focus:outline-none"
              />
            </div>

            {/* Dashed + Add photo Drop/Tap Box */}
            <div>
              <input
                ref={fileInputRef}
                type="file"
                accept="image/*"
                capture="environment"
                onChange={handlePhotoUpload}
                className="hidden"
              />

              {photoUrl ? (
                <div className="relative overflow-hidden rounded-xl border border-slate-200 bg-slate-50 p-2">
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img
                    src={photoUrl}
                    alt="Defect photo preview"
                    className="max-h-48 w-full object-contain rounded-lg"
                  />
                  <button
                    type="button"
                    onClick={() => {
                      setPhotoUrl(null);
                      if (fileInputRef.current) fileInputRef.current.value = "";
                    }}
                    aria-label="Remove photo"
                    className="absolute right-3 top-3 rounded-full bg-slate-900/80 p-1.5 text-white hover:bg-rose-600 cursor-pointer t-press t-focus"
                  >
                    <X className="h-4 w-4" />
                  </button>
                </div>
              ) : (
                <button
                  type="button"
                  disabled={uploadingPhoto}
                  onClick={() => fileInputRef.current?.click()}
                  className="flex min-h-[76px] w-full items-center justify-center gap-2 rounded-xl border-2 border-dashed border-slate-300 bg-[#F8F9FB] px-4 py-4 text-sm font-semibold text-slate-600 hover:border-[var(--brand,#D97706)] hover:text-slate-900 cursor-pointer t-press t-focus"
                >
                  <Plus className="h-4 w-4" />
                  <Camera className="h-4 w-4" />
                  <span>{uploadingPhoto ? "Uploading photo…" : "Add photo"}</span>
                </button>
              )}
            </div>

            {/* Live Estimated Severity Bar */}
            {liveSeverity && (
              <div className="flex items-center justify-between gap-2 rounded-xl border border-slate-200 bg-[#F8F9FB] px-3.5 py-2.5">
                <div className="min-w-0">
                  <p className="text-xs font-semibold text-slate-800">
                    Estimated severity
                  </p>
                  {liveSeverity.requiresSmsEscalation && (
                    <p className="text-[11px] font-medium text-rose-700 truncate">
                      Pages {workCenter.shiftLeadName} via SMS
                    </p>
                  )}
                </div>
                <SeverityBadge
                  key={liveSeverity.score}
                  severity={liveSeverity.severity}
                  score={liveSeverity.score}
                  surface="light"
                  animatePop
                />
              </div>
            )}
          </div>
        )}

        {/* Full-Width Primary Brand-Accent CTA */}
        <button
          type="submit"
          disabled={submitting || uploadingPhoto}
          className="min-h-[52px] w-full rounded-xl bg-[var(--brand,#D97706)] px-5 py-3.5 text-sm font-semibold text-white hover:bg-[var(--brand-hover,#B45309)] disabled:opacity-50 shadow-xs cursor-pointer t-press t-focus"
        >
          {submitting
            ? "Submitting inspection…"
            : defectBucket === "0"
              ? "Submit clean pass"
              : "Submit inspection"}
        </button>
      </div>

      {/* Tiny Muted Footer Link */}
      <footer className="flex items-center justify-between px-1 text-[11px] text-slate-400">
        <span>
          {workCenter.department} · Lead {workCenter.shiftLeadName}
        </span>
        <Link href="/" className="font-medium text-slate-500 hover:text-slate-800">
          Dashboard
        </Link>
      </footer>
    </form>
  );
}
