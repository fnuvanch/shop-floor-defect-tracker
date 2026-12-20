import crypto from "crypto";
import { prisma } from "./prisma";
import { getDefectTypeLabel, getShiftLabel } from "./constants";

export interface CriticalAlertParams {
  defectLogId: string;
  ticketNumber: string;
  workCenterCode: string;
  workCenterName: string;
  shift: string;
  partNumber: string;
  partName: string;
  defectType: string;
  quantityAffected: number;
  severityScore: number;
  recipientName: string;
  recipientPhone: string;
}

function generateTwilioSid(): string {
  return `SM${crypto.randomBytes(16).toString("hex")}`;
}

/**
 * Dispatches a Critical Quality Escalation SMS to the assigned Shift Lead.
 * Uses real Twilio REST API if TWILIO_ACCOUNT_SID, TWILIO_AUTH_TOKEN, and TWILIO_FROM_NUMBER
 * are configured; otherwise runs the built-in Twilio Simulator and persists the delivery log.
 */
export async function dispatchCriticalSmsAlert(params: CriticalAlertParams) {
  const appUrl = process.env.NEXT_PUBLIC_APP_URL || "http://localhost:3000";
  const defectLabel = getDefectTypeLabel(params.defectType);
  const shiftLabel = getShiftLabel(params.shift);

  const messageBody = [
    `[QA-102 CRITICAL] ${params.ticketNumber}`,
    `${params.workCenterCode} (${params.workCenterName}) • ${shiftLabel}`,
    `Part: ${params.partNumber} (${params.partName}) × ${params.quantityAffected} pcs`,
    `Defect: ${defectLabel} | Severity Score: ${params.severityScore}/100`,
    `Action: Immediate containment & MRB disposition -> ${appUrl}/disposition?ticket=${params.ticketNumber}`,
  ].join("\n");

  const accountSid = process.env.TWILIO_ACCOUNT_SID;
  const authToken = process.env.TWILIO_AUTH_TOKEN;
  const fromNumber = process.env.TWILIO_FROM_NUMBER;

  let provider = "TWILIO_SIMULATED";
  let messageSid = generateTwilioSid();
  let status = "DELIVERED";

  if (accountSid && authToken && fromNumber) {
    provider = "TWILIO_LIVE";
    try {
      const formBody = new URLSearchParams({
        To: params.recipientPhone,
        From: fromNumber,
        Body: messageBody,
      });

      const response = await fetch(
        `https://api.twilio.com/2010-04-01/Accounts/${accountSid}/Messages.json`,
        {
          method: "POST",
          headers: {
            Authorization: `Basic ${Buffer.from(`${accountSid}:${authToken}`).toString("base64")}`,
            "Content-Type": "application/x-www-form-urlencoded",
          },
          body: formBody.toString(),
        }
      );

      if (response.ok) {
        const data = (await response.json()) as { sid?: string; status?: string };
        messageSid = data.sid || messageSid;
        status = (data.status || "QUEUED").toUpperCase();
      } else {
        status = "FAILED";
      }
    } catch {
      status = "FAILED";
    }
  } else {
    // Rich server-side Twilio simulator log
    console.log(
      `\n================ [TWILIO SMS SIMULATOR] ================\n` +
        `SID:    ${messageSid}\n` +
        `To:     ${params.recipientName} <${params.recipientPhone}>\n` +
        `Status: ${status}\n` +
        `Body:\n${messageBody}\n` +
        `========================================================\n`
    );
  }

  const alertRecord = await prisma.smsAlertLog.create({
    data: {
      defectLogId: params.defectLogId,
      recipientName: params.recipientName,
      recipientPhone: params.recipientPhone,
      provider,
      messageSid,
      messageBody,
      status,
    },
  });

  return alertRecord;
}
