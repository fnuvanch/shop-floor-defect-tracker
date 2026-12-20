import type { PrismaClient, WebhookEventLog } from "@prisma/client";
import { prisma } from "./prisma";
import { getDefectTypeLabel, getShiftLabel } from "./constants";

export const DEFAULT_ERP_WEBHOOK_URL =
  "https://erp.plant04.internal/sap/opu/odata/sap/API_QUALITY_NOTIFICATION";
export const DEFAULT_SLACK_WEBHOOK_URL =
  "https://hooks.slack.com/services/T04PLANT04/B09QA102OPS/simulated-ops-channel";

export interface RecordAuditEventInput {
  defectLogId: string;
  eventType: string;
  actor: string;
  summary: string;
  metadata?: Record<string, unknown>;
  createdAt?: Date;
}

export async function recordAuditEvent(
  input: RecordAuditEventInput,
  client: PrismaClient = prisma
) {
  return client.auditEvent.create({
    data: {
      defectLogId: input.defectLogId,
      eventType: input.eventType,
      actor: input.actor,
      summary: input.summary,
      metadataJson: JSON.stringify(input.metadata ?? {}),
      ...(input.createdAt ? { createdAt: input.createdAt } : {}),
    },
  });
}

export interface SapQmNotificationInput {
  ticketNumber: string;
  lotNumber: string;
  workCenterCode: string;
  workCenterName: string;
  partNumber: string;
  partName: string;
  customer?: string;
  shift: string;
  operatorName: string;
  defectType: string;
  quantityAffected: number;
  measurementDeviation?: string | null;
  severity: string;
  severityScore: number;
  safetyImpact: boolean;
  lineStopRequired: boolean;
  dispositionStatus: string;
  dispositionBy?: string | null;
  dispositionNotes?: string | null;
  reworkMinutes?: number;
  scrapMaterialCost?: number;
  reworkLaborCost?: number;
  totalCostImpact?: number;
  notes?: string;
  createdAt?: Date | string;
}

export function buildSapQmNotificationPayload(input: SapQmNotificationInput) {
  const isCritical = input.severity === "CRITICAL";
  const timestamp =
    input.createdAt instanceof Date
      ? input.createdAt.toISOString()
      : input.createdAt || new Date().toISOString();

  return {
    "@odata.context": "$metadata#A_QualityNotification/$entity",
    Notification: input.ticketNumber,
    NotificationType: isCritical ? "Q1" : "Q2",
    Plant: "PL04",
    WorkCenter: input.workCenterCode,
    WorkCenterDescription: input.workCenterName,
    Material: input.partNumber,
    MaterialDescription: input.partName,
    CustomerAccount: input.customer ?? "INTERNAL",
    Batch: input.lotNumber,
    ShiftCode: input.shift,
    DefectCode: input.defectType,
    DefectDescription: getDefectTypeLabel(input.defectType),
    DefectQuantity: input.quantityAffected,
    BaseUnit: "EA",
    MeasurementDeviation: input.measurementDeviation ?? null,
    PriorityCode: isCritical ? "1-VERY_HIGH" : input.severity === "MAJOR" ? "2-HIGH" : "3-MEDIUM",
    SeverityLevel: input.severity,
    SeverityScore: input.severityScore,
    SafetyImpactIndicator: input.safetyImpact,
    ProductionLineStop: input.lineStopRequired,
    MRBDisposition: input.dispositionStatus,
    MRBAuthorizedBy: input.dispositionBy ?? null,
    MRBNotes: input.dispositionNotes ?? null,
    ReworkDurationMinutes: input.reworkMinutes ?? 0,
    CostImpactCurrency: "USD",
    ScrapMaterialCost: input.scrapMaterialCost ?? 0,
    ReworkLaborCost: input.reworkLaborCost ?? 0,
    TotalCostOfQuality: input.totalCostImpact ?? 0,
    ReportedBy: input.operatorName,
    InspectionNotes: input.notes ?? "",
    EventTimestampUtc: timestamp,
  };
}

