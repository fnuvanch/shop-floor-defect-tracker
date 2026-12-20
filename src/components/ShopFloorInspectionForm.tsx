"use client";

import React, { useMemo, useRef, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  Camera,
  CheckCircle2,
  AlertOctagon,
  AlertTriangle,
  ShieldCheck,
  Upload,
  X,
  Search,
  Minus,
  Plus,
  BellRing,
  ArrowRight,
  RotateCcw,
  Wrench,
  MessageSquareText,
  Sun,
} from "lucide-react";
import { DEFECT_TYPES, SHIFTS, getCurrentShift, type ShiftId } from "@/lib/constants";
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
  const [shift, setShift] = useState<ShiftId>(initialShift);
  const [partId, setPartId] = useState<string>(parts[0]?.id ?? "");
  const [partSearch, setPartSearch] = useState<string>("");
  const [defectType, setDefectType] = useState<string>("DIMENSIONAL");
  const [quantityAffected, setQuantityAffected] = useState<number>(2);
  const [lotNumber, setLotNumber] = useState<string>(() => generateDefaultLot(initialShift));
  const [operatorName, setOperatorName] = useState<string>("");
  const [measurementDeviation, setMeasurementDeviation] = useState<string>("");
  const [safetyImpact, setSafetyImpact] = useState<boolean>(false);
  const [lineStopRequired, setLineStopRequired] = useState<boolean>(false);
  const [notes, setNotes] = useState<string>("");
  const [photoUrl, setPhotoUrl] = useState<string | null>(null);
  const [uploadingPhoto, setUploadingPhoto] = useState<boolean>(false);
  const [submitting, setSubmitting] = useState<boolean>(false);
  const [error, setError] = useState<string | null>(null);
  const [receipt, setReceipt] = useState<SubmissionReceipt | null>(null);

  const selectedPart = useMemo(
    () => parts.find((p) => p.id === partId) ?? parts[0],
    [parts, partId]
  );

  const filteredParts = useMemo(() => {
    const q = partSearch.trim().toLowerCase();
    if (!q) return parts;
    return parts.filter(
      (p) =>
        p.partNumber.toLowerCase().includes(q) ||
        p.name.toLowerCase().includes(q) ||
        p.customer.toLowerCase().includes(q)
    );
  }, [parts, partSearch]);

  // Live preview of backend severity scoring using PlantConfig rules
  const liveSeverity = useMemo(() => {
    if (!selectedPart) return null;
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

    if (operatorName.trim().length < 2) {
      setError("Please enter your Operator Name or Badge ID.");
      return;
    }
    if (notes.trim().length < 3) {
      setError("Please add a brief description of the observed defect.");
      return;
    }

    setSubmitting(true);
    try {
      const res = await fetch("/api/defects", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          workCenterId: workCenter.id,
          partId: selectedPart.id,
          lotNumber,
          operatorName: operatorName.trim(),
          shift,
          defectType,
          quantityAffected,
          measurementDeviation: measurementDeviation.trim() || null,
          safetyImpact,
          lineStopRequired,
          notes: notes.trim(),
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
    setQuantityAffected(1);
    setMeasurementDeviation("");
    setSafetyImpact(false);
    setLineStopRequired(false);
    setNotes("");
    setPhotoUrl(null);
    setError(null);
    if (fileInputRef.current) fileInputRef.current.value = "";
  }

  // Post-submission confirmation screen with Severity Scorecard & Twilio SMS Alert confirmation
  if (receipt) {
    const isCritical = receipt.severityResult.severity === "CRITICAL";
    return (
      <div className="space-y-4 text-slate-950">
        <div
          className={`rounded-2xl border-2 p-5 shadow-sm ${
            isCritical
              ? "border-red-600 bg-red-50"
              : "border-emerald-600 bg-white"
          }`}
        >
          <div className="flex items-start justify-between gap-3">
            <div className="flex items-center gap-3">
              <div
                className={`flex h-12 w-12 items-center justify-center rounded-xl ${
                  isCritical
                    ? "bg-red-600 text-white"
                    : "bg-emerald-600 text-white"
                }`}
              >
                {isCritical ? (
                  <AlertOctagon className="h-6 w-6" />
                ) : (
                  <CheckCircle2 className="h-6 w-6" />
                )}
              </div>
              <div>
                <p className="text-xs font-bold uppercase tracking-wider text-slate-600">
                  Defect Logged &amp; Scored
                </p>
                <h1 className="font-mono-num text-xl font-bold text-slate-950">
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

          <div className="mt-4 grid grid-cols-2 gap-3 rounded-xl bg-white p-3.5 border-2 border-slate-300 text-xs">
            <div>
              <p className="font-semibold text-slate-500">Work Center</p>
              <p className="font-bold text-slate-950">
                {receipt.defect.workCenter.code} • {receipt.defect.workCenter.name}
              </p>
            </div>
            <div>
              <p className="font-semibold text-slate-500">Part Number</p>
              <p className="font-mono-num font-bold text-slate-950">
                {receipt.defect.part.partNumber} ({receipt.defect.quantityAffected} pcs)
              </p>
            </div>
            <div>
              <p className="font-semibold text-slate-500">Lot / Batch</p>
              <p className="font-mono-num font-bold text-slate-950">
                {receipt.defect.lotNumber}
              </p>
            </div>
            <div>
              <p className="font-semibold text-slate-500">MRB Status</p>
              <p className="font-bold text-amber-800">Queued for Lead Disposition</p>
            </div>
          </div>

          {/* Severity Engine Factor Breakdown */}
          <div className="mt-4 rounded-xl bg-white p-4 border-2 border-slate-300">
            <div className="flex items-center justify-between mb-2">
              <h2 className="text-xs font-bold uppercase tracking-wider text-slate-700">
                Backend Severity Engine Scorecard
              </h2>
              <span className="font-mono-num text-sm font-bold text-slate-950">
                {receipt.severityResult.score} / 100
              </span>
            </div>
            <div className="space-y-1.5">
              {receipt.severityResult.factors.map((f, idx) => (
                <div
                  key={idx}
                  className="flex items-center justify-between text-xs py-1.5 border-b border-slate-200 last:border-0"
                >
                  <div>
                    <span className="font-bold text-slate-900">{f.label}</span>
                    <span className="ml-1.5 text-slate-600">— {f.detail}</span>
                  </div>
                  <span className="font-mono-num font-bold text-slate-950">
                    +{f.points}
                  </span>
                </div>
              ))}
            </div>
          </div>

          {/* Simulated Twilio SMS Alert Card */}
          {receipt.smsAlert && (
            <div className="mt-4 rounded-xl border-2 border-red-400 bg-slate-950 p-4 text-white shadow-sm">
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <BellRing className="h-4 w-4 text-red-400 animate-pulse" />
                  <span className="text-xs font-bold uppercase tracking-wider text-red-400">
                    Twilio SMS Escalation Dispatched
                  </span>
                </div>
                <span className="rounded bg-emerald-500/20 px-2 py-0.5 font-mono-num text-[10px] font-semibold text-emerald-300">
                  {receipt.smsAlert.provider} • {receipt.smsAlert.status}
                </span>
              </div>
              <p className="mt-2 text-xs text-slate-300">
                Shift Lead Paged:{" "}
                <strong className="text-white">{receipt.smsAlert.recipientName}</strong>{" "}
                <span className="font-mono-num text-slate-400">
                  ({receipt.smsAlert.recipientPhone})
                </span>
              </p>
              <pre className="mt-2.5 whitespace-pre-wrap rounded-lg bg-slate-900 p-3 font-mono-num text-[11px] leading-relaxed text-slate-200 border border-slate-800">
                {receipt.smsAlert.messageBody}
              </pre>
              <p className="mt-2 font-mono-num text-[10px] text-slate-400">
                Message SID: {receipt.smsAlert.messageSid}
              </p>
            </div>
          )}

          <div className="mt-5 flex flex-col gap-2.5 sm:flex-row">
            <button
              type="button"
              onClick={resetForm}
              className="flex-1 min-h-[52px] inline-flex items-center justify-center gap-2 rounded-xl bg-slate-950 px-4 py-3.5 text-sm font-bold text-white hover:bg-slate-800"
            >
              <RotateCcw className="h-4 w-4" />
              Log Another Defect ({workCenter.code})
            </button>
            <Link
              href={`/disposition?ticket=${receipt.defect.ticketNumber}`}
              className="flex-1 min-h-[52px] inline-flex items-center justify-center gap-2 rounded-xl border-2 border-slate-300 bg-white px-4 py-3.5 text-sm font-bold text-slate-950 hover:bg-slate-50"
            >
              Open in MRB Queue
              <ArrowRight className="h-4 w-4" />
            </Link>
          </div>
        </div>
      </div>
    );
  }

  return (
    <form onSubmit={handleSubmit} className="space-y-4 pb-10 text-slate-950">
      {/* Work Center QR Daylight Banner */}
      <div className="overflow-hidden rounded-2xl border-2 border-slate-300 bg-white p-4 shadow-xs">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex flex-wrap items-center gap-1.5">
            <span className="inline-flex items-center gap-1.5 rounded-full bg-amber-100 border border-amber-400 px-2.5 py-1 text-[11px] font-extrabold uppercase tracking-wider text-amber-950">
              <Sun className="h-3.5 w-3.5 text-amber-700" />
              HIGH-VISIBILITY DAYLIGHT MODE
            </span>
            <span className="inline-flex items-center gap-1 rounded-full bg-emerald-50 border border-emerald-300 px-2.5 py-1 text-[11px] font-bold uppercase tracking-wider text-emerald-800">
              <ShieldCheck className="h-3.5 w-3.5" />
              Login-Free QR Station
            </span>
          </div>

          <select
            aria-label="Switch work center"
            value={workCenter.slug}
            onChange={(e) => router.push(`/inspect/${e.target.value}`)}
            className="min-h-[40px] w-full max-w-full min-w-0 sm:w-auto truncate rounded-xl border-2 border-slate-300 bg-slate-50 px-3 py-1.5 text-xs font-bold text-slate-900 focus:border-slate-950 focus:outline-none"
          >
            {allWorkCenters.map((wc) => (
              <option key={wc.id} value={wc.slug}>
                Switch: {wc.code} — {wc.name}
              </option>
            ))}
          </select>
        </div>

        <div className="mt-3.5 flex items-start justify-between gap-3">
          <div>
            <div className="flex items-center gap-2">
              <span className="rounded-md bg-slate-950 px-2.5 py-1 font-mono-num text-xs font-extrabold text-amber-400">
                {workCenter.code}
              </span>
              <h1 className="text-xl font-extrabold text-slate-950 leading-tight">
                {workCenter.name}
              </h1>
            </div>
            <p className="mt-1.5 text-xs font-medium text-slate-700">
              {workCenter.department} • Shift Lead:{" "}
              <strong className="text-slate-950">{workCenter.shiftLeadName}</strong> (
              <span className="font-mono-num font-semibold text-slate-900">
                {workCenter.shiftLeadPhone}
              </span>
              )
            </p>
          </div>
        </div>
      </div>

      {error && (
        <div className="rounded-xl border-2 border-red-500 bg-red-50 px-4 py-3 text-sm font-bold text-red-800">
          {error}
        </div>
      )}

      {/* Step 1: Part Number Selection */}
      <section className="rounded-2xl border-2 border-slate-300 bg-white p-4 shadow-xs space-y-3">
        <div className="flex items-center justify-between">
          <h2 className="text-sm font-extrabold text-slate-950">
            1. Select Part Number
          </h2>
          {selectedPart && (
            <span className="font-mono-num text-xs font-bold text-slate-700">
              Unit Cost: {formatCurrency(selectedPart.unitMaterialCost)}
            </span>
          )}
        </div>

        <div className="relative">
          <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-500" />
          <input
            type="text"
            value={partSearch}
            onChange={(e) => setPartSearch(e.target.value)}
            placeholder="Search part number, name, or customer…"
            className="min-h-[48px] w-full rounded-xl border-2 border-slate-300 bg-slate-50 py-2.5 pl-10 pr-3 text-sm font-medium text-slate-950 placeholder:text-slate-500 focus:border-slate-950 focus:bg-white focus:outline-none"
          />
        </div>

        <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2 max-h-60 overflow-y-auto pr-0.5">
          {filteredParts.map((p) => {
            const active = p.id === selectedPart?.id;
            return (
              <button
                key={p.id}
                type="button"
                onClick={() => setPartId(p.id)}
                className={`min-h-[68px] rounded-xl border-2 p-3 text-left transition-all ${
                  active
                    ? "border-slate-950 bg-slate-950 text-white shadow-xs"
                    : "border-slate-300 bg-white text-slate-950 hover:border-slate-500"
                }`}
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="font-mono-num text-xs font-extrabold">
                    {p.partNumber}
                  </span>
                  {p.criticalToSafety && (
                    <span
                      className={`rounded px-1.5 py-0.5 text-[10px] font-extrabold uppercase ${
                        active
                          ? "bg-red-500 text-white"
                          : "bg-red-100 text-red-800 border border-red-300"
                      }`}
                    >
                      CTS Safety
                    </span>
                  )}
                </div>
                <p
                  className={`mt-1 text-xs font-bold truncate ${
                    active ? "text-slate-100" : "text-slate-900"
                  }`}
                >
                  {p.name}
                </p>
                <p
                  className={`text-[11px] font-medium truncate ${
                    active ? "text-slate-300" : "text-slate-600"
                  }`}
                >
                  {p.customer} • {formatCurrency(p.unitMaterialCost)}/ea
                </p>
              </button>
            );
          })}
        </div>
      </section>

      {/* Step 2: Operator, Shift & Lot */}
      <section className="rounded-2xl border-2 border-slate-300 bg-white p-4 shadow-xs space-y-3">
        <h2 className="text-sm font-extrabold text-slate-950">
          2. Shift &amp; Batch Info
        </h2>

        <div className="grid grid-cols-3 gap-2">
          {SHIFTS.map((s) => (
            <button
              key={s.id}
              type="button"
              onClick={() => {
                setShift(s.id);
                setLotNumber(generateDefaultLot(s.id));
              }}
              className={`min-h-[54px] rounded-xl border-2 py-2.5 px-2 text-center transition-colors ${
                shift === s.id
                  ? "border-slate-950 bg-slate-950 text-white"
                  : "border-slate-300 bg-slate-50 text-slate-900 hover:border-slate-500"
              }`}
            >
              <p className="text-xs font-extrabold">{s.shortLabel}</p>
              <p
                className={`text-[10px] font-medium ${
                  shift === s.id ? "text-slate-300" : "text-slate-600"
                }`}
              >
                {s.hours}
              </p>
            </button>
          ))}
        </div>

        <div className="grid gap-3 sm:grid-cols-2">
          <div>
            <label className="block text-xs font-bold text-slate-800 mb-1">
              Operator Name / Badge ID *
            </label>
            <input
              type="text"
              required
              value={operatorName}
              onChange={(e) => setOperatorName(e.target.value)}
              placeholder="e.g., J. Morales (OP-1042)"
              className="min-h-[48px] w-full rounded-xl border-2 border-slate-300 bg-white px-3.5 py-2.5 text-sm font-medium text-slate-950 placeholder:text-slate-400 focus:border-slate-950 focus:outline-none"
            />
          </div>
          <div>
            <label className="block text-xs font-bold text-slate-800 mb-1">
              Lot / Work Order # *
            </label>
            <input
              type="text"
              required
              value={lotNumber}
              onChange={(e) => setLotNumber(e.target.value)}
              className="min-h-[48px] w-full rounded-xl border-2 border-slate-300 bg-white px-3.5 py-2.5 font-mono-num text-sm font-bold text-slate-950 focus:border-slate-950 focus:outline-none"
            />
          </div>
        </div>
      </section>

      {/* Step 3: Defect Mode, Quantity & Severity Flags */}
      <section className="rounded-2xl border-2 border-slate-300 bg-white p-4 shadow-xs space-y-4">
        <h2 className="text-sm font-extrabold text-slate-950">
          3. Defect Classification &amp; Risk
        </h2>

        <div className="grid grid-cols-2 gap-2.5">
          {DEFECT_TYPES.map((dt) => {
            const active = defectType === dt.id;
            return (
              <button
                key={dt.id}
                type="button"
                onClick={() => setDefectType(dt.id)}
                className={`min-h-[76px] rounded-xl border-2 p-3 text-left transition-all ${
                  active
                    ? "border-amber-600 bg-amber-100 ring-1 ring-amber-500"
                    : "border-slate-300 bg-white hover:border-slate-500"
                }`}
              >
                <div className="flex items-center justify-between">
                  <span className="font-mono-num text-[10px] font-bold text-slate-600">
                    {dt.code}
                  </span>
                </div>
                <p className="mt-0.5 text-xs font-extrabold text-slate-950">
                  {dt.shortLabel}
                </p>
                <p className="mt-0.5 text-[11px] font-medium leading-snug text-slate-700 line-clamp-2">
                  {dt.description}
                </p>
              </button>
            );
          })}
        </div>

        {/* Quantity Stepper + Measurement Deviation */}
        <div className="grid gap-3 sm:grid-cols-2">
          <div>
            <label className="block text-xs font-bold text-slate-800 mb-1">
              Quantity Affected (pcs)
            </label>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => setQuantityAffected((q) => Math.max(1, q - 1))}
                className="flex h-12 w-12 items-center justify-center rounded-xl border-2 border-slate-300 bg-slate-100 text-slate-950 active:bg-slate-200"
                aria-label="Decrease quantity"
              >
                <Minus className="h-5 w-5" />
              </button>
              <input
                type="number"
                min={1}
                max={10000}
                value={quantityAffected}
                onChange={(e) =>
                  setQuantityAffected(Math.max(1, Number(e.target.value) || 1))
                }
                className="h-12 flex-1 rounded-xl border-2 border-slate-300 bg-white text-center font-mono-num text-lg font-extrabold text-slate-950 focus:border-slate-950 focus:outline-none"
              />
              <button
                type="button"
                onClick={() => setQuantityAffected((q) => q + 1)}
                className="flex h-12 w-12 items-center justify-center rounded-xl border-2 border-slate-300 bg-slate-100 text-slate-950 active:bg-slate-200"
                aria-label="Increase quantity"
              >
                <Plus className="h-5 w-5" />
              </button>
            </div>
          </div>

          <div>
            <label className="block text-xs font-bold text-slate-800 mb-1">
              Gauge / Measurement Reading (optional)
            </label>
            <input
              type="text"
              value={measurementDeviation}
              onChange={(e) => setMeasurementDeviation(e.target.value)}
              placeholder="e.g., +0.18mm OOT or Ra 3.4 µm"
              className="h-12 w-full rounded-xl border-2 border-slate-300 bg-white px-3.5 text-sm font-medium text-slate-950 placeholder:text-slate-400 focus:border-slate-950 focus:outline-none"
            />
          </div>
        </div>

        {/* Gloved-Hand Escalation Toggles */}
        <div className="grid gap-2.5 sm:grid-cols-2">
          <button
            type="button"
            onClick={() => setSafetyImpact((v) => !v)}
            className={`min-h-[64px] flex items-center justify-between rounded-xl border-2 p-3.5 text-left transition-all ${
              safetyImpact
                ? "border-red-600 bg-red-50 text-red-950"
                : "border-slate-300 bg-slate-50 text-slate-900"
            }`}
          >
            <div className="flex items-center gap-2.5">
              <AlertOctagon
                className={`h-5 w-5 shrink-0 ${
                  safetyImpact ? "text-red-600" : "text-slate-500"
                }`}
              />
              <div>
                <p className="text-xs font-extrabold">Safety / Containment Hazard</p>
                <p className="text-[11px] font-medium opacity-85">
                  Field failure or CTS risk
                </p>
              </div>
            </div>
            <span
              className={`rounded-full px-2.5 py-1 text-[11px] font-extrabold uppercase ${
                safetyImpact
                  ? "bg-red-600 text-white"
                  : "bg-slate-200 text-slate-700"
              }`}
            >
              {safetyImpact ? "YES" : "NO"}
            </span>
          </button>

          <button
            type="button"
            onClick={() => setLineStopRequired((v) => !v)}
            className={`min-h-[64px] flex items-center justify-between rounded-xl border-2 p-3.5 text-left transition-all ${
              lineStopRequired
                ? "border-amber-600 bg-amber-100 text-amber-950"
                : "border-slate-300 bg-slate-50 text-slate-900"
            }`}
          >
            <div className="flex items-center gap-2.5">
              <Wrench
                className={`h-5 w-5 shrink-0 ${
                  lineStopRequired ? "text-amber-700" : "text-slate-500"
                }`}
              />
              <div>
                <p className="text-xs font-extrabold">Line Stop Required</p>
                <p className="text-[11px] font-medium opacity-85">
                  Machine / cell halted
                </p>
              </div>
            </div>
            <span
              className={`rounded-full px-2.5 py-1 text-[11px] font-extrabold uppercase ${
                lineStopRequired
                  ? "bg-amber-600 text-white"
                  : "bg-slate-200 text-slate-700"
              }`}
            >
              {lineStopRequired ? "YES" : "NO"}
            </span>
          </button>
        </div>
      </section>

      {/* Step 4: Photo Upload & Operator Notes */}
      <section className="rounded-2xl border-2 border-slate-300 bg-white p-4 shadow-xs space-y-3">
        <h2 className="text-sm font-extrabold text-slate-950">
          4. Photo Evidence &amp; Notes
        </h2>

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
            <div className="relative overflow-hidden rounded-xl border-2 border-slate-300 bg-slate-900">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src={photoUrl}
                alt="Uploaded defect evidence"
                className="max-h-56 w-full object-contain"
              />
              <button
                type="button"
                onClick={() => {
                  setPhotoUrl(null);
                  if (fileInputRef.current) fileInputRef.current.value = "";
                }}
                className="absolute right-2 top-2 rounded-full bg-slate-950/90 p-2 text-white hover:bg-red-600"
                aria-label="Remove photo"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
          ) : (
            <button
              type="button"
              disabled={uploadingPhoto}
              onClick={() => fileInputRef.current?.click()}
              className="flex min-h-[112px] w-full flex-col items-center justify-center gap-2 rounded-xl border-2 border-dashed border-slate-400 bg-slate-50 px-4 py-6 text-slate-800 hover:border-slate-900 hover:bg-slate-100 transition-colors"
            >
              <div className="flex items-center gap-2 text-slate-950">
                <Camera className="h-6 w-6" />
                <Upload className="h-4 w-4 text-slate-600" />
              </div>
              <p className="text-xs font-extrabold">
                {uploadingPhoto
                  ? "Uploading inspection photo…"
                  : "Tap to Take Photo or Upload Defect Image"}
              </p>
              <p className="text-[11px] font-medium text-slate-600">
                JPG, PNG, or WebP up to 5 MB
              </p>
            </button>
          )}
        </div>

        <div>
          <label className="block text-xs font-bold text-slate-800 mb-1">
            Operator Observation Notes *
          </label>
          <textarea
            rows={3}
            required
            value={notes}
            onChange={(e) => setNotes(e.target.value)}
            placeholder="Describe defect location, gauge reading, suspected tool wear, or containment action taken…"
            className="w-full rounded-xl border-2 border-slate-300 bg-white px-3.5 py-2.5 text-sm font-medium text-slate-950 placeholder:text-slate-400 focus:border-slate-950 focus:outline-none"
          />
        </div>
      </section>

      {/* Live Projected Severity Preview + Submit CTA */}
      {liveSeverity && (
        <div
          className={`rounded-2xl border-2 p-4 ${
            liveSeverity.severity === "CRITICAL"
              ? "border-red-500 bg-red-50"
              : liveSeverity.severity === "MAJOR"
                ? "border-amber-500 bg-amber-50"
                : "border-sky-400 bg-sky-50"
          }`}
        >
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <AlertTriangle
                className={`h-4 w-4 ${
                  liveSeverity.severity === "CRITICAL"
                    ? "text-red-700"
                    : liveSeverity.severity === "MAJOR"
                      ? "text-amber-700"
                      : "text-sky-700"
                }`}
              />
              <span className="text-xs font-extrabold text-slate-950">
                Projected Severity Assessment
              </span>
            </div>
            <SeverityBadge
              severity={liveSeverity.severity}
              score={liveSeverity.score}
              size="md"
              surface="light"
            />
          </div>
          {liveSeverity.requiresSmsEscalation && (
            <p className="mt-2 flex items-center gap-1.5 text-xs font-bold text-red-800">
              <MessageSquareText className="h-3.5 w-3.5 shrink-0" />
              Submitting will immediately dispatch a Twilio SMS alert to{" "}
              {workCenter.shiftLeadName} ({workCenter.shiftLeadPhone}).
            </p>
          )}
        </div>
      )}

      <button
        type="submit"
        disabled={submitting || uploadingPhoto}
        className={`min-h-[58px] w-full rounded-2xl px-5 py-4 text-base font-extrabold text-white shadow-md transition-all disabled:opacity-50 ${
          liveSeverity?.severity === "CRITICAL"
            ? "bg-red-600 hover:bg-red-700"
            : "bg-slate-950 hover:bg-slate-800"
        }`}
      >
        {submitting
          ? "Scoring Defect & Saving…"
          : liveSeverity?.severity === "CRITICAL"
            ? "Submit Critical Defect & Page Shift Lead"
            : "Submit Shop Floor Inspection"}
      </button>
    </form>
  );
}
