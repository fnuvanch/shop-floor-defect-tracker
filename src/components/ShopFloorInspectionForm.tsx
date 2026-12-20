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
} from "lucide-react";
import { DEFECT_TYPES, SHIFTS, getCurrentShift, type ShiftId } from "@/lib/constants";
import { calculateSeverity, type SeverityFactor } from "@/lib/severity-engine";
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
}: {
  workCenter: WorkCenterRecord;
  allWorkCenters: WorkCenterRecord[];
  parts: PartRecord[];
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

  // Live preview of backend severity scoring (authoritative scoring still runs server-side!)
  const liveSeverity = useMemo(() => {
    if (!selectedPart) return null;
    return calculateSeverity({
      defectType,
      quantityAffected,
      safetyImpact,
      lineStopRequired,
      partCriticalToSafety: selectedPart.criticalToSafety,
      unitMaterialCost: selectedPart.unitMaterialCost,
    });
  }, [
    defectType,
    quantityAffected,
    safetyImpact,
    lineStopRequired,
    selectedPart,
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
      <div className="space-y-4">
        <div
          className={`rounded-2xl border-2 p-5 shadow-sm ${
            isCritical
              ? "border-red-500 bg-red-50/70"
              : "border-emerald-500 bg-white"
          }`}
        >
          <div className="flex items-start justify-between gap-3">
            <div className="flex items-center gap-3">
              <div
                className={`flex h-11 w-11 items-center justify-center rounded-xl ${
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
                <p className="text-xs font-bold uppercase tracking-wider text-slate-500">
                  Defect Logged &amp; Scored
                </p>
                <h1 className="font-mono-num text-xl font-bold text-slate-900">
                  {receipt.defect.ticketNumber}
                </h1>
              </div>
            </div>
            <SeverityBadge
              severity={receipt.severityResult.severity}
              score={receipt.severityResult.score}
              size="md"
            />
          </div>

          <div className="mt-4 grid grid-cols-2 gap-3 rounded-xl bg-white p-3.5 border border-slate-200 text-xs">
            <div>
              <p className="text-slate-500">Work Center</p>
              <p className="font-semibold text-slate-900">
                {receipt.defect.workCenter.code} • {receipt.defect.workCenter.name}
              </p>
            </div>
            <div>
              <p className="text-slate-500">Part Number</p>
              <p className="font-mono-num font-semibold text-slate-900">
                {receipt.defect.part.partNumber} ({receipt.defect.quantityAffected} pcs)
              </p>
            </div>
            <div>
              <p className="text-slate-500">Lot / Batch</p>
              <p className="font-mono-num font-semibold text-slate-900">
                {receipt.defect.lotNumber}
              </p>
            </div>
            <div>
              <p className="text-slate-500">MRB Status</p>
              <p className="font-semibold text-amber-700">Queued for Lead Disposition</p>
            </div>
          </div>

          {/* Severity Engine Factor Breakdown */}
          <div className="mt-4 rounded-xl bg-white p-4 border border-slate-200">
            <div className="flex items-center justify-between mb-2">
              <h2 className="text-xs font-bold uppercase tracking-wider text-slate-700">
                Backend Severity Engine Scorecard
              </h2>
              <span className="font-mono-num text-sm font-bold text-slate-900">
                {receipt.severityResult.score} / 100
              </span>
            </div>
            <div className="space-y-1.5">
              {receipt.severityResult.factors.map((f, idx) => (
                <div
                  key={idx}
                  className="flex items-center justify-between text-xs py-1 border-b border-slate-100 last:border-0"
                >
                  <div>
                    <span className="font-semibold text-slate-800">{f.label}</span>
                    <span className="ml-1.5 text-slate-500">— {f.detail}</span>
                  </div>
                  <span className="font-mono-num font-bold text-slate-900">
                    +{f.points}
                  </span>
                </div>
              ))}
            </div>
          </div>

          {/* Simulated Twilio SMS Alert Card */}
          {receipt.smsAlert && (
            <div className="mt-4 rounded-xl border border-red-300 bg-slate-950 p-4 text-white shadow-sm">
              <div className="flex items-center justify-between">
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
              <p className="mt-2 font-mono-num text-[10px] text-slate-500">
                Message SID: {receipt.smsAlert.messageSid}
              </p>
            </div>
          )}

          <div className="mt-5 flex flex-col gap-2.5 sm:flex-row">
            <button
              type="button"
              onClick={resetForm}
              className="flex-1 inline-flex items-center justify-center gap-2 rounded-xl bg-slate-900 px-4 py-3.5 text-sm font-bold text-white hover:bg-slate-800"
            >
              <RotateCcw className="h-4 w-4" />
              Log Another Defect ({workCenter.code})
            </button>
            <Link
              href={`/disposition?ticket=${receipt.defect.ticketNumber}`}
              className="flex-1 inline-flex items-center justify-center gap-2 rounded-xl border border-slate-300 bg-white px-4 py-3.5 text-sm font-bold text-slate-800 hover:bg-slate-50"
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
    <form onSubmit={handleSubmit} className="space-y-4 pb-8">
      {/* Work Center QR Banner */}
      <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-xs">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <span className="inline-flex items-center gap-1.5 rounded-full bg-emerald-50 border border-emerald-200 px-2.5 py-0.5 text-[11px] font-bold uppercase tracking-wider text-emerald-700">
            <ShieldCheck className="h-3.5 w-3.5" />
            Login-Free QR Station
          </span>
          <select
            aria-label="Switch work center"
            value={workCenter.slug}
            onChange={(e) => router.push(`/inspect/${e.target.value}`)}
            className="rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-1 text-xs font-semibold text-slate-700"
          >
            {allWorkCenters.map((wc) => (
              <option key={wc.id} value={wc.slug}>
                Switch: {wc.code} — {wc.name}
              </option>
            ))}
          </select>
        </div>

        <div className="mt-3 flex items-start justify-between gap-3">
          <div>
            <div className="flex items-center gap-2">
              <span className="rounded-md bg-slate-900 px-2 py-0.5 font-mono-num text-xs font-bold text-amber-400">
                {workCenter.code}
              </span>
              <h1 className="text-lg font-bold text-slate-900 leading-tight">
                {workCenter.name}
              </h1>
            </div>
            <p className="mt-1 text-xs text-slate-500">
              {workCenter.department} • Lead: {workCenter.shiftLeadName} (
              <span className="font-mono-num">{workCenter.shiftLeadPhone}</span>)
            </p>
          </div>
        </div>
      </div>

      {error && (
        <div className="rounded-xl border border-red-300 bg-red-50 px-4 py-3 text-sm font-medium text-red-700">
          {error}
        </div>
      )}

      {/* Step 1: Part Number Selection */}
      <section className="rounded-2xl border border-slate-200 bg-white p-4 shadow-xs space-y-3">
        <div className="flex items-center justify-between">
          <h2 className="text-sm font-bold text-slate-900">1. Select Part Number</h2>
          {selectedPart && (
            <span className="font-mono-num text-xs font-semibold text-slate-500">
              Unit Cost: {formatCurrency(selectedPart.unitMaterialCost)}
            </span>
          )}
        </div>

        <div className="relative">
          <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
          <input
            type="text"
            value={partSearch}
            onChange={(e) => setPartSearch(e.target.value)}
            placeholder="Search part number, name, or customer…"
            className="w-full rounded-xl border border-slate-200 bg-slate-50 py-2.5 pl-9 pr-3 text-sm text-slate-900 placeholder:text-slate-400 focus:border-slate-900 focus:bg-white focus:outline-none"
          />
        </div>

        <div className="grid grid-cols-1 gap-2 sm:grid-cols-2 max-h-56 overflow-y-auto pr-0.5">
          {filteredParts.map((p) => {
            const active = p.id === selectedPart?.id;
            return (
              <button
                key={p.id}
                type="button"
                onClick={() => setPartId(p.id)}
                className={`rounded-xl border p-3 text-left transition-all ${
                  active
                    ? "border-slate-900 bg-slate-900 text-white shadow-xs"
                    : "border-slate-200 bg-white hover:border-slate-300"
                }`}
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="font-mono-num text-xs font-bold">
                    {p.partNumber}
                  </span>
                  {p.criticalToSafety && (
                    <span
                      className={`rounded px-1.5 py-0.5 text-[10px] font-bold uppercase ${
                        active
                          ? "bg-red-500 text-white"
                          : "bg-red-50 text-red-700 border border-red-200"
                      }`}
                    >
                      CTS Safety
                    </span>
                  )}
                </div>
                <p
                  className={`mt-1 text-xs font-medium truncate ${
                    active ? "text-slate-100" : "text-slate-800"
                  }`}
                >
                  {p.name}
                </p>
                <p
                  className={`text-[11px] truncate ${
                    active ? "text-slate-400" : "text-slate-500"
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
      <section className="rounded-2xl border border-slate-200 bg-white p-4 shadow-xs space-y-3">
        <h2 className="text-sm font-bold text-slate-900">2. Shift &amp; Batch Info</h2>

        <div className="grid grid-cols-3 gap-2">
          {SHIFTS.map((s) => (
            <button
              key={s.id}
              type="button"
              onClick={() => {
                setShift(s.id);
                setLotNumber(generateDefaultLot(s.id));
              }}
              className={`rounded-xl border py-2.5 px-2 text-center transition-colors ${
                shift === s.id
                  ? "border-slate-900 bg-slate-900 text-white"
                  : "border-slate-200 bg-slate-50 text-slate-700 hover:bg-slate-100"
              }`}
            >
              <p className="text-xs font-bold">{s.shortLabel}</p>
              <p
                className={`text-[10px] ${
                  shift === s.id ? "text-slate-300" : "text-slate-500"
                }`}
              >
                {s.hours}
              </p>
            </button>
          ))}
        </div>

        <div className="grid gap-3 sm:grid-cols-2">
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">
              Operator Name / Badge ID *
            </label>
            <input
              type="text"
              required
              value={operatorName}
              onChange={(e) => setOperatorName(e.target.value)}
              placeholder="e.g., J. Morales (OP-1042)"
              className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2.5 text-sm text-slate-900 focus:border-slate-900 focus:outline-none"
            />
          </div>
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">
              Lot / Work Order # *
            </label>
            <input
              type="text"
              required
              value={lotNumber}
              onChange={(e) => setLotNumber(e.target.value)}
              className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2.5 font-mono-num text-sm text-slate-900 focus:border-slate-900 focus:outline-none"
            />
          </div>
        </div>
      </section>

      {/* Step 3: Defect Mode, Quantity & Severity Flags */}
      <section className="rounded-2xl border border-slate-200 bg-white p-4 shadow-xs space-y-4">
        <h2 className="text-sm font-bold text-slate-900">
          3. Defect Classification &amp; Risk
        </h2>

        <div className="grid grid-cols-2 gap-2">
          {DEFECT_TYPES.map((dt) => {
            const active = defectType === dt.id;
            return (
              <button
                key={dt.id}
                type="button"
                onClick={() => setDefectType(dt.id)}
                className={`rounded-xl border p-3 text-left transition-all ${
                  active
                    ? "border-amber-500 bg-amber-50 ring-1 ring-amber-500"
                    : "border-slate-200 bg-white hover:border-slate-300"
                }`}
              >
                <div className="flex items-center justify-between">
                  <span className="font-mono-num text-[10px] font-bold text-slate-500">
                    {dt.code}
                  </span>
                </div>
                <p className="mt-0.5 text-xs font-bold text-slate-900">
                  {dt.shortLabel}
                </p>
                <p className="mt-0.5 text-[11px] leading-snug text-slate-500 line-clamp-2">
                  {dt.description}
                </p>
              </button>
            );
          })}
        </div>

        {/* Quantity Stepper + Measurement Deviation */}
        <div className="grid gap-3 sm:grid-cols-2">
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">
              Quantity Affected (pcs)
            </label>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => setQuantityAffected((q) => Math.max(1, q - 1))}
                className="flex h-11 w-11 items-center justify-center rounded-xl border border-slate-300 bg-slate-50 text-slate-800 active:bg-slate-200"
                aria-label="Decrease quantity"
              >
                <Minus className="h-4 w-4" />
              </button>
              <input
                type="number"
                min={1}
                max={10000}
                value={quantityAffected}
                onChange={(e) =>
                  setQuantityAffected(Math.max(1, Number(e.target.value) || 1))
                }
                className="h-11 flex-1 rounded-xl border border-slate-300 bg-white text-center font-mono-num text-base font-bold text-slate-900 focus:border-slate-900 focus:outline-none"
              />
              <button
                type="button"
                onClick={() => setQuantityAffected((q) => q + 1)}
                className="flex h-11 w-11 items-center justify-center rounded-xl border border-slate-300 bg-slate-50 text-slate-800 active:bg-slate-200"
                aria-label="Increase quantity"
              >
                <Plus className="h-4 w-4" />
              </button>
            </div>
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">
              Gauge / Measurement Reading (optional)
            </label>
            <input
              type="text"
              value={measurementDeviation}
              onChange={(e) => setMeasurementDeviation(e.target.value)}
              placeholder="e.g., +0.18mm OOT or Ra 3.4 µm"
              className="h-11 w-full rounded-xl border border-slate-300 bg-white px-3 text-sm text-slate-900 focus:border-slate-900 focus:outline-none"
            />
          </div>
        </div>

        {/* Escalation Toggles */}
        <div className="grid gap-2.5 sm:grid-cols-2">
          <button
            type="button"
            onClick={() => setSafetyImpact((v) => !v)}
            className={`flex items-center justify-between rounded-xl border-2 p-3.5 text-left transition-all ${
              safetyImpact
                ? "border-red-500 bg-red-50 text-red-900"
                : "border-slate-200 bg-slate-50 text-slate-700"
            }`}
          >
            <div className="flex items-center gap-2.5">
              <AlertOctagon
                className={`h-5 w-5 shrink-0 ${
                  safetyImpact ? "text-red-600" : "text-slate-400"
                }`}
              />
              <div>
                <p className="text-xs font-bold">Safety / Containment Hazard</p>
                <p className="text-[11px] opacity-80">Field failure or CTS risk</p>
              </div>
            </div>
            <span
              className={`rounded-full px-2 py-0.5 text-[10px] font-bold uppercase ${
                safetyImpact
                  ? "bg-red-600 text-white"
                  : "bg-slate-200 text-slate-600"
              }`}
            >
              {safetyImpact ? "YES" : "NO"}
            </span>
          </button>

          <button
            type="button"
            onClick={() => setLineStopRequired((v) => !v)}
            className={`flex items-center justify-between rounded-xl border-2 p-3.5 text-left transition-all ${
              lineStopRequired
                ? "border-amber-500 bg-amber-50 text-amber-950"
                : "border-slate-200 bg-slate-50 text-slate-700"
            }`}
          >
            <div className="flex items-center gap-2.5">
              <Wrench
                className={`h-5 w-5 shrink-0 ${
                  lineStopRequired ? "text-amber-600" : "text-slate-400"
                }`}
              />
              <div>
                <p className="text-xs font-bold">Line Stop Required</p>
                <p className="text-[11px] opacity-80">Machine / cell halted</p>
              </div>
            </div>
            <span
              className={`rounded-full px-2 py-0.5 text-[10px] font-bold uppercase ${
                lineStopRequired
                  ? "bg-amber-600 text-white"
                  : "bg-slate-200 text-slate-600"
              }`}
            >
              {lineStopRequired ? "YES" : "NO"}
            </span>
          </button>
        </div>
      </section>

      {/* Step 4: Photo Upload & Operator Notes */}
      <section className="rounded-2xl border border-slate-200 bg-white p-4 shadow-xs space-y-3">
        <h2 className="text-sm font-bold text-slate-900">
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
            <div className="relative overflow-hidden rounded-xl border border-slate-200 bg-slate-900">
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
                className="absolute right-2 top-2 rounded-full bg-slate-900/80 p-1.5 text-white hover:bg-red-600"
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
              className="flex w-full flex-col items-center justify-center gap-2 rounded-xl border-2 border-dashed border-slate-300 bg-slate-50 px-4 py-6 text-slate-600 hover:border-slate-400 hover:bg-slate-100 transition-colors"
            >
              <div className="flex items-center gap-2 text-slate-800">
                <Camera className="h-5 w-5" />
                <Upload className="h-4 w-4 text-slate-400" />
              </div>
              <p className="text-xs font-bold">
                {uploadingPhoto
                  ? "Uploading inspection photo…"
                  : "Tap to Take Photo or Upload Defect Image"}
              </p>
              <p className="text-[11px] text-slate-400">
                JPG, PNG, or WebP up to 5 MB
              </p>
            </button>
          )}
        </div>

        <div>
          <label className="block text-xs font-semibold text-slate-700 mb-1">
            Operator Observation Notes *
          </label>
          <textarea
            rows={3}
            required
            value={notes}
            onChange={(e) => setNotes(e.target.value)}
            placeholder="Describe defect location, gauge reading, suspected tool wear, or containment action taken…"
            className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2.5 text-sm text-slate-900 focus:border-slate-900 focus:outline-none"
          />
        </div>
      </section>

      {/* Live Projected Severity Preview + Submit CTA */}
      {liveSeverity && (
        <div
          className={`rounded-2xl border p-4 ${
            liveSeverity.severity === "CRITICAL"
              ? "border-red-300 bg-red-50"
              : liveSeverity.severity === "MAJOR"
                ? "border-amber-300 bg-amber-50"
                : "border-sky-200 bg-sky-50"
          }`}
        >
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <AlertTriangle
                className={`h-4 w-4 ${
                  liveSeverity.severity === "CRITICAL"
                    ? "text-red-600"
                    : liveSeverity.severity === "MAJOR"
                      ? "text-amber-600"
                      : "text-sky-600"
                }`}
              />
              <span className="text-xs font-bold text-slate-800">
                Projected Severity Assessment
              </span>
            </div>
            <SeverityBadge
              severity={liveSeverity.severity}
              score={liveSeverity.score}
              size="md"
            />
          </div>
          {liveSeverity.requiresSmsEscalation && (
            <p className="mt-2 flex items-center gap-1.5 text-xs font-semibold text-red-700">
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
        className={`w-full rounded-2xl px-5 py-4 text-base font-bold text-white shadow-md transition-all disabled:opacity-50 ${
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