export function buildSlackOpsPayload(
  input: SapQmNotificationInput,
  eventName: string
) {
  const isCritical = input.severity === "CRITICAL";
  const emoji = isCritical ? ":rotating_light:" : ":wrench:";
  const headerText =
    eventName === "MRB_DISPOSITION_POSTED"
      ? `${emoji} MRB Disposition Posted — ${input.ticketNumber} (${input.dispositionStatus})`
      : `${emoji} QA-102 ${input.severity} Quality Event — ${input.ticketNumber}`;

  return {
    channel: "#plant04-quality-ops",
    username: "QA-102 Command Center",
    event: eventName,
    text: `${headerText} | ${input.workCenterCode} | ${input.partNumber} × ${input.quantityAffected} pcs`,
    blocks: [
      {
        type: "header",
        text: {
          type: "plain_text",
          text: headerText,
        },
      },
      {
        type: "section",
        fields: [
          { type: "mrkdwn", text: `*Work Center:*\n${input.workCenterCode} — ${input.workCenterName}` },
          { type: "mrkdwn", text: `*Part / Lot:*\n${input.partNumber} (${input.lotNumber})` },
          { type: "mrkdwn", text: `*Defect:*\n${getDefectTypeLabel(input.defectType)} (×${input.quantityAffected})` },
          { type: "mrkdwn", text: `*Severity / Score:*\n${input.severity} (${input.severityScore}/100)` },
          { type: "mrkdwn", text: `*Shift / Operator:*\n${getShiftLabel(input.shift)} • ${input.operatorName}` },
          {
            type: "mrkdwn",
            text: `*MRB / Cost:*\n${input.dispositionStatus} • $${(input.totalCostImpact ?? 0).toFixed(2)}`,
          },
        ],
      },
    ],
  };
}

export interface DispatchOutboundWebhooksInput extends SapQmNotificationInput {
  defectLogId: string;
  eventName:
    | "QUALITY_NOTIFICATION_CREATED"
    | "CRITICAL_ESCALATION"
    | "MRB_DISPOSITION_POSTED"
    | string;
  erpWebhookUrl?: string;
  slackWebhookUrl?: string;
  includeSlack?: boolean;
  sapLatencyMs?: number;
  slackLatencyMs?: number;
}

/**
 * Generates and persists outbound enterprise integration webhook records
 * (SAP S/4HANA QM OData + Ops Slack) into `WebhookEventLog`.
 */
export async function dispatchOutboundWebhooks(
  input: DispatchOutboundWebhooksInput,
  client: PrismaClient = prisma
): Promise<WebhookEventLog[]> {
  const erpUrl = input.erpWebhookUrl || DEFAULT_ERP_WEBHOOK_URL;
  const slackUrl = input.slackWebhookUrl || DEFAULT_SLACK_WEBHOOK_URL;
  const createdAt =
    input.createdAt instanceof Date
      ? input.createdAt
      : input.createdAt
        ? new Date(input.createdAt)
        : undefined;

  const sapPayload = buildSapQmNotificationPayload(input);
  const sapLatencyMs = input.sapLatencyMs ?? 72 + Math.floor(Math.random() * 68);

  const recordsToCreate: Array<{
    defectLogId: string;
    targetSystem: string;
    endpointUrl: string;
    eventName: string;
    payloadJson: string;
    httpStatus: number;
    latencyMs: number;
    createdAt?: Date;
  }> = [
    {
      defectLogId: input.defectLogId,
      targetSystem: "SAP_ERP_QM",
      endpointUrl: erpUrl,
      eventName: input.eventName,
      payloadJson: JSON.stringify(sapPayload, null, 2),
      httpStatus: 202,
      latencyMs: sapLatencyMs,
      ...(createdAt ? { createdAt } : {}),
    },
  ];

  const shouldSendSlack =
    input.includeSlack ??
    (input.severity === "CRITICAL" ||
      input.lineStopRequired ||
      input.eventName === "CRITICAL_ESCALATION" ||
      input.eventName === "MRB_DISPOSITION_POSTED");

  if (shouldSendSlack) {
    const slackPayload = buildSlackOpsPayload(input, input.eventName);
    const slackLatencyMs = input.slackLatencyMs ?? 48 + Math.floor(Math.random() * 55);
    const slackCreatedAt = createdAt
      ? new Date(createdAt.getTime() + 450)
      : undefined;

    recordsToCreate.push({
      defectLogId: input.defectLogId,
      targetSystem: "SLACK_OPS",
      endpointUrl: slackUrl,
      eventName: input.eventName,
      payloadJson: JSON.stringify(slackPayload, null, 2),
      httpStatus: 200,
      latencyMs: slackLatencyMs,
      ...(slackCreatedAt ? { createdAt: slackCreatedAt } : {}),
    });
  }

  const created: WebhookEventLog[] = [];
  for (const data of recordsToCreate) {
    const row = await client.webhookEventLog.create({ data });
    created.push(row);
  }

  return created;
}
