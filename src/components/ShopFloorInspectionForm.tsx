"use client";

import React, { useMemo, useRef, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  Camera,
  CheckCircle2,
  AlertOctagon,
  Upload,
  X,
  Search,
  Minus,
  Plus,
  ArrowRight,
  RotateCcw,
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
      setError("Enter your Operator Name or Badge ID.");
      return;
    }
    if (notes.trim().length < 3) {
      setError("Add a brief description of the observed defect.");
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

  // Post-submission confirmation sheet
  if (receipt) {
    const isCritical = receipt.severityResult.severity === "CRITICAL";
    return (
      <div className="space-y-4 text-[#111318]">
        <div
          className={`rounded-[6px] border bg-white divide-y divide-[#D8DCE3] ${
            isCritical ? "border-[#E5484D]" : "border-[#D8DCE3]"
          }`}
        >
          <div className="p-4 flex items-start justify-between gap-3">
            <div className="flex items-center gap-3">
              {isCritical ? (
                <AlertOctagon className="h-5 w-5 text-[#D9383D] shrink-0" />
              ) : (
                <CheckCircle2 className="h-5 w-5 text-[#238654] shrink-0" />
              )}
              <div>
                <p className="font-mono-num text-[10px] uppercase tracking-wider text-[#6B7280]">
                  NCR Logged &amp; Scored
                </p>
                <h1 className="font-mono-num text-lg font-semibold text-[#111318]">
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

          <div className="grid grid-cols-2 divide-x divide-y divide-[#D8DCE3] text-xs">
            <div className="p-3">
              <p className="font-mono-num text-[10px] uppercase text-[#6B7280]">
                Work Center
              </p>
              <p className="mt-0.5 font-medium text-[#111318]">
                {receipt.defect.workCenter.code} · {receipt.defect.workCenter.name}
              </p>
            </div>
            <div className="p-3">
              <p className="font-mono-num text-[10px] uppercase text-[#6B7280]">
                Part Number
              </p>
              <p className="mt-0.5 font-mono-num font-medium text-[#111318]">
                {receipt.defect.part.partNumber} ({receipt.defect.quantityAffected} pcs)
              </p>
            </div>
            <div className="p-3">
              <p className="font-mono-num text-[10px] uppercase text-[#6B7280]">
                Lot / Batch
              </p>
              <p className="mt-0.5 font-mono-num font-medium text-[#111318]">
                {receipt.defect.lotNumber}
              </p>
            </div>
            <div className="p-3">
              <p className="font-mono-num text-[10px] uppercase text-[#6B7280]">
                MRB Status
              </p>
              <p className="mt-0.5 font-medium text-[#111318]">Pending Disposition</p>
            </div>
          </div>

          {/* Severity Engine Factor Breakdown */}
          <div className="p-4">
            <div className="flex items-center justify-between mb-2">
              <h2 className="font-mono-num text-[10px] uppercase tracking-wider text-[#6B7280]">
                Severity Engine Scorecard
              </h2>
              <span className="font-mono-num text-xs font-semibold text-[#111318]">
                {receipt.severityResult.score} / 100
              </span>
            </div>
            <div className="divide-y divide-[#E5E7EB]">
              {receipt.severityResult.factors.map((f, idx) => (
                <div
                  key={idx}
                  className="flex items-center justify-between text-xs py-1.5"
                >
                  <div>
                    <span className="font-medium text-[#111318]">{f.label}</span>
                    <span className="ml-1.5 text-[#6B7280]">— {f.detail}</span>
                  </div>
                  <span className="font-mono-num font-medium text-[#111318]">
                    +{f.points}
                  </span>
                </div>
              ))}
            </div>
          </div>

          {/* Twilio SMS Confirmation */}
          {receipt.smsAlert && (
            <div className="p-4 bg-[#F9FAFB] space-y-2">
              <div className="flex items-center justify-between gap-2">
                <span className="font-mono-num text-[10px] font-semibold uppercase tracking-wider text-[#D9383D]">
                  Twilio SMS Escalation Dispatched
                </span>
                <span className="font-mono-num text-[10px] text-[#4B5563]">
                  {receipt.smsAlert.provider} · {receipt.smsAlert.status}
                </span>
              </div>
              <p className="text-xs text-[#4B5563]">
                Shift Lead:{" "}
                <strong className="text-[#111318]">{receipt.smsAlert.recipientName}</strong>{" "}
                <span className="font-mono-num">({receipt.smsAlert.recipientPhone})</span>
              </p>
              <pre className="whitespace-pre-wrap rounded-[4px] border border-[#D8DCE3] bg-white p-3 font-mono-num text-[11px] leading-relaxed text-[#111318]">
                {receipt.smsAlert.messageBody}
              </pre>
              <p className="font-mono-num text-[10px] text-[#6B7280]">
                SID: {receipt.smsAlert.messageSid}
              </p>
            </div>
          )}

          <div className="p-4 flex flex-col gap-2.5 sm:flex-row">
            <button
              type="button"
              onClick={resetForm}
              className="flex-1 min-h-[48px] inline-flex items-center justify-center gap-2 rounded-[6px] bg-[#111318] px-4 py-3 text-sm font-medium text-white hover:bg-[#1F2430] transition-colors duration-150"
            >
              <RotateCcw className="h-4 w-4" />
              Log Another ({workCenter.code})
            </button>
            <Link
              href={`/disposition?ticket=${receipt.defect.ticketNumber}`}
              className="flex-1 min-h-[48px] inline-flex items-center justify-center gap-2 rounded-[6px] border border-[#D8DCE3] bg-white px-4 py-3 text-sm font-medium text-[#111318] hover:border-[#111318] transition-colors duration-150"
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
    <form onSubmit={handleSubmit} className="space-y-4 pb-10 text-[#111318]">
      {/* Station Header Sheet — Clean, Zero Duplicate Stacked Pills */}
      <div className="overflow-hidden rounded-[6px] border border-[#D8DCE3] bg-white p-4 space-y-3">
        <div className="flex flex-col gap-2.5 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex items-center gap-2 min-w-0">
            <span className="shrink-0 rounded-[3px] bg-[#111318] px-2 py-0.5 font-mono-num text-xs font-medium text-white">
              {workCenter.code}
            </span>
            <h1 className="text-base font-semibold text-[#111318] leading-snug truncate">
              {workCenter.name}
            </h1>
          </div>

          <select
            aria-label="Switch work center"
            value={workCenter.slug}
            onChange={(e) => router.push(`/inspect/${e.target.value}`)}
            className="min-h-[44px] w-full max-w-full min-w-0 sm:w-auto truncate rounded-[6px] border border-[#D8DCE3] bg-[#F9FAFB] px-3 py-1.5 text-xs font-medium text-[#111318] focus:border-[#111318] focus:outline-none"
          >
            {allWorkCenters.map((wc) => (
              <option key={wc.id} value={wc.slug}>
                Switch: {wc.code} — {wc.name}
              </option>
            ))}
          </select>
        </div>

        <p className="text-xs text-[#4B5563]">
          {workCenter.department} · Lead:{" "}
          <span className="font-medium text-[#111318]">{workCenter.shiftLeadName}</span>{" "}
          <span className="font-mono-num text-[#6B7280]">
            ({workCenter.shiftLeadPhone})
          </span>
        </p>
      </div>

      {error && (
        <div className="rounded-[6px] border border-[#E5484D] bg-[#FEF2F2] px-4 py-3 text-xs font-medium text-[#B91C1C]">
          {error}
        </div>
      )}

      {/* Step 1: Part Number Selection */}
      <section className="rounded-[6px] border border-[#D8DCE3] bg-white p-4 space-y-3">
        <div className="flex items-center justify-between">
          <h2 className="text-sm font-semibold text-[#111318]">
            1. Part Number
          </h2>
          {selectedPart && (
            <span className="font-mono-num text-xs text-[#4B5563]">
              {formatCurrency(selectedPart.unitMaterialCost)}/ea
            </span>
          )}
        </div>

        <div className="relative">
          <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[#6B7280]" />
          <input
            type="text"
            value={partSearch}
            onChange={(e) => setPartSearch(e.target.value)}
            placeholder="Filter by part number, name, or customer…"
            className="min-h-[48px] w-full rounded-[6px] border border-[#D8DCE3] bg-[#F9FAFB] py-2.5 pl-9 pr-3 text-sm text-[#111318] placeholder:text-[#6B7280] focus:border-[#111318] focus:bg-white focus:outline-none"
          />
        </div>

        <div className="grid grid-cols-1 gap-2 sm:grid-cols-2 max-h-60 overflow-y-auto pr-0.5">
          {filteredParts.map((p) => {
            const active = p.id === selectedPart?.id;
            return (
              <button
                key={p.id}
                type="button"
                onClick={() => setPartId(p.id)}
                className={`min-h-[64px] rounded-[6px] border p-3 text-left transition-colors duration-150 ${
                  active
                    ? "border-[#111318] bg-[#111318] text-white"
                    : "border-[#D8DCE3] bg-white text-[#111318] hover:border-[#9CA3AF]"
                }`}
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="font-mono-num text-xs font-semibold">
                    {p.partNumber}
                  </span>
                  {p.criticalToSafety && (
                    <span
                      className={`rounded-[3px] px-1.5 py-0.5 font-mono-num text-[10px] font-semibold uppercase ${
                        active
                          ? "bg-[#E5484D] text-white"
                          : "border border-[#E5484D]/45 bg-[#FEF2F2] text-[#D9383D]"
                      }`}
                    >
                      CTS
                    </span>
                  )}
                </div>
                <p
                  className={`mt-1 text-xs font-medium truncate ${
                    active ? "text-[#F3F4F6]" : "text-[#111318]"
                  }`}
                >
                  {p.name}
                </p>
                <p
                  className={`text-[11px] truncate ${
                    active ? "text-[#9CA3AF]" : "text-[#6B7280]"
                  }`}
                >
                  {p.customer} · {formatCurrency(p.unitMaterialCost)}/ea
                </p>
              </button>
            );
          })}
        </div>
      </section>

      {/* Step 2: Shift & Batch Info */}
      <section className="rounded-[6px] border border-[#D8DCE3] bg-white p-4 space-y-3">
        <h2 className="text-sm font-semibold text-[#111318]">
          2. Shift &amp; Batch Info
        </h2>

        <div className="grid grid-cols-3 rounded-[6px] border border-[#D8DCE3] divide-x divide-[#D8DCE3] overflow-hidden">
          {SHIFTS.map((s) => (
            <button
              key={s.id}
              type="button"
              onClick={() => {
                setShift(s.id);
                setLotNumber(generateDefaultLot(s.id));
              }}
              className={`min-h-[52px] py-2.5 px-2 text-center transition-colors duration-150 ${
                shift === s.id
                  ? "bg-[#111318] text-white"
                  : "bg-[#F9FAFB] text-[#111318] hover:bg-[#F3F4F6]"
              }`}
            >
              <p className="text-xs font-semibold">{s.shortLabel}</p>
              <p
                className={`font-mono-num text-[10px] ${
                  shift === s.id ? "text-[#9CA3AF]" : "text-[#6B7280]"
                }`}
              >
                {s.hours}
              </p>
            </button>
          ))}
        </div>

        <div className="grid gap-3 sm:grid-cols-2">
          <div>
            <label className="block text-xs font-medium text-[#4B5563] mb-1">
              Operator Name / Badge ID *
            </label>
            <input
              type="text"
              required
              value={operatorName}
              onChange={(e) => setOperatorName(e.target.value)}
              placeholder="e.g., J. Morales (OP-1042)"
              className="min-h-[48px] w-full rounded-[6px] border border-[#D8DCE3] bg-white px-3 py-2.5 text-sm text-[#111318] placeholder:text-[#9CA3AF] focus:border-[#111318] focus:outline-none"
            />
          </div>
          <div>
            <label className="block text-xs font-medium text-[#4B5563] mb-1">
              Lot / Work Order # *
            </label>
            <input
              type="text"
              required
              value={lotNumber}
              onChange={(e) => setLotNumber(e.target.value)}
              className="min-h-[48px] w-full rounded-[6px] border border-[#D8DCE3] bg-white px-3 py-2.5 font-mono-num text-sm font-medium text-[#111318] focus:border-[#111318] focus:outline-none"
            />
          </div>
        </div>
      </section>

      {/* Step 3: Defect Mode, Quantity & Severity Flags */}
      <section className="rounded-[6px] border border-[#D8DCE3] bg-white p-4 space-y-4">
        <h2 className="text-sm font-semibold text-[#111318]">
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
                className={`min-h-[72px] rounded-[6px] border p-3 text-left transition-colors duration-150 ${
                  active
                    ? "border-[#E5A00D] bg-[#E5A00D]/12 ring-1 ring-[#E5A00D]"
                    : "border-[#D8DCE3] bg-white hover:border-[#9CA3AF]"
                }`}
              >
                <span className="font-mono-num text-[10px] text-[#6B7280]">
                  {dt.code}
                </span>
                <p className="mt-0.5 text-xs font-semibold text-[#111318]">
                  {dt.shortLabel}
                </p>
                <p className="mt-0.5 text-[11px] leading-snug text-[#4B5563] line-clamp-2">
                  {dt.description}
                </p>
              </button>
            );
          })}
        </div>

        {/* Quantity Stepper + Measurement Deviation */}
        <div className="grid gap-3 sm:grid-cols-2">
          <div>
            <label className="block text-xs font-medium text-[#4B5563] mb-1">
              Quantity Affected (pcs)
            </label>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => setQuantityAffected((q) => Math.max(1, q - 1))}
                className="flex h-12 w-12 items-center justify-center rounded-[6px] border border-[#D8DCE3] bg-[#F9FAFB] text-[#111318] active:bg-[#E5E7EB]"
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
                className="h-12 flex-1 rounded-[6px] border border-[#D8DCE3] bg-white text-center font-mono-num text-base font-semibold text-[#111318] focus:border-[#111318] focus:outline-none"
              />
              <button
                type="button"
                onClick={() => setQuantityAffected((q) => q + 1)}
                className="flex h-12 w-12 items-center justify-center rounded-[6px] border border-[#D8DCE3] bg-[#F9FAFB] text-[#111318] active:bg-[#E5E7EB]"
                aria-label="Increase quantity"
              >
                <Plus className="h-4 w-4" />
              </button>
            </div>
          </div>

          <div>
            <label className="block text-xs font-medium text-[#4B5563] mb-1">
              Gauge Reading (optional)
            </label>
            <input
              type="text"
              value={measurementDeviation}
              onChange={(e) => setMeasurementDeviation(e.target.value)}
              placeholder="e.g., +0.18mm OOT or Ra 3.4 µm"
              className="h-12 w-full rounded-[6px] border border-[#D8DCE3] bg-white px-3 text-sm text-[#111318] placeholder:text-[#9CA3AF] focus:border-[#111318] focus:outline-none"
            />
          </div>
        </div>

        {/* Gloved-Hand Escalation Toggles */}
        <div className="grid gap-2.5 sm:grid-cols-2">
          <button
            type="button"
            onClick={() => setSafetyImpact((v) => !v)}
            className={`min-h-[60px] flex items-center justify-between rounded-[6px] border px-3.5 py-3 text-left transition-colors duration-150 ${
              safetyImpact
                ? "border-[#E5484D] bg-[#FEF2F2] text-[#991B1B]"
                : "border-[#D8DCE3] bg-[#F9FAFB] text-[#111318]"
            }`}
          >
            <div>
              <p className="text-xs font-semibold">Safety / Containment Hazard</p>
              <p className="text-[11px] text-[#4B5563]">Field failure or CTS risk</p>
            </div>
            <span
              className={`rounded-[3px] px-2 py-0.5 font-mono-num text-[10px] font-semibold uppercase ${
                safetyImpact
                  ? "bg-[#E5484D] text-white"
                  : "border border-[#D8DCE3] bg-white text-[#6B7280]"
              }`}
            >
              {safetyImpact ? "YES" : "NO"}
            </span>
          </button>

          <button
            type="button"
            onClick={() => setLineStopRequired((v) => !v)}
            className={`min-h-[60px] flex items-center justify-between rounded-[6px] border px-3.5 py-3 text-left transition-colors duration-150 ${
              lineStopRequired
                ? "border-[#E5A00D] bg-[#E5A00D]/12 text-[#111318]"
                : "border-[#D8DCE3] bg-[#F9FAFB] text-[#111318]"
            }`}
          >
            <div>
              <p className="text-xs font-semibold">Line Stop Required</p>
              <p className="text-[11px] text-[#4B5563]">Machine / cell halted</p>
            </div>
            <span
              className={`rounded-[3px] px-2 py-0.5 font-mono-num text-[10px] font-semibold uppercase ${
                lineStopRequired
                  ? "bg-[#111318] text-white"
                  : "border border-[#D8DCE3] bg-white text-[#6B7280]"
              }`}
            >
              {lineStopRequired ? "YES" : "NO"}
            </span>
          </button>
        </div>
      </section>

      {/* Step 4: Photo Evidence & Notes */}
      <section className="rounded-[6px] border border-[#D8DCE3] bg-white p-4 space-y-3">
        <h2 className="text-sm font-semibold text-[#111318]">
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
            <div className="relative overflow-hidden rounded-[6px] border border-[#D8DCE3] bg-[#0B0D11]">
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
                className="absolute right-2 top-2 rounded bg-[#111318]/90 p-1.5 text-white hover:bg-[#E5484D]"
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
              className="flex min-h-[100px] w-full flex-col items-center justify-center gap-1.5 rounded-[6px] border border-dashed border-[#9CA3AF] bg-[#F9FAFB] px-4 py-5 text-[#111318] hover:border-[#111318] hover:bg-[#F3F4F6] transition-colors duration-150"
            >
              <div className="flex items-center gap-2 text-[#111318]">
                <Camera className="h-5 w-5" />
                <Upload className="h-4 w-4 text-[#6B7280]" />
              </div>
              <p className="text-xs font-semibold">
                {uploadingPhoto
                  ? "Uploading photo…"
                  : "Tap to Capture or Upload Defect Photo"}
              </p>
              <p className="font-mono-num text-[11px] text-[#6B7280]">
                JPG, PNG, or WebP · Max 5 MB
              </p>
            </button>
          )}
        </div>

        <div>
          <label className="block text-xs font-medium text-[#4B5563] mb-1">
            Operator Observation Notes *
          </label>
          <textarea
            rows={3}
            required
            value={notes}
            onChange={(e) => setNotes(e.target.value)}
            placeholder="Describe defect location, gauge reading, suspected tool wear, or containment taken…"
            className="w-full rounded-[6px] border border-[#D8DCE3] bg-white px-3 py-2.5 text-sm text-[#111318] placeholder:text-[#9CA3AF] focus:border-[#111318] focus:outline-none"
          />
        </div>
      </section>

      {/* Live Projected Severity Preview */}
      {liveSeverity && (
        <div
          className={`rounded-[6px] border px-4 py-3.5 ${
            liveSeverity.severity === "CRITICAL"
              ? "border-[#E5484D] bg-[#FEF2F2]"
              : liveSeverity.severity === "MAJOR"
                ? "border-[#E5A00D] bg-[#FFFBEB]"
                : "border-[#D8DCE3] bg-white"
          }`}
        >
          <div className="flex items-center justify-between gap-2">
            <span className="text-xs font-semibold text-[#111318]">
              Projected Severity Assessment
            </span>
            <SeverityBadge
              severity={liveSeverity.severity}
              score={liveSeverity.score}
              size="md"
              surface="light"
            />
          </div>
          {liveSeverity.requiresSmsEscalation && (
            <p className="mt-1.5 text-xs font-medium text-[#B91C1C]">
              Submitting dispatches an immediate Twilio SMS escalation to{" "}
              {workCenter.shiftLeadName} ({workCenter.shiftLeadPhone}).
            </p>
          )}
        </div>
      )}

      <button
        type="submit"
        disabled={submitting || uploadingPhoto}
        className={`min-h-[54px] w-full rounded-[6px] px-5 py-3.5 text-sm font-semibold text-white transition-colors duration-150 disabled:opacity-50 ${
          liveSeverity?.severity === "CRITICAL"
            ? "bg-[#D9383D] hover:bg-[#B91C1C]"
            : "bg-[#111318] hover:bg-[#1F2430]"
        }`}
      >
        {submitting
          ? "Scoring & Saving…"
          : liveSeverity?.severity === "CRITICAL"
            ? "Submit Critical Defect & Page Shift Lead"
            : "Submit Shop Floor Inspection"}
      </button>
    </form>
  );
}
