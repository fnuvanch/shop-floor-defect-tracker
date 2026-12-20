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
  Webhook,
  ChevronDown,
  ChevronUp,
  Copy,
  Check,
  Terminal,
  Zap,
  Globe,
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

interface WebhookEventItem {
  id: string;
  defectLogId: string;
  targetSystem: string;
  endpointUrl: string;
  eventName: string;
  payloadJson: string;
  httpStatus: number;
  latencyMs: number;
  createdAt: string;
  defectLog?: {
    id: string;
    ticketNumber: string;
    severity: string;
    severityScore: number;
    dispositionStatus: string;
    workCenter?: { code: string; name: string };
    part?: { partNumber: string; name: string };
  };
}

function formatJsonPretty(raw: string): string {
  try {
    return JSON.stringify(JSON.parse(raw), null, 2);
  } catch {
    return raw;
  }
}

export function AlertsClient() {
  const [activeTab, setActiveTab] = useState<"sms" | "webhooks">("sms");
  const [alerts, setAlerts] = useState<SmsAlertItem[]>([]);
  const [webhooks, setWebhooks] = useState<WebhookEventItem[]>([]);
  const [loading, setLoading] = useState<boolean>(true);
  const [ackingId, setAckingId] = useState<string | null>(null);
  const [expandedWebhookId, setExpandedWebhookId] = useState<string | null>(null);
  const [copiedWebhookId, setCopiedWebhookId] = useState<string | null>(null);

  const loadAlerts = useCallback(async () => {
    setLoading(true);
    try {
      const res = await fetch("/api/alerts", { cache: "no-store" });
      if (res.ok) {
        const json = (await res.json()) as {
          alerts?: SmsAlertItem[];
          webhooks?: WebhookEventItem[];
        };
        setAlerts(json.alerts ?? []);
        setWebhooks(json.webhooks ?? []);
      }
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadAlerts();
  }, [loadAlerts]);

  useEffect(() => {
    const onRefresh = () => {
      loadAlerts();
    };
    window.addEventListener("qa102:refresh", onRefresh);
    return () => window.removeEventListener("qa102:refresh", onRefresh);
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
        window.dispatchEvent(new CustomEvent("qa102:refresh"));
      }
    } finally {
      setAckingId(null);
    }
  }

  async function handleCopyPayload(id: string, payloadJson: string) {
    await navigator.clipboard.writeText(formatJsonPretty(payloadJson));
    setCopiedWebhookId(id);
    setTimeout(() => setCopiedWebhookId(null), 2000);
  }

  const unacknowledgedCount = alerts.filter((a) => !a.acknowledgedAt).length;
  const avgLatencyMs =
    webhooks.length > 0
      ? Math.round(
          webhooks.reduce((sum, w) => sum + w.latencyMs, 0) / webhooks.length
        )
      : 0;

  return (
    <div className="space-y-6 text-slate-100">
      {/* Header */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <p className="text-[11px] font-bold uppercase tracking-[0.16em] text-amber-400">
            Automated Escalation &amp; Enterprise Sync
          </p>
          <h1 className="mt-1 text-2xl font-bold tracking-tight text-white">
            Escalations &amp; Enterprise Integrations Hub
          </h1>
          <p className="mt-1 text-sm text-slate-400">
            Real-time Twilio SMS Shift Lead paging for Critical defects alongside outbound SAP ERP QM OData &amp; Slack Ops webhook telemetry.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <span className="rounded-lg border border-rose-500/40 bg-rose-500/15 px-3 py-2 font-mono-num text-xs font-bold text-rose-300">
            {unacknowledgedCount} Unacknowledged SMS
          </span>
          <button
            type="button"
            onClick={loadAlerts}
            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-800 bg-[#0E1524] px-3 py-2 text-xs font-semibold text-slate-200 hover:border-slate-700 hover:text-white transition-colors"
          >
            <RefreshCw className={`h-3.5 w-3.5 ${loading ? "animate-spin" : ""}`} />
            Refresh
          </button>
        </div>
      </div>

      {/* Telemetry Strip */}
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
        <div className="rounded-xl border border-slate-800 bg-[#0E1524] px-4 py-3">
          <p className="text-[11px] font-semibold uppercase tracking-wider text-slate-400">
            SMS Dispatched
          </p>
          <p className="mt-1 font-mono-num text-xl font-bold text-slate-100">
            {alerts.length}
          </p>
        </div>
        <div className="rounded-xl border border-slate-800 bg-[#0E1524] px-4 py-3">
          <p className="text-[11px] font-semibold uppercase tracking-wider text-slate-400">
            Awaiting Ack
          </p>
          <p className="mt-1 font-mono-num text-xl font-bold text-rose-400">
            {unacknowledgedCount}
          </p>
        </div>
        <div className="rounded-xl border border-slate-800 bg-[#0E1524] px-4 py-3">
          <p className="text-[11px] font-semibold uppercase tracking-wider text-slate-400">
            ERP / Ops Webhooks
          </p>
          <p className="mt-1 font-mono-num text-xl font-bold text-sky-400">
            {webhooks.length}
          </p>
        </div>
        <div className="rounded-xl border border-slate-800 bg-[#0E1524] px-4 py-3">
          <p className="text-[11px] font-semibold uppercase tracking-wider text-slate-400">
            Avg Webhook Latency
          </p>
          <p className="mt-1 font-mono-num text-xl font-bold text-emerald-400">
            {avgLatencyMs > 0 ? `${avgLatencyMs} ms` : "—"}
          </p>
        </div>
      </div>

      {/* Two-Tab Navigation */}
      <div className="flex flex-wrap items-center gap-2 border-b border-slate-800 pb-3">
        <button
          type="button"
          onClick={() => setActiveTab("sms")}
          className={`inline-flex items-center gap-2 rounded-xl px-4 py-2.5 text-xs font-bold transition-all ${
            activeTab === "sms"
              ? "bg-amber-500 text-slate-950 shadow-xs"
              : "border border-slate-800 bg-[#0E1524] text-slate-300 hover:border-slate-700 hover:text-white"
          }`}
        >
          <BellRing className="h-4 w-4" />
          Twilio SMS Escalations
          <span
            className={`rounded-full px-2 py-0.5 font-mono-num text-[10px] ${
              activeTab === "sms"
                ? "bg-slate-950/20 text-slate-950"
                : "bg-[#070B14] text-slate-400"
            }`}
          >
            {alerts.length}
          </span>
        </button>

        <button
          type="button"
          onClick={() => setActiveTab("webhooks")}
          className={`inline-flex items-center gap-2 rounded-xl px-4 py-2.5 text-xs font-bold transition-all ${
            activeTab === "webhooks"
              ? "bg-amber-500 text-slate-950 shadow-xs"
              : "border border-slate-800 bg-[#0E1524] text-slate-300 hover:border-slate-700 hover:text-white"
          }`}
        >
          <Webhook className="h-4 w-4" />
          Outbound ERP &amp; Ops Webhooks
          <span
            className={`rounded-full px-2 py-0.5 font-mono-num text-[10px] ${
              activeTab === "webhooks"
                ? "bg-slate-950/20 text-slate-950"
                : "bg-[#070B14] text-slate-400"
            }`}
          >
            {webhooks.length}
          </span>
        </button>
      </div>

      {/* TAB 1: TWILIO SMS ESCALATIONS */}
      {activeTab === "sms" && (
        <div className="space-y-4">
          {loading && alerts.length === 0 ? (
            <div className="rounded-xl border border-slate-800 bg-[#0E1524] p-10 text-center text-sm text-slate-400">
              Loading SMS escalation log…
            </div>
          ) : alerts.length === 0 ? (
            <div className="rounded-xl border border-slate-800 bg-[#0E1524] p-10 text-center text-sm text-slate-400">
              No Critical SMS alerts dispatched yet. Log a Critical defect or trigger a simulation from the FDE Demo Bar.
            </div>
          ) : (
            alerts.map((alert) => (
              <div
                key={alert.id}
                className={`rounded-2xl border bg-[#0E1524] p-5 transition-all ${
                  !alert.acknowledgedAt
                    ? "border-rose-500/50 ring-1 ring-rose-500/20"
                    : "border-slate-800"
                }`}
              >
                <div className="flex flex-col gap-4 lg:flex-row lg:items-start lg:justify-between">
                  <div className="space-y-2.5 flex-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <BellRing
                        className={`h-4 w-4 ${
                          alert.acknowledgedAt
                            ? "text-slate-500"
                            : "text-rose-400 animate-pulse"
                        }`}
                      />
                      <span className="font-mono-num text-sm font-bold text-white">
                        {alert.defectLog.ticketNumber}
                      </span>
                      <SeverityBadge
                        severity={alert.defectLog.severity}
                        score={alert.defectLog.severityScore}
                      />
                      <DispositionBadge status={alert.defectLog.dispositionStatus} />
                      <span className="rounded border border-slate-700 bg-[#070B14] px-2 py-0.5 font-mono-num text-[10px] font-semibold text-emerald-300">
                        {alert.provider} • {alert.status}
                      </span>
                    </div>

                    <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-slate-400">
                      <span className="inline-flex items-center gap-1.5">
                        <PhoneCall className="h-3.5 w-3.5 text-slate-500" />
                        To: <strong className="text-slate-200">{alert.recipientName}</strong>{" "}
                        <span className="font-mono-num text-slate-300">
                          ({alert.recipientPhone})
                        </span>
                      </span>
                      <span>
                        Station:{" "}
                        <strong className="text-slate-200">
                          {alert.defectLog.workCenter.code}
                        </strong>{" "}
                        — {alert.defectLog.workCenter.name}
                      </span>
                      <span className="font-mono-num text-slate-400">
                        Dispatched: {formatShortDate(alert.createdAt)}
                      </span>
                    </div>

                    {/* Phone-style Dark SMS Payload Card */}
                    <div className="mt-2 rounded-xl border border-slate-800 bg-[#070B14] p-4 text-slate-100">
                      <div className="flex flex-wrap items-center justify-between gap-2 text-[10px] font-mono-num text-slate-400 mb-2 pb-2 border-b border-slate-800/80">
                        <span className="flex items-center gap-1.5 font-bold uppercase tracking-wider text-emerald-400">
                          <MessageSquareText className="h-3.5 w-3.5" />
                          TWILIO SMS PAYLOAD
                        </span>
                        <span className="text-slate-400">SID: {alert.messageSid}</span>
                      </div>
                      <pre className="whitespace-pre-wrap font-mono-num text-xs leading-relaxed text-slate-200">
                        {alert.messageBody}
                      </pre>
                    </div>
                  </div>

                  <div className="flex shrink-0 flex-row items-center gap-2 lg:flex-col lg:items-end">
                    {alert.acknowledgedAt ? (
                      <div className="rounded-lg border border-emerald-500/35 bg-emerald-500/10 px-3 py-2 text-right">
                        <p className="inline-flex items-center gap-1 text-xs font-bold text-emerald-300">
                          <CheckCircle2 className="h-3.5 w-3.5" />
                          Acknowledged
                        </p>
                        <p className="text-[11px] text-emerald-200/80">
                          {alert.acknowledgedBy} • {formatShortDate(alert.acknowledgedAt)}
                        </p>
                      </div>
                    ) : (
                      <button
                        type="button"
                        disabled={ackingId === alert.id}
                        onClick={() => handleAcknowledge(alert.id, alert.recipientName)}
                        className="rounded-lg bg-rose-600 px-4 py-2 text-xs font-bold text-white hover:bg-rose-500 disabled:opacity-50 transition-colors"
                      >
                        {ackingId === alert.id ? "Acknowledging…" : "Acknowledge Alert"}
                      </button>
                    )}

                    <Link
                      href={`/disposition?ticket=${alert.defectLog.ticketNumber}`}
                      className="inline-flex items-center gap-1 rounded-lg border border-slate-700 bg-[#070B14] px-3 py-2 text-xs font-semibold text-slate-200 hover:border-amber-500/50 hover:text-amber-300 transition-colors"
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
      )}

      {/* TAB 2: OUTBOUND ERP & OPS WEBHOOKS */}
      {activeTab === "webhooks" && (
        <div className="space-y-4">
          {loading && webhooks.length === 0 ? (
            <div className="rounded-xl border border-slate-800 bg-[#0E1524] p-10 text-center text-sm text-slate-400">
              Loading outbound ERP &amp; Ops webhook events…
            </div>
          ) : webhooks.length === 0 ? (
            <div className="rounded-xl border border-slate-800 bg-[#0E1524] p-10 text-center space-y-2">
              <Webhook className="mx-auto h-8 w-8 text-slate-500" />
              <p className="text-sm font-semibold text-slate-200">
                No outbound webhook deliveries recorded yet
              </p>
              <p className="text-xs text-slate-400">
                Critical defects and MRB dispositions automatically emit SAP ERP QM OData and Slack Ops webhook payloads.
              </p>
            </div>
          ) : (
            webhooks.map((wh) => {
              const isExpanded = expandedWebhookId === wh.id;
              const isSap = wh.targetSystem === "SAP_ERP_QM";
              const isSuccess = wh.httpStatus >= 200 && wh.httpStatus < 300;
              const prettyJson = formatJsonPretty(wh.payloadJson);

              return (
                <div
                  key={wh.id}
                  className="rounded-2xl border border-slate-800 bg-[#0E1524] p-5 transition-colors hover:border-slate-700"
                >
                  <div className="flex flex-col gap-3 lg:flex-row lg:items-start lg:justify-between">
                    <div className="space-y-2 flex-1 min-w-0">
                      <div className="flex flex-wrap items-center gap-2">
                        <span
                          className={`inline-flex items-center gap-1.5 rounded-md border px-2.5 py-0.5 font-mono-num text-[11px] font-bold uppercase ${
                            isSap
                              ? "border-sky-500/40 bg-sky-500/15 text-sky-300"
                              : "border-violet-500/40 bg-violet-500/15 text-violet-300"
                          }`}
                        >
                          <Zap className="h-3 w-3" />
                          {wh.targetSystem}
                        </span>

                        <span className="rounded border border-slate-700 bg-[#070B14] px-2 py-0.5 font-mono-num text-[11px] font-semibold text-slate-200">
                          {wh.eventName}
                        </span>

                        <span
                          className={`rounded border px-2 py-0.5 font-mono-num text-[11px] font-bold ${
                            isSuccess
                              ? "border-emerald-500/40 bg-emerald-500/15 text-emerald-300"
                              : "border-rose-500/40 bg-rose-500/15 text-rose-300"
                          }`}
                        >
                          HTTP {wh.httpStatus}
                        </span>

                        <span className="font-mono-num text-[11px] text-slate-400">
                          {wh.latencyMs} ms
                        </span>

                        {wh.defectLog && (
                          <>
                            <span className="rounded border border-amber-500/35 bg-amber-500/10 px-2 py-0.5 font-mono-num text-[11px] font-bold text-amber-300">
                              {wh.defectLog.ticketNumber}
                            </span>
                            <SeverityBadge
                              severity={wh.defectLog.severity}
                              score={wh.defectLog.severityScore}
                            />
                          </>
                        )}
                      </div>

                      <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-slate-400">
                        <span className="inline-flex items-center gap-1.5 font-mono-num text-[11px] text-slate-300 truncate max-w-full">
                          <Globe className="h-3.5 w-3.5 text-slate-500 shrink-0" />
                          <span className="truncate">{wh.endpointUrl}</span>
                        </span>
                        {wh.defectLog?.workCenter && (
                          <span>
                            Cell:{" "}
                            <strong className="text-slate-200">
                              {wh.defectLog.workCenter.code}
                            </strong>
                          </span>
                        )}
                        <span className="font-mono-num">
                          {formatShortDate(wh.createdAt)}
                        </span>
                      </div>
                    </div>

                    <div className="flex shrink-0 items-center gap-2">
                      <button
                        type="button"
                        onClick={() =>
                          setExpandedWebhookId(isExpanded ? null : wh.id)
                        }
                        className="inline-flex items-center gap-1.5 rounded-lg border border-slate-700 bg-[#070B14] px-3 py-2 text-xs font-semibold text-slate-200 hover:border-sky-500/50 hover:text-sky-300 transition-colors"
                      >
                        <Terminal className="h-3.5 w-3.5" />
                        {isExpanded ? "Hide JSON" : "Inspect Payload"}
                        {isExpanded ? (
                          <ChevronUp className="h-3.5 w-3.5" />
                        ) : (
                          <ChevronDown className="h-3.5 w-3.5" />
                        )}
                      </button>

                      {wh.defectLog && (
                        <Link
                          href={`/disposition?ticket=${wh.defectLog.ticketNumber}`}
                          className="inline-flex items-center gap-1 rounded-lg border border-slate-700 bg-[#070B14] px-3 py-2 text-xs font-semibold text-slate-200 hover:border-amber-500/50 hover:text-amber-300 transition-colors"
                        >
                          MRB
                          <ArrowUpRight className="h-3.5 w-3.5" />
                        </Link>
                      )}
                    </div>
                  </div>

                  {isExpanded && (
                    <div className="mt-4 rounded-xl border border-slate-800 bg-[#070B14] overflow-hidden">
                      <div className="flex items-center justify-between border-b border-slate-800 px-3.5 py-2 text-[11px] font-mono-num text-slate-400">
                        <span>POST {wh.endpointUrl}</span>
                        <button
                          type="button"
                          onClick={() => handleCopyPayload(wh.id, wh.payloadJson)}
                          className="inline-flex items-center gap-1 rounded border border-slate-700 bg-[#0E1524] px-2 py-0.5 text-[11px] font-semibold text-slate-300 hover:text-white"
                        >
                          {copiedWebhookId === wh.id ? (
                            <>
                              <Check className="h-3 w-3 text-emerald-400" />
                              Copied
                            </>
                          ) : (
                            <>
                              <Copy className="h-3 w-3" />
                              Copy JSON
                            </>
                          )}
                        </button>
                      </div>
                      <pre className="max-h-80 overflow-auto p-4 font-mono-num text-xs leading-relaxed text-sky-200">
                        {prettyJson}
                      </pre>
                    </div>
                  )}
                </div>
              );
            })
          )}
        </div>
      )}
    </div>
  );
}
