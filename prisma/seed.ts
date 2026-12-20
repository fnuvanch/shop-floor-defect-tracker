import type { PrismaClient } from "@prisma/client";
import crypto from "crypto";
import { prisma as defaultPrisma } from "../src/lib/prisma";
import { calculateSeverity } from "../src/lib/severity-engine";
import { calculateDispositionCost } from "../src/lib/cost-engine";
import {
  getDefectTypeLabel,
  getShiftLabel,
  type DispositionStatus,
} from "../src/lib/constants";
import {
  getDefaultDefectWeights,
  toSeverityConfig,
} from "../src/lib/plant-config";
import {
  buildSapQmNotificationPayload,
  buildSlackOpsPayload,
  DEFAULT_ERP_WEBHOOK_URL,
  DEFAULT_SLACK_WEBHOOK_URL,
} from "../src/lib/enterprise-sync";

// Deterministic PRNG (Mulberry32) for consistent, reproducible 30-day dataset
function createRng(seed: number) {
  let a = seed;
  return function next() {
    let t = (a += 0x6d2b79f5);
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function pick<T>(rng: () => number, list: readonly T[]): T {
  return list[Math.floor(rng() * list.length)];
}

function weightedPick<T>(
  rng: () => number,
  entries: Array<{ item: T; weight: number }>
): T {
  const total = entries.reduce((sum, e) => sum + e.weight, 0);
  let r = rng() * total;
  for (const entry of entries) {
    r -= entry.weight;
    if (r <= 0) return entry.item;
  }
  return entries[entries.length - 1].item;
}

const OPERATORS = [
  "J. Morales (OP-1042)",
  "A. Chen (OP-1087)",
  "D. Kowalczyk (OP-1103)",
  "R. Patel (OP-1129)",
  "T. Washington (OP-1154)",
  "L. Nguyen (OP-1188)",
  "M. O'Connor (OP-1205)",
  "S. Haddad (OP-1221)",
  "K. Brooks (OP-1244)",
  "C. Ramirez (OP-1269)",
];

const LEADS = [
  "Marcus Vance (QA Lead)",
  "Elena Rostova (Shift 1 Lead)",
  "Darius Okafor (Shift 2 Lead)",
  "Sofia Alvarez (Weld/Fab Lead)",
  "Priya Nair (MRB Engineer)",
];

const DEFECT_NOTES: Record<string, string[]> = {
  DIMENSIONAL: [
    "Primary mounting bore measured +0.18mm over upper spec limit on CMM verification.",
    "Datum A flatness out of blueprint tolerance (+0.11mm) after roughing pass; tool wear suspected.",
    "M12x1.75 tapped hole failed NO-GO thread gauge inspection on fixture station 2.",
    "OD concentricity runout exceeded 0.08mm TIR during first-article check after insert change.",
  ],
  STRUCTURAL_CRACK: [
    "Hairline thermal crack observed along fillet weld root under fluorescent dye penetrant.",
    "Micro-fracture detected on flange boss after 400-ton forming stroke; coil lot quarantined.",
    "Stress crack propagating near hydraulic port wall during high-pressure proof cycle.",
  ],
  FUNCTIONAL_FAIL: [
    "Failed 3,200 PSI hydrostatic decay test (pressure drop 42 PSI/min vs 5 PSI max).",
    "Actuator spool sticking at 65% stroke during automated end-of-line functional bench check.",
    "Torque-to-turn measurement exceeded upper threshold (18.4 Nm vs 14.0 Nm max spec).",
  ],
  SURFACE_FINISH: [
    "Visible spindle chatter marks across sealing face; profilometer reading Ra 3.4 µm (spec ≤ 1.6 µm).",
    "Tool rub burnish on milled pocket floor due to degraded endmill flute geometry.",
    "Anodize etching streaks visible along mating edge following bath temperature drift.",
  ],
  ASSEMBLY_MISSING: [
    "Vision inspection camera flagged missing Viton O-ring in secondary cartridge port B.",
    "Two M6 retaining bolts omitted from sub-assembly cover prior to torque-verify gate.",
    "Wrong revision dowel pin pressed into locating bore during shift changeover.",
  ],
  CONTAMINATION: [
    "Aluminum machining chips trapped inside internal cross-drilled oil gallery after wash cycle.",
    "Coolant residue film discovered on adhesive bonding surface prior to seal curing.",
    "Steel blast media found inside threaded port cavity during final cleanliness audit.",
  ],
  COSMETIC: [
    "Minor 8mm scuff mark on external non-functional housing wall from dunnage transfer.",
    "Laser part serialization barcode low contrast; fails handheld scanner read on first pass.",
    "Light anodize discoloration near rack contact point; dimensional checks all pass.",
  ],
  PACKAGING: [
    "Outer shipping carton crushed on pallet corner; inner VCI bag intact.",
    "Lot traceability label printed wrong customer PO suffix; requires relabeling before dock release.",
  ],
};

const DEVIATION_SAMPLES: Record<string, string[]> = {
  DIMENSIONAL: ["+0.18mm OOT", "-0.12mm bore", "0.14mm runout", "+0.09mm flatness"],
  STRUCTURAL_CRACK: ["14mm weld crack", "4.2mm root fracture", "Boss micro-crack"],
  FUNCTIONAL_FAIL: ["42 PSI/min leak", "18.4 Nm torque", "Fail @ 3200 PSI"],
  SURFACE_FINISH: ["Ra 3.4 µm", "Ra 2.9 µm", "Chatter band 12mm"],
  ASSEMBLY_MISSING: ["Port B O-ring", "2x M6 bolts", "Pin rev mismatch"],
  CONTAMINATION: ["FOD > 400 µm", "Residue film", "Chips in gallery"],
  COSMETIC: ["8mm housing scuff", "Barcode Grade D", "Rack mark"],
  PACKAGING: ["Label mismatch", "Carton corner"],
};

const PHOTO_BY_DEFECT: Record<string, string> = {
  DIMENSIONAL: "/uploads/samples/bore-oot.svg",
  STRUCTURAL_CRACK: "/uploads/samples/weld-crack.svg",
  FUNCTIONAL_FAIL: "/uploads/samples/bore-oot.svg",
  SURFACE_FINISH: "/uploads/samples/surface-chatter.svg",
  ASSEMBLY_MISSING: "/uploads/samples/seal-missing.svg",
  CONTAMINATION: "/uploads/samples/surface-chatter.svg",
  COSMETIC: "/uploads/samples/surface-chatter.svg",
  PACKAGING: "/uploads/samples/seal-missing.svg",
};

const DISPOSITION_NOTES: Record<string, string[]> = {
  SCRAP: [
    "Non-recoverable geometry / structural integrity compromise. Red-tagged and moved to locked MRB scrap cage.",
    "Exceeds maximum weld repair allowance per customer spec. Authorized material write-off and replacement lot release.",
    "Pressure boundary failure cannot be salvaged safely. Scrapped and supplier SCAR opened.",
  ],
  REWORK: [
    "Re-machined sealing face on secondary setup and re-verified on CMM; all dimensions within tolerance.",
    "Disassembled, installed verified Viton O-ring, ultrasonic cleaned, and passed 100% re-test.",
    "Deburred, re-tapped affected holes with certified insert, and completed QA containment sign-off.",
  ],
  USE_AS_IS: [
    "MRB engineering review confirmed blemish is on non-functional external face; zero fit/form/function impact.",
    "Customer quality liaison approved minor cosmetic concession under deviation #DEV-2026-44.",
  ],
};

export interface SeedSummary {
  workCenters: number;
  parts: number;
  defects: number;
  alerts: number;
  webhooks: number;
  auditEvents: number;
}

export async function seedDatabase(
  client: PrismaClient = defaultPrisma
): Promise<SeedSummary> {
  console.log("Seeding QA-102 Quality Command Center database...");

  // Clear existing data cleanly in dependency order
  await client.webhookEventLog.deleteMany();
  await client.auditEvent.deleteMany();
  await client.smsAlertLog.deleteMany();
  await client.defectLog.deleteMany();
  await client.part.deleteMany();
  await client.workCenter.deleteMany();

  // 0. Seed / reset default PlantConfig
  const defaultWeightsJson = JSON.stringify(getDefaultDefectWeights());
  const plantConfig = await client.plantConfig.upsert({
    where: { id: "default" },
    update: {
      plantName: "Plant 04 — Precision Manufacturing",
      monthlyRevenue: 1850000,
      standardCogsRatio: 0.64,
      criticalThreshold: 70,
      majorThreshold: 40,
      ctsPartWeight: 20,
      safetyImpactWeight: 25,
      lineStopWeight: 20,
      defectWeightsJson: defaultWeightsJson,
      erpWebhookUrl: DEFAULT_ERP_WEBHOOK_URL,
    },
    create: {
      id: "default",
      plantName: "Plant 04 — Precision Manufacturing",
      monthlyRevenue: 1850000,
      standardCogsRatio: 0.64,
      criticalThreshold: 70,
      majorThreshold: 40,
      ctsPartWeight: 20,
      safetyImpactWeight: 25,
      lineStopWeight: 20,
      defectWeightsJson: defaultWeightsJson,
      erpWebhookUrl: DEFAULT_ERP_WEBHOOK_URL,
    },
  });

  const severityConfig = toSeverityConfig(plantConfig);

  // 1. Work Centers
  const workCentersData = [
    {
      slug: "workcenter-1",
      code: "WC-01",
      name: "CNC Turning Center 1",
      department: "Precision Machining",
      hourlyLaborRate: 88,
      shiftLeadName: "Elena Rostova",
      shiftLeadPhone: "+15550104101",
    },
    {
      slug: "workcenter-2",
      code: "WC-02",
      name: "400T Progressive Stamping Press",
      department: "Metal Forming",
      hourlyLaborRate: 74,
      shiftLeadName: "Darius Okafor",
      shiftLeadPhone: "+15550104102",
    },
    {
      slug: "workcenter-3",
      code: "WC-03",
      name: "Robotic TIG/MIG Weld Cell 3",
      department: "Welding & Fabrication",
      hourlyLaborRate: 82,
      shiftLeadName: "Sofia Alvarez",
      shiftLeadPhone: "+15550104103",
    },
    {
      slug: "workcenter-4",
      code: "WC-04",
      name: "5-Axis CNC Milling Cell 4",
      department: "Precision Machining",
      hourlyLaborRate: 95,
      shiftLeadName: "Marcus Vance",
      shiftLeadPhone: "+15550104104",
    },
    {
      slug: "workcenter-5",
      code: "WC-05",
      name: "Hydraulic Torque & Pressure Test Line",
      department: "Final Assembly",
      hourlyLaborRate: 68,
      shiftLeadName: "Priya Nair",
      shiftLeadPhone: "+15550104105",
    },
    {
      slug: "workcenter-6",
      code: "WC-06",
      name: "Anodize & Vision Packaging Cell",
      department: "Surface & Finish",
      hourlyLaborRate: 62,
      shiftLeadName: "Kevin Kowalski",
      shiftLeadPhone: "+15550104106",
    },
  ];

  const workCenters = await Promise.all(
    workCentersData.map((wc) => client.workCenter.create({ data: wc }))
  );

  // 2. Parts
  const partsData = [
    {
      partNumber: "PN-4820-AL",
      name: "Hydraulic Manifold Block",
      customer: "Caterpillar Industrial",
      unitMaterialCost: 148.5,
      standardReworkMinutes: 35,
      criticalToSafety: true,
    },
    {
      partNumber: "PN-7310-TI",
      name: "Turbine Housing Flange",
      customer: "AeroDyne Propulsion",
      unitMaterialCost: 312.0,
      standardReworkMinutes: 50,
      criticalToSafety: true,
    },
    {
      partNumber: "PN-2190-ST",
      name: "Steering Knuckle Forging",
      customer: "Magna Drivetrain",
      unitMaterialCost: 94.25,
      standardReworkMinutes: 25,
      criticalToSafety: true,
    },
    {
      partNumber: "PN-5504-BR",
      name: "High-Pressure Valve Cartridge",
      customer: "Parker Fluidics",
      unitMaterialCost: 68.4,
      standardReworkMinutes: 20,
      criticalToSafety: true,
    },
    {
      partNumber: "PN-3318-AL",
      name: "Gearbox Cover Casting",
      customer: "Eaton Powertrain",
      unitMaterialCost: 52.8,
      standardReworkMinutes: 18,
      criticalToSafety: false,
    },
    {
      partNumber: "PN-6092-SS",
      name: "Precision Drive Shaft Coupling",
      customer: "Cummins Motion",
      unitMaterialCost: 118.0,
      standardReworkMinutes: 30,
      criticalToSafety: false,
    },
    {
      partNumber: "PN-1145-ST",
      name: "Stamped Chassis Mounting Bracket",
      customer: "Navistar Commercial",
      unitMaterialCost: 19.6,
      standardReworkMinutes: 10,
      criticalToSafety: false,
    },
    {
      partNumber: "PN-8840-AL",
      name: "Sensor Housing Enclosure",
      customer: "Bosch Industrial",
      unitMaterialCost: 34.9,
      standardReworkMinutes: 12,
      criticalToSafety: false,
    },
  ];

  const parts = await Promise.all(
    partsData.map((p) => client.part.create({ data: p }))
  );

  // 3. Generate 30 days of realistic manufacturing defects
  const rng = createRng(1022026);
  const now = new Date();
  let ticketCounter = 1001;
  let totalCreated = 0;
  let wc04HasActiveCriticalLineStop = false;

  const smsRows: Array<{
    defectLogId: string;
    recipientName: string;
    recipientPhone: string;
    provider: string;
    messageSid: string;
    messageBody: string;
    status: string;
    acknowledgedBy: string | null;
    acknowledgedAt: Date | null;
    createdAt: Date;
  }> = [];

  const auditRows: Array<{
    defectLogId: string;
    eventType: string;
    actor: string;
    summary: string;
    metadataJson: string;
    createdAt: Date;
  }> = [];

  const webhookRows: Array<{
    defectLogId: string;
    targetSystem: string;
    endpointUrl: string;
    eventName: string;
    payloadJson: string;
    httpStatus: number;
    latencyMs: number;
    createdAt: Date;
  }> = [];

  const appUrl = process.env.NEXT_PUBLIC_APP_URL || "http://localhost:3000";

  function appendSideEffects(params: {
    defectId: string;
    ticketNumber: string;
    lotNumber: string;
    workCenter: (typeof workCenters)[number];
    part: (typeof parts)[number];
    operatorName: string;
    shift: string;
    defectType: string;
    quantityAffected: number;
    measurementDeviation: string | null;
    safetyImpact: boolean;
    lineStopRequired: boolean;
    notes: string;
    sev: ReturnType<typeof calculateSeverity>;
    dispositionStatus: DispositionStatus;
    dispositionBy: string | null;
    dispositionAt: Date | null;
    dispositionNotes: string | null;
    reworkMinutes: number;
    cost: ReturnType<typeof calculateDispositionCost>;
    createdAt: Date;
    daysAgo: number;
    forceUnacked?: boolean;
  }) {
    const {
      defectId,
      ticketNumber,
      lotNumber,
      workCenter,
      part,
      operatorName,
      shift,
      defectType,
      quantityAffected,
      measurementDeviation,
      safetyImpact,
      lineStopRequired,
      notes,
      sev,
      dispositionStatus,
      dispositionBy,
      dispositionAt,
      dispositionNotes,
      reworkMinutes,
      cost,
      createdAt,
      daysAgo,
      forceUnacked,
    } = params;

    // Audit 1: LOGGED
    auditRows.push({
      defectLogId: defectId,
      eventType: "LOGGED",
      actor: operatorName,
      summary: `Logged ${ticketNumber} at ${workCenter.code} (${part.partNumber} × ${quantityAffected} pcs)`,
      metadataJson: JSON.stringify({
        workCenterCode: workCenter.code,
        partNumber: part.partNumber,
        lotNumber,
        quantityAffected,
      }),
      createdAt,
    });

    // Audit 2: SCORED
    auditRows.push({
      defectLogId: defectId,
      eventType: "SCORED",
      actor: "Severity Engine",
      summary: `Scored ${sev.score}/100 (${sev.severity}) across ${sev.factors.length} risk factors`,
      metadataJson: JSON.stringify({
        score: sev.score,
        severity: sev.severity,
        factors: sev.factors,
      }),
      createdAt: new Date(createdAt.getTime() + 1000),
    });

    const sapInput = {
      ticketNumber,
      lotNumber,
      workCenterCode: workCenter.code,
      workCenterName: workCenter.name,
      partNumber: part.partNumber,
      partName: part.name,
      customer: part.customer,
      shift,
      operatorName,
      defectType,
      quantityAffected,
      measurementDeviation,
      severity: sev.severity,
      severityScore: sev.score,
      safetyImpact,
      lineStopRequired,
      dispositionStatus,
      dispositionBy,
      dispositionNotes,
      reworkMinutes,
      scrapMaterialCost: cost.scrapMaterialCost,
      reworkLaborCost: cost.reworkLaborCost,
      totalCostImpact: cost.totalCostImpact,
      notes,
      createdAt,
    };

    // Critical SMS + Outbound Webhooks
    if (sev.severity === "CRITICAL") {
      const messageSid = `SM${crypto.randomBytes(16).toString("hex")}`;
      const messageBody = [
        `[QA-102 CRITICAL] ${ticketNumber}`,
        `${workCenter.code} (${workCenter.name}) • ${getShiftLabel(shift)}`,
        `Part: ${part.partNumber} (${part.name}) × ${quantityAffected} pcs`,
        `Defect: ${getDefectTypeLabel(defectType)} | Severity Score: ${sev.score}/100`,
        `Action: Immediate containment & MRB disposition -> ${appUrl}/disposition?ticket=${ticketNumber}`,
      ].join("\n");

      const isAcknowledged =
        !forceUnacked && (daysAgo >= 2 || (daysAgo === 1 && rng() < 0.5));
      const acknowledgedAt = isAcknowledged
        ? new Date(createdAt.getTime() + (4 + Math.floor(rng() * 18)) * 60_000)
        : null;

      smsRows.push({
        defectLogId: defectId,
        recipientName: workCenter.shiftLeadName,
        recipientPhone: workCenter.shiftLeadPhone,
        provider: "TWILIO_SIMULATED",
        messageSid,
        messageBody,
        status: "DELIVERED",
        acknowledgedBy: isAcknowledged ? workCenter.shiftLeadName : null,
        acknowledgedAt,
        createdAt: new Date(createdAt.getTime() + 2000),
      });

      // Audit 3: SMS_DISPATCHED
      auditRows.push({
        defectLogId: defectId,
        eventType: "SMS_DISPATCHED",
        actor: "Twilio Escalation Engine",
        summary: `Dispatched Critical SMS to ${workCenter.shiftLeadName} (${workCenter.shiftLeadPhone})`,
        metadataJson: JSON.stringify({
          messageSid,
          provider: "TWILIO_SIMULATED",
          recipientName: workCenter.shiftLeadName,
        }),
        createdAt: new Date(createdAt.getTime() + 2000),
      });

      if (isAcknowledged && acknowledgedAt) {
        auditRows.push({
          defectLogId: defectId,
          eventType: "SMS_ACKNOWLEDGED",
          actor: workCenter.shiftLeadName,
          summary: `Shift lead acknowledged escalation SMS (${messageSid.slice(0, 12)}…)`,
          metadataJson: JSON.stringify({ messageSid }),
          createdAt: acknowledgedAt,
        });
      }

      // Critical Webhooks: SAP_ERP_QM + SLACK_OPS
      webhookRows.push({
        defectLogId: defectId,
        targetSystem: "SAP_ERP_QM",
        endpointUrl: plantConfig.erpWebhookUrl,
        eventName: "CRITICAL_ESCALATION",
        payloadJson: JSON.stringify(
          buildSapQmNotificationPayload({
            ...sapInput,
            dispositionStatus: "PENDING",
            dispositionBy: null,
            scrapMaterialCost: 0,
            reworkLaborCost: 0,
            totalCostImpact: 0,
          }),
          null,
          2
        ),
        httpStatus: 202,
        latencyMs: 68 + Math.floor(rng() * 64),
        createdAt: new Date(createdAt.getTime() + 2500),
      });

      webhookRows.push({
        defectLogId: defectId,
        targetSystem: "SLACK_OPS",
        endpointUrl: DEFAULT_SLACK_WEBHOOK_URL,
        eventName: "CRITICAL_ESCALATION",
        payloadJson: JSON.stringify(
          buildSlackOpsPayload(
            {
              ...sapInput,
              dispositionStatus: "PENDING",
              totalCostImpact: 0,
            },
            "CRITICAL_ESCALATION"
          ),
          null,
          2
        ),
        httpStatus: 200,
        latencyMs: 42 + Math.floor(rng() * 48),
        createdAt: new Date(createdAt.getTime() + 3000),
      });
    }

    // Dispositioned Audit + Webhooks
    if (dispositionStatus !== "PENDING" && dispositionBy && dispositionAt) {
      auditRows.push({
        defectLogId: defectId,
        eventType: "DISPOSITIONED",
        actor: dispositionBy,
        summary: `MRB disposition set to ${dispositionStatus} — Total CoQ $${cost.totalCostImpact.toFixed(2)}`,
        metadataJson: JSON.stringify({
          dispositionStatus,
          reworkMinutes,
          scrapMaterialCost: cost.scrapMaterialCost,
          reworkLaborCost: cost.reworkLaborCost,
          totalCostImpact: cost.totalCostImpact,
        }),
        createdAt: dispositionAt,
      });

      webhookRows.push({
        defectLogId: defectId,
        targetSystem: "SAP_ERP_QM",
        endpointUrl: plantConfig.erpWebhookUrl,
        eventName: "MRB_DISPOSITION_POSTED",
        payloadJson: JSON.stringify(
          buildSapQmNotificationPayload({
            ...sapInput,
            createdAt: dispositionAt,
          }),
          null,
          2
        ),
        httpStatus: 202,
        latencyMs: 74 + Math.floor(rng() * 72),
        createdAt: new Date(dispositionAt.getTime() + 1000),
      });

      if (sev.severity === "CRITICAL" || cost.totalCostImpact >= 500) {
        webhookRows.push({
          defectLogId: defectId,
          targetSystem: "SLACK_OPS",
          endpointUrl: DEFAULT_SLACK_WEBHOOK_URL,
          eventName: "MRB_DISPOSITION_POSTED",
          payloadJson: JSON.stringify(
            buildSlackOpsPayload(
              {
                ...sapInput,
                createdAt: dispositionAt,
              },
              "MRB_DISPOSITION_POSTED"
            ),
            null,
            2
          ),
          httpStatus: 200,
          latencyMs: 45 + Math.floor(rng() * 45),
          createdAt: new Date(dispositionAt.getTime() + 1500),
        });
      }
    }
  }

  for (let daysAgo = 29; daysAgo >= 0; daysAgo--) {
    const dayDate = new Date(now);
    dayDate.setDate(now.getDate() - daysAgo);
    const dayOfWeek = dayDate.getDay(); // 0=Sun, 6=Sat
    const isWeekend = dayOfWeek === 0 || dayOfWeek === 6;

    // Weekdays: 4–6 defects/day; Weekends: 1–3 defects/day
    const countForDay = isWeekend
      ? 1 + Math.floor(rng() * 3)
      : 4 + Math.floor(rng() * 3);

    for (let i = 0; i < countForDay; i++) {
      const shift = weightedPick(rng, [
        { item: "SHIFT_1", weight: 28 },
        { item: "SHIFT_2", weight: 38 },
        { item: "SHIFT_3", weight: 34 },
      ]);

      const createdAt = new Date(dayDate);
      let hour = 8;
      if (shift === "SHIFT_1") hour = 6 + Math.floor(rng() * 8);
      else if (shift === "SHIFT_2") hour = 14 + Math.floor(rng() * 8);
      else hour = (22 + Math.floor(rng() * 8)) % 24;
      createdAt.setHours(hour, Math.floor(rng() * 60), Math.floor(rng() * 60), 0);
      if (createdAt > now) {
        createdAt.setTime(now.getTime() - Math.floor(rng() * 180 + 10) * 60_000);
      }

      const workCenter = weightedPick(rng, [
        { item: workCenters[0], weight: 16 }, // WC-01
        { item: workCenters[1], weight: 14 }, // WC-02
        { item: workCenters[2], weight: 19 }, // WC-03
        { item: workCenters[3], weight: 25 }, // WC-04 (spotlight cell!)
        { item: workCenters[4], weight: 15 }, // WC-05
        { item: workCenters[5], weight: 11 }, // WC-06
      ]);

      let part = pick(rng, parts);
      if (workCenter.code === "WC-04") {
        part = weightedPick(rng, [
          { item: parts[0], weight: 35 },
          { item: parts[1], weight: 25 },
          { item: parts[4], weight: 20 },
          { item: parts[5], weight: 20 },
        ]);
      } else if (workCenter.code === "WC-02") {
        part = weightedPick(rng, [
          { item: parts[6], weight: 50 },
          { item: parts[2], weight: 30 },
          { item: parts[4], weight: 20 },
        ]);
      } else if (workCenter.code === "WC-05") {
        part = weightedPick(rng, [
          { item: parts[0], weight: 35 },
          { item: parts[3], weight: 45 },
          { item: parts[7], weight: 20 },
        ]);
      }

      let defectType: string;
      if (workCenter.code === "WC-04" || workCenter.code === "WC-01") {
        defectType = weightedPick(rng, [
          { item: "DIMENSIONAL", weight: 42 },
          { item: "SURFACE_FINISH", weight: 28 },
          { item: "CONTAMINATION", weight: 15 },
          { item: "STRUCTURAL_CRACK", weight: 10 },
          { item: "COSMETIC", weight: 5 },
        ]);
      } else if (workCenter.code === "WC-03") {
        defectType = weightedPick(rng, [
          { item: "STRUCTURAL_CRACK", weight: 38 },
          { item: "DIMENSIONAL", weight: 25 },
          { item: "SURFACE_FINISH", weight: 22 },
          { item: "CONTAMINATION", weight: 15 },
        ]);
      } else if (workCenter.code === "WC-05") {
        defectType = weightedPick(rng, [
          { item: "FUNCTIONAL_FAIL", weight: 42 },
          { item: "ASSEMBLY_MISSING", weight: 34 },
          { item: "CONTAMINATION", weight: 14 },
          { item: "COSMETIC", weight: 10 },
        ]);
      } else if (workCenter.code === "WC-06") {
        defectType = weightedPick(rng, [
          { item: "COSMETIC", weight: 38 },
          { item: "PACKAGING", weight: 30 },
          { item: "SURFACE_FINISH", weight: 20 },
          { item: "CONTAMINATION", weight: 12 },
        ]);
      } else {
        defectType = weightedPick(rng, [
          { item: "DIMENSIONAL", weight: 34 },
          { item: "STRUCTURAL_CRACK", weight: 22 },
          { item: "SURFACE_FINISH", weight: 24 },
          { item: "COSMETIC", weight: 20 },
        ]);
      }

      const quantityAffected = weightedPick(rng, [
        { item: 1, weight: 28 },
        { item: 2, weight: 20 },
        { item: 3, weight: 16 },
        { item: 5, weight: 13 },
        { item: 8, weight: 10 },
        { item: 12, weight: 7 },
        { item: 18, weight: 4 },
        { item: 28, weight: 2 },
      ]);

      const highRiskDefect =
        defectType === "STRUCTURAL_CRACK" || defectType === "FUNCTIONAL_FAIL";
      const safetyImpact =
        (highRiskDefect && part.criticalToSafety && rng() < 0.55) ||
        (highRiskDefect && rng() < 0.22) ||
        (defectType === "DIMENSIONAL" && part.criticalToSafety && rng() < 0.16);
      const lineStopRequired =
        (safetyImpact && rng() < 0.65) ||
        (quantityAffected >= 12 && rng() < 0.45) ||
        (highRiskDefect && rng() < 0.2);

      const sev = calculateSeverity(
        {
          defectType,
          quantityAffected,
          safetyImpact,
          lineStopRequired,
          partCriticalToSafety: part.criticalToSafety,
          unitMaterialCost: part.unitMaterialCost,
        },
        severityConfig
      );

      let dispositionStatus: DispositionStatus = "PENDING";
      const keepPending =
        daysAgo <= 1 ? rng() < 0.62 : daysAgo <= 3 ? rng() < 0.18 : rng() < 0.04;

      if (!keepPending) {
        if (defectType === "STRUCTURAL_CRACK" || sev.severity === "CRITICAL") {
          dispositionStatus = weightedPick(rng, [
            { item: "SCRAP" as DispositionStatus, weight: 68 },
            { item: "REWORK" as DispositionStatus, weight: 28 },
            { item: "USE_AS_IS" as DispositionStatus, weight: 4 },
          ]);
        } else if (defectType === "COSMETIC" || defectType === "PACKAGING") {
          dispositionStatus = weightedPick(rng, [
            { item: "USE_AS_IS" as DispositionStatus, weight: 48 },
            { item: "REWORK" as DispositionStatus, weight: 42 },
            { item: "SCRAP" as DispositionStatus, weight: 10 },
          ]);
        } else {
          dispositionStatus = weightedPick(rng, [
            { item: "REWORK" as DispositionStatus, weight: 56 },
            { item: "SCRAP" as DispositionStatus, weight: 32 },
            { item: "USE_AS_IS" as DispositionStatus, weight: 12 },
          ]);
        }
      }

      let reworkMinutes = 0;
      if (dispositionStatus === "REWORK") {
        const factor = 0.75 + rng() * 0.65;
        reworkMinutes = Math.max(
          15,
          Math.round(part.standardReworkMinutes * quantityAffected * factor)
        );
      } else if (dispositionStatus === "SCRAP") {
        reworkMinutes = 15;
      } else if (dispositionStatus === "USE_AS_IS") {
        reworkMinutes = rng() < 0.4 ? 10 : 0;
      }

      const cost = calculateDispositionCost({
        dispositionStatus,
        quantityAffected,
        unitMaterialCost: part.unitMaterialCost,
        hourlyLaborRate: workCenter.hourlyLaborRate,
        reworkMinutes,
      });

      const dispositionAt =
        dispositionStatus === "PENDING"
          ? null
          : new Date(createdAt.getTime() + (45 + Math.floor(rng() * 240)) * 60_000);

      const dateStamp = createdAt.toISOString().slice(2, 10).replace(/-/g, "");
      const lotSuffix = shift === "SHIFT_1" ? "A" : shift === "SHIFT_2" ? "B" : "C";
      const ticketNumber = `NCR-2026-${String(ticketCounter++).padStart(4, "0")}`;
      const operatorName = pick(rng, OPERATORS);
      const measurementDeviation = pick(
        rng,
        DEVIATION_SAMPLES[defectType] ?? ["OOT"]
      );
      const notes = pick(
        rng,
        DEFECT_NOTES[defectType] ?? ["Defect logged at station."]
      );
      const dispositionBy =
        dispositionStatus === "PENDING" ? null : pick(rng, LEADS);
      const dispositionNotes =
        dispositionStatus === "PENDING"
          ? null
          : pick(rng, DISPOSITION_NOTES[dispositionStatus] ?? ["Closed by MRB."]);

      const defectRecord = await client.defectLog.create({
        data: {
          ticketNumber,
          lotNumber: `LOT-${dateStamp}-${lotSuffix}`,
          workCenterId: workCenter.id,
          partId: part.id,
          operatorName,
          shift,
          defectType,
          quantityAffected,
          measurementDeviation,
          safetyImpact,
          lineStopRequired,
          notes,
          photoUrl: rng() < 0.72 ? PHOTO_BY_DEFECT[defectType] : null,
          severityScore: sev.score,
          severity: sev.severity,
          severityRationale: JSON.stringify(sev.factors),
          dispositionStatus,
          dispositionBy,
          dispositionAt,
          dispositionNotes,
          reworkMinutes,
          scrapMaterialCost: cost.scrapMaterialCost,
          reworkLaborCost: cost.reworkLaborCost,
          totalCostImpact: cost.totalCostImpact,
          createdAt,
        },
      });

      totalCreated++;

      if (
        workCenter.code === "WC-04" &&
        daysAgo <= 1 &&
        dispositionStatus === "PENDING" &&
        sev.severity === "CRITICAL" &&
        lineStopRequired
      ) {
        wc04HasActiveCriticalLineStop = true;
      }

      appendSideEffects({
        defectId: defectRecord.id,
        ticketNumber: defectRecord.ticketNumber,
        lotNumber: defectRecord.lotNumber,
        workCenter,
        part,
        operatorName,
        shift,
        defectType,
        quantityAffected,
        measurementDeviation,
        safetyImpact,
        lineStopRequired,
        notes,
        sev,
        dispositionStatus,
        dispositionBy,
        dispositionAt,
        dispositionNotes,
        reworkMinutes,
        cost,
        createdAt,
        daysAgo,
      });
    }
  }

  // Guarantee WC-04 has at least 1 recent active lineStopRequired pending Critical defect
  if (!wc04HasActiveCriticalLineStop) {
    const wc04 = workCenters.find((w) => w.code === "WC-04") ?? workCenters[3];
    const manifoldPart = parts.find((p) => p.partNumber === "PN-4820-AL") ?? parts[0];
    const spotlightCreatedAt = new Date(now.getTime() - 28 * 60_000);
    const dateStamp = spotlightCreatedAt.toISOString().slice(2, 10).replace(/-/g, "");
    const ticketNumber = `NCR-2026-${String(ticketCounter++).padStart(4, "0")}`;
    const defectType = "STRUCTURAL_CRACK";
    const quantityAffected = 4;
    const safetyImpact = true;
    const lineStopRequired = true;

    const sev = calculateSeverity(
      {
        defectType,
        quantityAffected,
        safetyImpact,
        lineStopRequired,
        partCriticalToSafety: manifoldPart.criticalToSafety,
        unitMaterialCost: manifoldPart.unitMaterialCost,
      },
      severityConfig
    );

    const cost = calculateDispositionCost({
      dispositionStatus: "PENDING",
      quantityAffected,
      unitMaterialCost: manifoldPart.unitMaterialCost,
      hourlyLaborRate: wc04.hourlyLaborRate,
      reworkMinutes: 0,
    });

    const operatorName = "J. Morales (OP-1042)";
    const shift = "SHIFT_2";
    const measurementDeviation = "+0.22mm port wall fracture";
    const notes =
      "Active containment alert: Stress fracture & +0.22mm bore OOT identified on 5-Axis CNC Milling Cell 4 during in-process CMM check. Cell halted pending urgent MRB disposition.";

    const spotlightDefect = await client.defectLog.create({
      data: {
        ticketNumber,
        lotNumber: `LOT-${dateStamp}-B`,
        workCenterId: wc04.id,
        partId: manifoldPart.id,
        operatorName,
        shift,
        defectType,
        quantityAffected,
        measurementDeviation,
        safetyImpact,
        lineStopRequired,
        notes,
        photoUrl: "/uploads/samples/bore-oot.svg",
        severityScore: sev.score,
        severity: sev.severity,
        severityRationale: JSON.stringify(sev.factors),
        dispositionStatus: "PENDING",
        dispositionBy: null,
        dispositionAt: null,
        dispositionNotes: null,
        reworkMinutes: 0,
        scrapMaterialCost: 0,
        reworkLaborCost: 0,
        totalCostImpact: 0,
        createdAt: spotlightCreatedAt,
      },
    });

    totalCreated++;

    appendSideEffects({
      defectId: spotlightDefect.id,
      ticketNumber: spotlightDefect.ticketNumber,
      lotNumber: spotlightDefect.lotNumber,
      workCenter: wc04,
      part: manifoldPart,
      operatorName,
      shift,
      defectType,
      quantityAffected,
      measurementDeviation,
      safetyImpact,
      lineStopRequired,
      notes,
      sev,
      dispositionStatus: "PENDING",
      dispositionBy: null,
      dispositionAt: null,
      dispositionNotes: null,
      reworkMinutes: 0,
      cost,
      createdAt: spotlightCreatedAt,
      daysAgo: 0,
      forceUnacked: true,
    });
  }

  // Batch-insert SMS alerts, AuditEvents, and WebhookEventLogs for fast local & Turso execution
  if (smsRows.length > 0) {
    await client.smsAlertLog.createMany({ data: smsRows });
  }
  if (auditRows.length > 0) {
    await client.auditEvent.createMany({ data: auditRows });
  }
  if (webhookRows.length > 0) {
    await client.webhookEventLog.createMany({ data: webhookRows });
  }

  const summary: SeedSummary = {
    workCenters: workCenters.length,
    parts: parts.length,
    defects: totalCreated,
    alerts: smsRows.length,
    webhooks: webhookRows.length,
    auditEvents: auditRows.length,
  };

  console.log(
    `Seed complete: ${summary.workCenters} work centers, ${summary.parts} parts, ${summary.defects} defect logs (30 days), ${summary.alerts} Twilio SMS alerts, ${summary.auditEvents} audit events, ${summary.webhooks} enterprise webhook logs.`
  );

  return summary;
}

const isDirectExecution =
  typeof process !== "undefined" &&
  Array.isArray(process.argv) &&
  Boolean(process.argv[1]?.replace(/\\/g, "/").match(/(^|\/)prisma\/seed\.ts$/));

if (isDirectExecution) {
  seedDatabase(defaultPrisma)
    .catch((err) => {
      console.error("Seed failed:", err);
      process.exit(1);
    })
    .finally(async () => {
      await defaultPrisma.$disconnect();
    });
}
