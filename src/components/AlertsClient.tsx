"use client";

import React, { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import {
  BellRing,
  CheckCircle2,
  MessageSquareText,
  RefreshCw,
  ArrowUpRight,
  PhoneCall,
} from "lucide-react";
import { formatShortDate } from "@/lib/format";
import { DispositionBadge, SeverityBadge } from "./Badges";

interface SmsAlertItem {
  id: string;
  recipientName: string;
  recipientPhone: string;
  provider: string;
  messageSid: string;
  messageBody: string;
  status: string;
  acknowledgedBy: string | null;
  acknowledgedAt: string | null;
  createdAt: string;
  defectLog: {
    id: string;
    ticketNumber: string;
    severity: string;
    severityScore: number;
    dispositionStatus: string;
    quantityAffected: number;
    workCenter: { code: string; name: string };
    part: { partNumber: string; name: string };
  };
}

export function AlertsClient() {
  const [alerts, setAlerts] = useState<SmsAlertItem[]>([]);
  const [loading, setLoading] = useState<boolean>(true);
  const [ackingId, setAckingId] = useState<string | null>(null);

  const loadAlerts = useCallback(async () => {
    setLoading(true);
    try {
      const res = await fetch("/api/alerts", { cache: "no-store" });
      if (res.ok) {
        const json = (await res.json()) as { alerts: SmsAlertItem[] };
        setAlerts(json.alerts);
      }
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadAlerts();
  }, [loadAlerts]);

  async function handleAcknowledge(id: string, recipientName: string) {
    setAckingId(id);
    try {
      const res = await fetch(`/api/alerts/${id}/acknowledge`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ acknowledgedBy: recipientName }),
      });
      if (res.ok) {
        await loadAlerts();
      }
    } finally {
      setAckingId(null);
    }
  }

  const unacknowledgedCount = alerts.filter((a) => !a.acknowledgedAt).length;

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <p className="text-xs font-semibold uppercase tracking-wider text-slate-500">
            Automated Escalation Engine
          </p>
          <h1 className="mt-0.5 text-2xl font-bold tracking-tight text-slate-900">
            Twilio SMS Critical Alert Log
          </h1>
          <p className="mt-1 text-sm text-slate-600">
            Every Critical defect (Severity Score ≥ 70) automatically dispatches an SMS escalation to the work center&apos;s assigned Shift Lead.
          </p>
        </div>

        <div className="flex items-center gap-2">
          <span className="rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-xs font-bold text-red-700">
            {unacknowledgedCount} Unacknowledged
          </span>
          <button
            type="button"
            onClick={loadAlerts}
            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50"
          >
            <RefreshCw className={`h-3.5 w-3.5 ${loading ? "animate-spin" : ""}`} />
            Refresh
          </button>
        </div>
      </div>

      <div className="space-y-4">
        {loading && alerts.length === 0 ? (
          <div className="rounded-xl border border-slate-200 bg-white p-10 text-center text-sm text-slate-500">
            Loading SMS escalation log…
          </div>
        ) : alerts.length === 0 ? (
          <div className="rounded-xl border border-slate-200 bg-white p-10 text-center text-sm text-slate-500">
            No Critical SMS alerts dispatched yet. Log a Critical defect on the Shop Floor Form to trigger an alert.
          </div>
        ) : (
          alerts.map((alert) => (
            <div
              key={alert.id}
              className={`rounded-2xl border bg-white p-5 shadow-xs transition-all ${
                !alert.acknowledgedAt
                  ? "border-red-300 ring-1 ring-red-200"
                  : "border-slate-200"
              }`}
            >
              <div className="flex flex-col gap-4 lg:flex-row lg:items-start lg:justify-between">
                <div className="space-y-2 flex-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <BellRing
                      className={`h-4 w-4 ${
                        alert.acknowledgedAt ? "text-slate-400" : "text-red-600"
                      }`}
                    />
                    <span className="font-mono-num text-sm font-bold text-slate-900">
                      {alert.defectLog.ticketNumber}
                    </span>
                    <SeverityBadge
                      severity={alert.defectLog.severity}
                      score={alert.defectLog.severityScore}
                    />
                    <DispositionBadge status={alert.defectLog.dispositionStatus} />
                    <span className="rounded bg-slate-100 px-2 py-0.5 font-mono-num text-[10px] font-semibold text-slate-600">
                      {alert.provider} • {alert.status}
                    </span>
                  </div>

                  <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-slate-600">
                    <span className="inline-flex items-center gap-1">
                      <PhoneCall className="h-3.5 w-3.5 text-slate-400" />
                      To: <strong className="text-slate-900">{alert.recipientName}</strong>{" "}
                      <span className="font-mono-num">({alert.recipientPhone})</span>
                    </span>
                    <span>
                      Station: <strong>{alert.defectLog.workCenter.code}</strong> —{" "}
                      {alert.defectLog.workCenter.name}
                    </span>
                    <span>Dispatched: {formatShortDate(alert.createdAt)}</span>
                  </div>

                  {/* Simulated SMS Bubble */}
                  <div className="mt-2 rounded-xl bg-slate-950 p-3.5 text-slate-100">
                    <div className="flex items-center justify-between text-[10px] font-mono-num text-slate-400 mb-1.5">
                      <span className="flex items-center gap-1">
                        <MessageSquareText className="h-3 w-3 text-emerald-400" />
                        SMS PAYLOAD
                      </span>
                      <span>SID: {alert.messageSid}</span>
                    </div>
                    <pre className="whitespace-pre-wrap font-mono-num text-xs leading-relaxed text-slate-200">
                      {alert.messageBody}
                    </pre>
                  </div>
                </div>

                <div className="flex shrink-0 flex-row items-center gap-2 lg:flex-col lg:items-end">
                  {alert.acknowledgedAt ? (
                    <div className="rounded-lg border border-emerald-200 bg-emerald-50 px-3 py-2 text-right">
                      <p className="inline-flex items-center gap-1 text-xs font-bold text-emerald-700">
                        <CheckCircle2 className="h-3.5 w-3.5" />
                        Acknowledged
                      </p>
                      <p className="text-[11px] text-emerald-800/80">
                        {alert.acknowledgedBy} • {formatShortDate(alert.acknowledgedAt)}
                      </p>
                    </div>
                  ) : (
                    <button
                      type="button"
                      disabled={ackingId === alert.id}
                      onClick={() => handleAcknowledge(alert.id, alert.recipientName)}
                      className="rounded-lg bg-red-600 px-4 py-2 text-xs font-bold text-white hover:bg-red-700 disabled:opacity-50"
                    >
                      {ackingId === alert.id ? "Acknowledging…" : "Acknowledge Alert"}
                    </button>
                  )}

                  <Link
                    href={`/disposition?ticket=${alert.defectLog.ticketNumber}`}
                    className="inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50"
                  >
                    Open in MRB
                    <ArrowUpRight className="h-3.5 w-3.5" />
                  </Link>
                </div>
              </div>
            </div>
          ))
        )}
      </div>
    </div>
  );
}
