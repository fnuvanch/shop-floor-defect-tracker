"use client";

import React, { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import {
  CheckCircle2,
  RefreshCw,
  ArrowUpRight,
  ChevronDown,
  ChevronUp,
  Copy,
  Check,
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
    <div className="space-y-5 text-[#F3F4F6]">
      {/* Header */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between border-b border-[#1F2430] pb-4">
        <div>
          <h1 className="text-xl font-semibold tracking-tight text-[#F3F4F6]">
            Plant 04 / Escalations &amp; ERP Sync
          </h1>
          <p className="mt-1 text-sm text-[#9CA3AF]">
            Twilio SMS shift-lead paging for Critical defects and outbound SAP ERP QM OData &amp; Slack Ops webhook logs.
          </p>
        </div>

        <button
          type="button"
          onClick={loadAlerts}
          className="inline-flex items-center gap-1.5 rounded border border-[#1F2430] bg-[#11141B] px-3 py-1.5 text-xs font-medium text-[#9CA3AF] hover:border-[#2A3140] hover:text-[#F3F4F6] transition-colors duration-150 self-start sm:self-auto"
        >
          <RefreshCw className={`h-3.5 w-3.5 ${loading ? "animate-spin" : ""}`} />
          Refresh
        </button>
      </div>

      {/* Unified 4-Column Monochrome Hairline Strip */}
      <div className="rounded border border-[#1F2430] bg-[#11141B] grid grid-cols-2 sm:grid-cols-4 divide-y sm:divide-y-0 sm:divide-x divide-[#1F2430]">
        <div className="px-4 py-3">
          <p className="font-mono-num text-[10px] uppercase tracking-wider text-[#6B7280]">
            SMS Dispatched
          </p>
          <p className="mt-1 font-mono-num text-xl font-medium text-[#F3F4F6]">
            {alerts.length}
          </p>
        </div>
        <div className="px-4 py-3">
          <p className="font-mono-num text-[10px] uppercase tracking-wider text-[#6B7280]">
            Awaiting Ack
          </p>
          <p
            className={`mt-1 font-mono-num text-xl font-medium ${
              unacknowledgedCount > 0 ? "text-[#E5484D]" : "text-[#F3F4F6]"
            }`}
          >
            {unacknowledgedCount}
          </p>
        </div>
        <div className="px-4 py-3">
          <p className="font-mono-num text-[10px] uppercase tracking-wider text-[#6B7280]">
            ERP / Ops Webhooks
          </p>
          <p className="mt-1 font-mono-num text-xl font-medium text-[#F3F4F6]">
            {webhooks.length}
          </p>
        </div>
        <div className="px-4 py-3">
          <p className="font-mono-num text-[10px] uppercase tracking-wider text-[#6B7280]">
            Avg Webhook Latency
          </p>
          <p className="mt-1 font-mono-num text-xl font-medium text-[#F3F4F6]">
            {avgLatencyMs > 0 ? `${avgLatencyMs} ms` : "—"}
          </p>
        </div>
      </div>

      {/* Restrained Underline Tab Bar */}
      <div className="flex items-center gap-6 border-b border-[#1F2430]">
        <button
          type="button"
          onClick={() => setActiveTab("sms")}
          className={`pb-2.5 text-xs font-medium transition-colors duration-150 -mb-px ${
            activeTab === "sms"
              ? "border-b-2 border-[#E5A00D] text-[#F3F4F6]"
              : "border-b-2 border-transparent text-[#9CA3AF] hover:text-[#F3F4F6]"
          }`}
        >
          Twilio SMS Escalations{" "}
          <span className="ml-1 font-mono-num text-[11px] text-[#6B7280]">
            ({alerts.length})
          </span>
        </button>

        <button
          type="button"
          onClick={() => setActiveTab("webhooks")}
          className={`pb-2.5 text-xs font-medium transition-colors duration-150 -mb-px ${
            activeTab === "webhooks"
              ? "border-b-2 border-[#E5A00D] text-[#F3F4F6]"
              : "border-b-2 border-transparent text-[#9CA3AF] hover:text-[#F3F4F6]"
          }`}
        >
          Outbound ERP &amp; Ops Webhooks{" "}
          <span className="ml-1 font-mono-num text-[11px] text-[#6B7280]">
            ({webhooks.length})
          </span>
        </button>
      </div>

      {/* TAB 1: TWILIO SMS ESCALATIONS */}
      {activeTab === "sms" && (
        <div className="rounded border border-[#1F2430] bg-[#11141B] divide-y divide-[#1F2430]">
          {loading && alerts.length === 0 ? (
            <div className="p-10 text-center text-xs text-[#6B7280]">
              Loading SMS escalation log…
            </div>
          ) : alerts.length === 0 ? (
            <div className="p-10 text-center text-xs text-[#6B7280]">
              No Critical SMS alerts dispatched yet. Log a Critical defect or run a simulation to trigger an alert.
            </div>
          ) : (
            alerts.map((alert) => {
              const isUnacked = !alert.acknowledgedAt;
              return (
                <div
                  key={alert.id}
                  className={`p-4 sm:p-5 border-l-2 ${
                    isUnacked ? "border-l-[#E5484D]" : "border-l-transparent"
                  }`}
                >
                  <div className="flex flex-col gap-4 lg:flex-row lg:items-start lg:justify-between">
                    <div className="space-y-2.5 flex-1 min-w-0">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="font-mono-num text-sm font-medium text-[#F3F4F6]">
                          {alert.defectLog.ticketNumber}
                        </span>
                        <SeverityBadge
                          severity={alert.defectLog.severity}
                          score={alert.defectLog.severityScore}
                        />
                        <DispositionBadge status={alert.defectLog.dispositionStatus} />
                        <span className="font-mono-num text-[10px] uppercase tracking-wider text-[#6B7280]">
                          {alert.provider} · {alert.status}
                        </span>
                      </div>

                      <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-[#9CA3AF]">
                        <span>
                          Recipient:{" "}
                          <span className="text-[#F3F4F6]">{alert.recipientName}</span>{" "}
                          <span className="font-mono-num text-[#9CA3AF]">
                            ({alert.recipientPhone})
                          </span>
                        </span>
                        <span>
                          Station:{" "}
                          <span className="font-mono-num text-[#F3F4F6]">
                            {alert.defectLog.workCenter.code}
                          </span>{" "}
                          — {alert.defectLog.workCenter.name}
                        </span>
                        <span className="font-mono-num text-[#6B7280]">
                          {formatShortDate(alert.createdAt)}
                        </span>
                      </div>

                      {/* Recessed SMS Payload Block */}
                      <div className="rounded border border-[#1F2430] bg-[#0E1117]">
                        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#1F2430] px-3 py-1.5 font-mono-num text-[10px] text-[#6B7280]">
                          <span>TWILIO SMS PAYLOAD</span>
                          <span>SID: {alert.messageSid}</span>
                        </div>
                        <pre className="whitespace-pre-wrap p-3 font-mono-num text-xs leading-relaxed text-[#D1D5DB]">
                          {alert.messageBody}
                        </pre>
                      </div>
                    </div>

                    <div className="flex shrink-0 flex-row items-center gap-2 lg:flex-col lg:items-end">
                      {alert.acknowledgedAt ? (
                        <div className="text-right">
                          <p className="inline-flex items-center gap-1 font-mono-num text-[11px] font-medium text-[#30A46C]">
                            <CheckCircle2 className="h-3.5 w-3.5" />
                            ACKNOWLEDGED
                          </p>
                          <p className="font-mono-num text-[10px] text-[#6B7280]">
                            {alert.acknowledgedBy} · {formatShortDate(alert.acknowledgedAt)}
                          </p>
                        </div>
                      ) : (
                        <button
                          type="button"
                          disabled={ackingId === alert.id}
                          onClick={() => handleAcknowledge(alert.id, alert.recipientName)}
                          className="rounded border border-[#E5484D]/45 bg-[#E5484D]/10 px-3 py-1.5 text-xs font-medium text-[#F87171] hover:bg-[#E5484D]/20 disabled:opacity-50 transition-colors duration-150"
                        >
                          {ackingId === alert.id ? "Acknowledging…" : "Acknowledge Alert"}
                        </button>
                      )}

                      <Link
                        href={`/disposition?ticket=${alert.defectLog.ticketNumber}`}
                        className="inline-flex items-center gap-1 rounded border border-[#1F2430] bg-[#0E1117] px-3 py-1.5 text-xs font-medium text-[#9CA3AF] hover:border-[#2A3140] hover:text-[#F3F4F6] transition-colors duration-150"
                      >
                        Open in MRB
                        <ArrowUpRight className="h-3.5 w-3.5" />
                      </Link>
                    </div>
                  </div>
                </div>
              );
            })
          )}
        </div>
      )}

      {/* TAB 2: OUTBOUND ERP & OPS WEBHOOKS */}
      {activeTab === "webhooks" && (
        <div className="rounded border border-[#1F2430] bg-[#11141B] divide-y divide-[#1F2430]">
          {loading && webhooks.length === 0 ? (
            <div className="p-10 text-center text-xs text-[#6B7280]">
              Loading outbound ERP &amp; Ops webhook logs…
            </div>
          ) : webhooks.length === 0 ? (
            <div className="p-10 text-center space-y-1">
              <p className="text-sm font-medium text-[#F3F4F6]">
                No outbound webhook deliveries recorded
              </p>
              <p className="text-xs text-[#6B7280]">
                Critical defects and MRB dispositions emit SAP ERP QM OData and Slack Ops payloads.
              </p>
            </div>
          ) : (
            webhooks.map((wh) => {
              const isExpanded = expandedWebhookId === wh.id;
              const isSuccess = wh.httpStatus >= 200 && wh.httpStatus < 300;
              const prettyJson = formatJsonPretty(wh.payloadJson);

              return (
                <div key={wh.id} className="p-4 sm:p-5">
                  <div className="flex flex-col gap-3 lg:flex-row lg:items-start lg:justify-between">
                    <div className="space-y-1.5 flex-1 min-w-0">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="rounded-[3px] border border-[#2A3140] bg-[#0E1117] px-1.5 py-0.5 font-mono-num text-[10px] font-medium uppercase tracking-wider text-[#F3F4F6]">
                          {wh.targetSystem}
                        </span>

                        <span className="font-mono-num text-xs text-[#D1D5DB]">
                          {wh.eventName}
                        </span>

                        <span
                          className={`rounded-[3px] border px-1.5 py-0.5 font-mono-num text-[10px] uppercase ${
                            isSuccess
                              ? "border-[#30A46C]/40 bg-[#30A46C]/10 text-[#30A46C]"
                              : "border-[#E5484D]/40 bg-[#E5484D]/10 text-[#E5484D]"
                          }`}
                        >
                          HTTP {wh.httpStatus}
                        </span>

                        <span className="font-mono-num text-[11px] text-[#6B7280]">
                          {wh.latencyMs} ms
                        </span>

                        {wh.defectLog && (
                          <>
                            <span className="font-mono-num text-xs text-[#E5A00D]">
                              {wh.defectLog.ticketNumber}
                            </span>
                            <SeverityBadge
                              severity={wh.defectLog.severity}
                              score={wh.defectLog.severityScore}
                            />
                          </>
                        )}
                      </div>

                      <div className="flex flex-wrap items-center gap-x-4 gap-y-1 font-mono-num text-[11px] text-[#6B7280]">
                        <span className="truncate max-w-full text-[#9CA3AF]">
                          {wh.endpointUrl}
                        </span>
                        {wh.defectLog?.workCenter && (
                          <span>{wh.defectLog.workCenter.code}</span>
                        )}
                        <span>{formatShortDate(wh.createdAt)}</span>
                      </div>
                    </div>

                    <div className="flex shrink-0 items-center gap-2">
                      <button
                        type="button"
                        onClick={() =>
                          setExpandedWebhookId(isExpanded ? null : wh.id)
                        }
                        className="inline-flex items-center gap-1 rounded border border-[#1F2430] bg-[#0E1117] px-2.5 py-1.5 text-xs font-medium text-[#F3F4F6] hover:border-[#2A3140] transition-colors duration-150"
                      >
                        {isExpanded ? "Hide JSON" : "Inspect JSON"}
                        {isExpanded ? (
                          <ChevronUp className="h-3.5 w-3.5 text-[#6B7280]" />
                        ) : (
                          <ChevronDown className="h-3.5 w-3.5 text-[#6B7280]" />
                        )}
                      </button>

                      {wh.defectLog && (
                        <Link
                          href={`/disposition?ticket=${wh.defectLog.ticketNumber}`}
                          className="inline-flex items-center gap-1 rounded border border-[#1F2430] bg-[#0E1117] px-2.5 py-1.5 text-xs font-medium text-[#9CA3AF] hover:border-[#2A3140] hover:text-[#F3F4F6] transition-colors duration-150"
                        >
                          MRB
                          <ArrowUpRight className="h-3.5 w-3.5" />
                        </Link>
                      )}
                    </div>
                  </div>

                  {isExpanded && (
                    <div className="mt-3 rounded border border-[#1F2430] bg-[#0E1117] overflow-hidden">
                      <div className="flex items-center justify-between border-b border-[#1F2430] px-3 py-1.5 font-mono-num text-[10px] text-[#6B7280]">
                        <span className="truncate">POST {wh.endpointUrl}</span>
                        <button
                          type="button"
                          onClick={() => handleCopyPayload(wh.id, wh.payloadJson)}
                          className="inline-flex items-center gap-1 rounded border border-[#1F2430] bg-[#11141B] px-2 py-0.5 text-[10px] text-[#9CA3AF] hover:text-[#F3F4F6] shrink-0"
                        >
                          {copiedWebhookId === wh.id ? (
                            <>
                              <Check className="h-3 w-3 text-[#30A46C]" />
                              Copied
                            </>
                          ) : (
                            <>
                              <Copy className="h-3 w-3" />
                              Copy
                            </>
                          )}
                        </button>
                      </div>
                      <pre className="max-h-80 overflow-auto p-3.5 font-mono-num text-xs leading-relaxed text-[#D1D5DB] tactical-scroll">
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
