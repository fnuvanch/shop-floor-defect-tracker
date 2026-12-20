# QA-102: Quality Command Center

Full-stack manufacturing quality operations and **Cost of Quality (CoQ)** platform built with **Next.js (App Router)**, **Tailwind CSS**, and **SQLite / Prisma**.

Designed for modern discrete manufacturing plants, QA-102 bridges the gap between the shop floor and the executive P&L—from **zero-login QR-code defect intake** and **automated Twilio SMS escalations** to **MRB disposition costing** and **executive margin impact analytics**.

---

## Core Capabilities

### 1. Login-Free Mobile-First Shop Floor Inspection Form (`/inspect/[workCenterSlug]`)
- Accessible directly by scanning a station QR code (e.g., [`/inspect/workcenter-4`](http://localhost:3000/inspect/workcenter-4))—zero logins, passwords, or friction for line operators.
- Pre-bound to the scanned Work Center with quick station switching and a printable QR Station Directory at `/qr`.
- Searchable part selector with **Critical-to-Safety (CTS)** badges, shift auto-detection, defect mode tap-grid, quantity stepper, tolerance reading input, safety/line-stop toggles, and native mobile photo capture/upload (`POST /api/uploads`).

### 2. Backend Severity-Scoring Engine & Twilio SMS Escalations (`/alerts`)
- Every submitted defect is deterministically scored (`0–100`) on the backend (`src/lib/severity-engine.ts`) across six weighted risk factors:
  - **Defect Classification Base Risk** (`+6` to `+42` pts)
  - **Critical-to-Safety (CTS) Part Flag** (`+20` pts)
  - **Safety / Containment Hazard Flag** (`+25` pts)
  - **Production Line Stop Required** (`+20` pts)
  - **Batch Quantity Escalation** (`+3` to `+18` pts)
  - **Material Dollar Exposure** (`+6` to `+12` pts)
- Categorizes every log into **Minor** (`0–39`), **Major** (`40–69`), or **Critical** (`70–100`, plus automatic Critical floor for safety hazards on CTS parts).
- **Critical** defects automatically trigger `src/lib/twilio-alert.ts`, dispatching an SMS escalation to the work center's Shift Lead. Runs in **built-in Twilio Simulator mode** by default (persisting realistic `SM...` Message SIDs and full SMS payloads to SQLite and logging to stdout), or sends live SMS when Twilio environment variables are provided.

### 3. Shift Lead Disposition Workbench (`/disposition`)
- Material Review Board (MRB) queue for Shift Leads and Quality Engineers to review inspection photos, severity breakdowns, and operator notes.
- Assign items as **Scrap**, **Rework**, or **Use-As-Is** with real-time **Material + Labor Cost Impact** calculation (`src/lib/cost-engine.ts`):
  - **Scrap:** `(Quantity × Unit Material Cost) + (Triage Minutes / 60 × Work Center Burdened Hourly Rate)`
  - **Rework:** `(Rework Minutes / 60 × Work Center Burdened Hourly Rate)` (auto-seeded from `part.standardReworkMinutes × qty`, editable)
  - **Use-As-Is:** `$0` direct scrap (`+ optional MRB concession review labor`)

### 4. Executive Cost of Quality (CoQ) Dashboard (`/`)
- Rolls up realized scrap material write-offs and rework labor variances into a **Plant P&L Gross Margin Impact statement** (revenue, standard COGS, CoQ % of revenue, and basis-point margin erosion).
- Interactive Recharts visualizations filterable by **7D / 14D / 30D**, **Work Center**, **Shift**, and **Severity**:
  - 30-Day Daily CoQ Trend (Scrap vs. Rework stacked area)
  - CoQ Pareto by Defect Type
  - CoQ by Work Center (`WC-01` through `WC-06`)
  - CoQ by Operating Shift (Shift 1 Day / Shift 2 Swing / Shift 3 Night)
- Top costly part numbers table and live **Twilio SMS Escalation Feed** with one-click alert acknowledgment.

---

## Tech Stack

- **Framework:** Next.js 15 (App Router, React 19, TypeScript)
- **Styling:** Tailwind CSS v4 + Lucide Icons
- **Database & ORM:** SQLite + Prisma 6
- **Charts & QR:** Recharts + `qrcode.react`
- **Validation:** Zod

---

## Quick Start

### Prerequisites
- Node.js 20+ and npm

### 1. Install dependencies
```bash
npm install
```

### 2. Configure environment variables
```bash
cp .env.example .env
```
By default, `.env` uses a local SQLite database (`file:./dev.db`) and the built-in Twilio SMS Simulator.

### 3. Initialize SQLite & seed 30 days of manufacturing data
```bash
npm run db:setup
```
This runs `prisma generate`, `prisma db push`, and `tsx prisma/seed.ts`, populating:
- **6 Work Centers** (`workcenter-1` through `workcenter-6`, including `workcenter-4` — *5-Axis CNC Milling Cell 4*)
- **8 Engineered Parts** across Precision Machining, Stamping, Welding, and Hydraulic Assembly
- **30 days of realistic manufacturing defect logs** (~120+ records with sample inspection graphics, pending MRB items, and dispositioned Scrap/Rework/Use-As-Is history)
- **Simulated Twilio SMS alerts** for all Critical defects

### 4. Start the development server
```bash
npm run dev
```
Open [http://localhost:3000](http://localhost:3000).

---

## Key Application Routes

| Route | Description |
| :--- | :--- |
| `/` | Executive Cost of Quality (CoQ) & P&L Impact Dashboard |
| `/inspect/workcenter-4` | Login-free mobile Shop Floor Inspection Form for CNC Milling Cell 4 (`workcenter-1` .. `workcenter-6` supported) |
| `/disposition` | Shift Lead MRB Disposition Workbench (Scrap / Rework / Use-As-Is costing) |
| `/qr` | Printable Shop Floor QR Code Station Directory |
| `/alerts` | Critical Twilio SMS Escalation Audit Log & Acknowledgment Feed |

---

## REST API Reference

| Method & Path | Purpose |
| :--- | :--- |
| `GET /api/workcenters` | List active work centers (optional `?slug=workcenter-4`) |
| `GET /api/parts` | List engineered part catalog with unit material cost & CTS flag |
| `GET /api/defects` | Query defect logs (`workCenterId`, `shift`, `severity`, `dispositionStatus`, `days`, `search`) |
| `POST /api/defects` | Submit shop floor defect, run severity engine, and trigger Twilio SMS on Critical |
| `GET /api/defects/[id]` | Retrieve single defect record with severity rationale and SMS alerts |
| `PATCH /api/defects/[id]/disposition` | Save MRB disposition (`SCRAP` \| `REWORK` \| `USE_AS_IS`) and auto-calculate Material + Labor CoQ |
| `POST /api/uploads` | Upload shop-floor inspection photo (`multipart/form-data`, JPG/PNG/WebP/GIF ≤ 5 MB) |
| `GET /api/dashboard/coq` | Aggregated CoQ KPIs, P&L margin impact statement, and chart series |
| `GET /api/alerts` | List Critical SMS escalation records |
| `PATCH /api/alerts/[id]/acknowledge` | Mark a Critical SMS alert as acknowledged by the shift lead |

---

## Optional: Enable Live Twilio SMS

To dispatch real SMS messages instead of using the built-in simulator, uncomment and set these values in `.env`:

```env
TWILIO_ACCOUNT_SID="ACxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxx"
TWILIO_AUTH_TOKEN="your_auth_token"
TWILIO_FROM_NUMBER="+15551234567"
```

---

## Useful Scripts

```bash
npm run dev       # Start local Next.js dev server
npm run build     # Generate Prisma client & build production bundle
npm run start     # Start production server
npm test          # Run unit tests for severity-scoring and cost-impact engines
npm run db:setup  # Generate client, push schema, and seed 30-day dataset
npm run db:reset  # Reset SQLite database and re-run 30-day seed script
npm run db:studio # Open Prisma Studio GUI
```
