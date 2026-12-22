# Shop-Floor Defect Tracker

[![Next.js 15](https://img.shields.io/badge/Next.js-15-000000?logo=nextdotjs&logoColor=white)](https://nextjs.org/)
[![TypeScript](https://img.shields.io/badge/TypeScript-5.8-3178C6?logo=typescript&logoColor=white)](https://www.typescriptlang.org/)
[![Prisma 6](https://img.shields.io/badge/Prisma-6.5-2D3748?logo=prisma&logoColor=white)](https://www.prisma.io/)
[![Tailwind CSS v4](https://img.shields.io/badge/Tailwind_CSS-v4-06B6D4?logo=tailwindcss&logoColor=white)](https://tailwindcss.com/)
[![SQLite / Turso LibSQL](https://img.shields.io/badge/DB-SQLite_%7C_Turso_LibSQL-4FF8D2?logo=turso&logoColor=000000)](https://turso.tech/)
[![CI](https://img.shields.io/badge/CI-GitHub_Actions-2088FF?logo=githubactions&logoColor=white)](.github/workflows/ci.yml)

**Operational Forward-Deployed Engineering (FDE) Case Study:** A full-stack industrial quality operations and **Cost of Quality (CoQ)** platform connecting **zero-login QR shop-floor defect intake**, a **customer-configurable deterministic severity engine**, **automated Twilio SMS & SAP QM OData webhooks**, **MRB disposition costing with immutable audit trails**, and a **live Plant P&L gross margin dashboard**.

---

## Executive Case Study: Field Problem -> FDE Discovery -> Quantified P&L Impact

Mid-market discrete manufacturers routinely lose **2%–5% of gross margin** to Cost of Poor Quality (CoPQ) without seeing it until month-end ERP close. The Defect Tracker was engineered around a typical 6-cell precision manufacturing facility (**Plant 04**, `$1.85M/mo` baseline revenue, `64%` standard COGS).

| Dimension | Legacy Plant Failure Mode | FDE Field Discovery | Defect Tracker Operational Intervention | Quantified Plant Impact |
| :--- | :--- | :--- | :--- | :--- |
| **Defect-to-Containment Latency** | Paper NCR red tags & shared kiosk logins cause **4–8 hr** delays before QA learns a CNC cell is cutting out-of-tolerance parts. | Operators abandon login portals under shift pressure; lighting glare makes dark screens unreadable at the spindle. | **Zero-login QR-bound daylight mobile intake** (`/inspect/workcenter-4`) + deterministic severity scoring + instant **Twilio SMS** & **SAP QM** webhook dispatch. | Compresses containment latency from **hours to < 30 seconds**, halting bad-lot runs before whole batches scrap out. |
| **Blind Scrap & Rework Leakage** | Material write-offs and off-standard rework hours get buried in general overhead variances; MRB queues stall in email threads. | Shift leads lack live burdened labor rates and unit BOM costs when deciding **Scrap vs. Rework vs. Use-As-Is**. | **MRB Disposition Workbench** (`/disposition`) with live Material + Labor calculator, photo evidence viewer, and **immutable NCR audit timeline**. | Eliminates uncosted rework leakage and creates an ISO 9001 / IATF 16949-ready cost and approval trail on every ticket. |
| **Executive Margin Blindness** | Plant Manager and CFO only see scrap dollars 30 days later in monthly GL reconciliations—too late to intervene by cell or shift. | Leadership needs daily visibility translated into **Gross Margin basis points (bps)**, Pareto defect drivers, and shift-level variance. | **3-Zone Light-Mode CoQ Command Center** (`/`) with **Dynamic White-Label Customer Theming**, live **Plant 04 Spatial Floor Map**, P&L context drawer, plain-English view filtering, and 1-click **Finance CSV / SAP JSON** exports. | Surfaces **daily basis-point gross margin erosion** by work center, part number, and shift so ops can target the top 20% Pareto drivers immediately. |
| **Site Rollout & Rules Drift** | Changing severity thresholds, burdened labor rates, or BOM costs requires engineering PRs and redeploys across plants. | Quality Engineers need direct control over scoring weights and CTS flags without touching code. | **Plant Ontology & Rules Studio** (`/config`) with live sliders, **Rule Test Sandbox**, and inline Work Center / Part ontology editors. | Cuts new-plant onboarding & threshold tuning from **weeks of dev tickets to < 5 minutes** of self-service configuration. |

---

## Visual Showcase

### 1. Executive CoQ Dashboard & P&L Context Drawer (`/`)
Clean light-mode 3-zone master-detail workspace with fixed customer white-label sidebar (`Current Tools` / `Granite Flow Controls` / `Apex Precision`), editorial serif header, **Plain-English View Editor**, 4-card KPI strip, Daily CoQ Trend, and right-hand P&L Gross Margin Impact & AI Containment Recommendation drawer.

![Executive CoQ Dashboard & P&L Margin Impact](docs/screenshots/coq-dashboard-dark.png)

### 2. Live Plant 04 Spatial Floor Map & Costly Parts Ledger (`/`)
Real-time bay-level telemetry (`FROM PLC / QR TELEMETRY`) across 6 work centers with semantic status pills, click-to-filter cross-filtering, breakdown charts, and selectable master table rows highlighted in the active customer's brand accent.

![Live Plant 04 Spatial Floor Map & FDE Demo Simulator](docs/screenshots/plant-floor-map.png)

### 3. Zero-Login Shop-Floor Mobile Surface (`/inspect/workcenter-4`)
Minimal-chrome mobile inspection card pre-bound via station QR code—featuring an editable operator submitter chip, Part/Lot/Work Center inputs, 4-button segmented defect count selector (`0 | 1 | 2 | 3+`), dashed `+ Add photo` dropzone, and full-width brand-accent submit button.

![Zero-Login Daylight Mobile Shop Floor Form](docs/screenshots/shop-floor-mobile.png)

### 4. MRB Disposition Workbench with Confidence-Flagged Extraction & Staged Write-Back (`/disposition`)
True 3-zone Material Review Board triage workspace combining a selectable queue, uncropped CMM photo evidence (`FROM SHOP FLOOR QR`), **Confidence-Flagged Extraction** (`88% confidence · review` with `Accept` / `Edit`), automated Scrap-vs-Rework AI recommendation, staged SAP QM write-back costing, and an immutable NCR audit trail.

![MRB Disposition Workbench with Live Cost Calculator & Audit Trail](docs/screenshots/disposition-workbench.png)

### 5. Plant Ontology & Severity Rules Studio (`/config`)
Zero-code FDE configuration console with **Plain-English Rule Editing** (e.g., *"Lower critical threshold to 65"*), staged write-back confirmations, inline Work Center & Part ontology tables, and a right-hand **Live Rule Test Sandbox** drawer.

![Plant Ontology & Severity Rules Studio](docs/screenshots/ontology-config-studio.png)

### 6. Native SMS Messaging Thread & Outbound SAP/ERP Webhook Inspector (`/alerts`)
Master-detail escalation hub pairing a realistic **Native SMS Messaging Thread** (customer monogram avatar, brand-accent outbound Critical alert bubble, delivery telemetry & acknowledgment) with an expandable `FROM SAP QM ODATA` JSON payload inspector.

![Twilio SMS Escalations & Outbound SAP/ERP Webhook Inspector](docs/screenshots/alerts-webhooks.png)

---

## 30-Second Recruiter Walkthrough

The Defect Tracker ships with **Live Customer White-Label Switching**, **Plain-English View & Rule Editing**, and a slim **FDE Sandbox Bar** so reviewers can experience the entire FDE Suite workflow in 30 seconds:

1. **Test Dynamic Customer White-Label Theming:** In the fixed left sidebar (Zone A), switch between **Current Tools** (Amber `#D97706` · `SAP QM + Epicor`), **Granite Flow Controls** (Crimson `#BE123C` · `Windchill + JobBOSS`), and **Apex Precision** (Cobalt `#1D4ED8` · `Acumatica + MaintainX`) to watch the entire UI, System of Record card, active indicators, and SMS bubbles re-skin live.
2. **Edit the Dashboard in Plain English:** Click **`Edit this view in plain English`** in the header and type *"Show Critical defects on Shift 2"* or *"Filter WC-04 last 7 days"* to watch natural-language filter parsing update the KPI strip, charts, and P&L drawer live.
3. **Simulate a Critical Shop-Floor Escape:** Click **`Simulate WC-04 Escape`** in the FDE Sandbox bar (`POST /api/demo/simulate`). Watch a live `STRUCTURAL_CRACK` line-stop defect fire on **5-Axis CNC Milling Cell 4**, score deterministically as **CRITICAL**, trigger a **Twilio SMS** + **`SAP_ERP_QM`** / **`SLACK_OPS`** webhooks, and flag **WC-04** on the Plant Floor Map.
4. **Review Confidence-Flagged Evidence & Stage MRB Write-Back:** Jump into `/disposition` (`Review & Disposition`), verify the `88% confidence · review` measurement extraction (`Accept` / `Edit`), review the automated Scrap-vs-Rework AI callout, and click **`Approve disposition`** to stage and persist Material + Labor CoQ and append to the immutable audit trail.
5. **Inspect Native SMS Thread, Tune Ontology & Reset:** View the native SMS conversation and SAP OData JSON in `/alerts`, test **`Edit rules in plain English`** + the Live Rule Test Sandbox in `/config`, try the zero-chrome mobile form at `/inspect/workcenter-4`, and click **`Reset Demo`** (`POST /api/demo/reset`) anytime to restore the clean 30-day seeded dataset (111 defect logs across 6 work centers and 8 parts).

---

## System Architecture

```mermaid
flowchart LR
    subgraph ShopFloor["Shop Floor (Daylight Mobile Mode)"]
        QR["Station QR Placard (/qr)"] --> Form["Zero-Login Intake (/inspect/[slug])"]
        Upload["Photo Evidence (POST /api/uploads)"] --> Form
    end

    subgraph CoreEngine["Next.js App Router Backend & Configurable Engines"]
        Form --> IntakeAPI["POST /api/defects (Zod Validated)"]
        ConfigStudio["Ontology & Rules Studio (/config)"] --> ConfigAPI["GET/PATCH /api/config"]
        ConfigAPI --> PlantCfg[("PlantConfig Ontology")]
        PlantCfg --> SevEngine["Deterministic Severity Engine (0-100)"]
        IntakeAPI --> SevEngine
        SevEngine --> DB[("SQLite Local / Turso LibSQL")]
        SevEngine --> Audit["Immutable AuditEvent Timeline"]
        Audit --> DB
    end

    subgraph Escalations["Automated Escalations & ERP Sync"]
        SevEngine -- "CRITICAL (Score >= Threshold)" --> Twilio["Twilio SMS (Simulator / Live)"]
        SevEngine -- "Critical & Disposition Events" --> Webhooks["SAP QM OData & Ops Slack Webhooks"]
        Twilio --> AlertsHub["SMS & ERP Hub (/alerts)"]
        Webhooks --> AlertsHub
    end

    subgraph MRBandExec["MRB Disposition & Executive P&L (3-Zone White-Label SaaS)"]
        DB --> MRB["MRB Disposition Workbench (/disposition)"]
        MRB --> CostEngine["Material + Labor Cost Engine"]
        CostEngine --> DB
        DB --> CoQ["Executive CoQ & Plant Floor Map (/)"]
        CoQ --> Export["Finance CSV / SAP QM JSON (/api/export)"]
    end
```

### Design System & Architecture Decision Records
- **Antigravity UI/UX Design Playbook (`ANTIGRAVITY_DESIGN.md`):** See **[`ANTIGRAVITY_DESIGN.md`](./ANTIGRAVITY_DESIGN.md)** for the practical developer & agent UI contract (exact CSS tokens, white-label tenant variables, Tailwind component recipes, anti-slop redlines, and pre-ship visual QA checklist for all future screens).
- **FDE Suite Design Specification (`DESIGN.md`):** See **[`DESIGN.md`](./DESIGN.md)** for the machine-readable YAML token spec, **Dynamic Customer White-Label Theming** (Current Tools Amber `#D97706`, Granite Flow Controls Crimson `#BE123C`, Apex Precision Cobalt `#1D4ED8`), **3-Zone Master-Detail Desktop Shell**, **Zero-Login Mobile Surface**, **Native SMS Messaging Thread**, and the **4 Signature AI-Native Interaction Patterns** (Confidence-Flagged Extraction, Staged Write-Back HITL, Plain-English View & Rule Editing, and Inline Provenance).
- **Architecture Decision Records (`docs/ADR.md`):** See **[`docs/ADR.md`](docs/ADR.md)** for full Context -> Decision -> Trade-off rationale:
  - **ADR-001:** Persona-Aware Dual Surface Architecture (3-Zone Executive Command Shell vs. Zero-Chrome Mobile Shop-Floor Intake)
  - **ADR-002:** Zero-Login QR-Bound Intake over Authenticated Operator Portals
  - **ADR-003:** Deterministic Customer-Configurable Severity Engine over Black-Box ML Classification
  - **ADR-004:** Hybrid Local SQLite + Turso LibSQL Serverless Adapter & Serverless-Safe Photo Upload Fallback

---

## Zero-Config Local Quickstart

### Prerequisites
- **Node.js 20+** (CI runs on Node 22) and **npm**

### 1. Install dependencies
```bash
npm install
```

### 2. Configure environment variables
```bash
cp .env.example .env
```
Out of the box, `.env` uses local SQLite (`file:./dev.db`) and the built-in Twilio SMS Simulator—no external accounts or Docker containers required.

### 3. Initialize database & seed 30 days of Plant 04 telemetry
```bash
npm run db:setup
```
Runs `prisma generate`, `prisma db push`, and `tsx prisma/seed.ts`, populating:
- **Default `PlantConfig`** (`Plant 04 — Precision Manufacturing`, `$1.85M` monthly revenue, `64%` standard COGS, configurable severity rules)
- **6 Work Centers** (`workcenter-1` through `workcenter-6`, including `workcenter-4` — *5-Axis CNC Milling Cell 4*)
- **8 Engineered Parts** across Precision Machining, Stamping, Welding, and Hydraulic Assembly
- **111 deterministic 30-day Defect Logs** with sample inspection graphics, active WC-04 line-stop alert, pending MRB items, immutable `AuditEvent` timelines, simulated Twilio `SmsAlertLog`s, and outbound `WebhookEventLog`s

### 4. Launch the development server
```bash
npm run dev
```
Open **[http://localhost:3000](http://localhost:3000)** (or jump directly to the mobile form at **[http://localhost:3000/inspect/workcenter-4](http://localhost:3000/inspect/workcenter-4)**).

---

## Free Cloud Deployment Guide (Vercel + Turso LibSQL)

The Defect Tracker is pre-wired with `@prisma/adapter-libsql` (`src/lib/prisma.ts`), `vercel.json`, and a serverless-safe base64 upload fallback (`POST /api/uploads`) so you can deploy a live, persistent instance on **Vercel Hobby + Turso Free Tier** in under 5 minutes.

### 1. Create a Turso LibSQL database
```bash
# Install Turso CLI (macOS / Linux)
brew install tursodatabase/tap/turso

# Authenticate and create database
turso auth login
turso db create qa-102-quality
```

### 2. Generate and push the Prisma SQLite schema to Turso
```bash
npx prisma migrate diff \
  --from-empty \
  --to-schema-datamodel prisma/schema.prisma \
  --script > schema.sql

turso db shell qa-102-quality < schema.sql
```

### 3. Retrieve your Turso URL and Auth Token
```bash
turso db show qa-102-quality --url
turso db tokens create qa-102-quality
```

### 4. Seed the remote Turso database
```bash
TURSO_DATABASE_URL="libsql://qa-102-quality-<your-org>.turso.io" \
TURSO_AUTH_TOKEN="<your-turso-token>" \
npm run db:seed
```
*(You can also re-seed at any time from the live UI via the **`Reset 30D Demo`** button in the FDE Demo Bar.)*

### 5. Configure Vercel Environment Variables & Deploy
Import the repository into Vercel (or run `vercel --prod`) and configure these Environment Variables in **Project Settings -> Environment Variables**:

| Variable | Required | Value / Notes |
| :--- | :---: | :--- |
| `TURSO_DATABASE_URL` | Yes | `libsql://qa-102-quality-<your-org>.turso.io` (activates LibSQL adapter) |
| `TURSO_AUTH_TOKEN` | Yes | Token generated via `turso db tokens create` |
| `DATABASE_URL` | Yes | `file:./dev.db` (satisfies build-time Prisma schema validation) |
| `NEXT_PUBLIC_APP_URL` | Recommended | `https://your-app.vercel.app` (used in QR codes and SMS deep links) |
| `TWILIO_ACCOUNT_SID` | Optional | Leave unset to run built-in Twilio Simulator |
| `TWILIO_AUTH_TOKEN` | Optional | Live Twilio auth token |
| `TWILIO_FROM_NUMBER` | Optional | Live Twilio sender number (`+1...`) |

`vercel.json` automatically configures `framework: "nextjs"` and `buildCommand: "prisma generate && next build"`.

---

## Application Routes

| Route | Persona / Surface | Description |
| :--- | :--- | :--- |
| `/` | Executive & Ops (3-Zone White-Label SaaS) | CoQ & P&L Margin Impact Dashboard, Plain-English View Editor, Floor Map & Context Drawer |
| `/inspect/[workCenterSlug]` | Shop-Floor Operator (Zero-Chrome Mobile) | Zero-login QR-bound mobile inspection card (`workcenter-1` .. `workcenter-6`) |
| `/disposition` | Shift Lead / MRB (3-Zone Master-Detail) | MRB queue with Confidence-Flagged Extraction, AI cost callout, Staged Write-Back & Audit Trail |
| `/config` | FDE / QA Engineer (3-Zone Studio) | Plant Ontology & Rules Studio with Plain-English Rule Editing & Live Rule Test Sandbox |
| `/alerts` | QA Lead / Ops (3-Zone Comms Hub) | Native SMS Messaging Thread & Outbound `SAP_ERP_QM` / `SLACK_OPS` Webhook Inspector |
| `/qr` | Plant Setup (Light Cards / Crisp Print) | Printable station QR code directory for shop-floor placards |

---

## REST API Reference

| Method & Endpoint | Purpose |
| :--- | :--- |
| `GET /api/workcenters` | List active work centers (optional `?slug=workcenter-4`) |
| `GET /api/parts` | List engineered part catalog with unit BOM cost, rework standards & CTS flag |
| `GET /api/defects` | Query defect logs (`workCenterId`, `shift`, `severity`, `dispositionStatus`, `days`, `search`) with `auditEvents` & `webhookLogs` |
| `POST /api/defects` | Submit shop-floor defect, score via live `PlantConfig`, record audit events, trigger Twilio SMS & ERP webhooks on Critical |
| `GET /api/defects/[id]` | Retrieve single defect record with severity rationale, SMS alerts, audit trail & webhook logs |
| `PATCH /api/defects/[id]/disposition` | Save MRB disposition (`SCRAP` \| `REWORK` \| `USE_AS_IS`), auto-compute Material + Labor CoQ, log audit event & sync ERP webhook |
| `POST /api/uploads` | Upload shop-floor photo (`multipart/form-data`, JPG/PNG/WebP/GIF); writes locally or falls back to serverless-safe base64 data URI (≤ 1.5 MB) |
| `GET /api/dashboard/coq` | Aggregated CoQ KPIs, P&L margin impact statement, chart series, live `plantConfig`, and `floorCells` telemetry |
| `GET /api/alerts` | List Critical Twilio SMS escalations (`alerts`) and outbound ERP/Slack deliveries (`webhooks`) |
| `PATCH /api/alerts/[id]/acknowledge` | Acknowledge a Critical SMS escalation and append an `SMS_ACKNOWLEDGED` audit event |
| `GET /api/config` | Fetch live `plantConfig`, `workCenters`, and `parts` ontology |
| `PATCH /api/config` | Update plant P&L baselines, severity scoring weights/thresholds, work center labor/contacts, or part BOM costs |
| `POST /api/demo/simulate` | Trigger a live simulated shop-floor defect scenario (`CRITICAL_CNC_ESCAPE` \| `STAMPER_BATCH_DEFECT` \| `MINOR_COSMETIC`) end-to-end |
| `POST /api/demo/reset` | Reset and re-seed the deterministic 30-day Plant 04 dataset (`seedDatabase()`) |
| `GET /api/export` | Download Finance CSV (`?format=csv&days=30`) or SAP QM OData JSON (`?format=sap-json&days=30`) |

---

## Severity Scoring & Cost of Quality Formulas

### Deterministic Severity Engine (`src/lib/severity-engine.ts`)
Every defect is scored on a capped `0–100` scale using live weights from `PlantConfig` (defaults shown below):

| Risk Factor | Default Points | Configurable in `/config` |
| :--- | :--- | :---: |
| **Defect Classification Base** (`STRUCTURAL_CRACK` `42`, `FUNCTIONAL_FAIL` `38`, `DIMENSIONAL` `28`, `CONTAMINATION` `26`, `ASSEMBLY_MISSING` `24`, `SURFACE_FINISH` `14`, `COSMETIC` `8`, `PACKAGING` `6`) | `+6` to `+42` | Yes |
| **Critical-to-Safety (CTS) Part Flag** | `+20` | Yes |
| **Direct Safety / Containment Hazard** | `+25` | Yes |
| **Production Line Stop Required** | `+20` | Yes |
| **Batch Quantity Escalation** (`2–4` → `+3`, `5–9` → `+6`, `10–24` → `+12`, `≥ 25` → `+18`) | `+3` to `+18` | Tiered |
| **Material Dollar Exposure** (`qty × unitMaterialCost`: `≥ $750` → `+6`, `≥ $2,500` → `+12`) | `+6` to `+12` | Dynamic |
| **CTS Safety Override** (`safetyImpact && partCriticalToSafety`) | Floor = `75` (`CRITICAL`) | Enforced |

- **Tier Thresholds (Default):** `MINOR` (`0–39`), `MAJOR` (`40–69`), `CRITICAL` (`≥ 70`, automatically triggers Twilio SMS + `SAP_ERP_QM` & `SLACK_OPS` webhooks).

### Cost of Quality & P&L Margin Impact (`src/lib/cost-engine.ts`)
- **Scrap:** `(Quantity × Unit Material Cost) + ((Triage Minutes / 60) × Work Center Burdened Hourly Rate)`
- **Rework:** `(Rework Minutes / 60) × Work Center Burdened Hourly Rate` *(auto-seeded from `standardReworkMinutes × qty`, editable by MRB)*
- **Use-As-Is:** `$0` direct scrap + optional `((Concession Review Minutes / 60) × Burdened Hourly Rate)`
- **Gross Margin Erosion (bps):** `(Period CoQ / Period Baseline Revenue) × 10,000`

---

## Useful Scripts & Verification

```bash
npm run dev       # Start local Next.js development server
npm run build     # Generate Prisma client & build production bundle
npm run start     # Start production Next.js server
npm test          # Run unit tests (severity engine + custom overrides + cost engine)
npx tsc --noEmit  # Strict TypeScript typecheck
npm run db:setup  # Generate Prisma client, push SQLite schema & seed 30-day dataset
npm run db:reset  # Force-reset SQLite database & re-seed
npm run db:studio # Launch Prisma Studio GUI
```
