---
name: QA-102 FDE Suite UX/UI Design Specification
version: 3.0.0
aesthetic: clean-light-mode-saas
architecture: 3-zone-master-detail
white_label:
  storage_key: qa102-brand-preset
  event_name: qa102:brand-change
  default_preset: current-tools
  presets:
    current-tools:
      name: Current Tools
      initials: CT
      erp: "SAP QM + Epicor"
      brand: "#D97706"
      brand_hover: "#B45309"
      brand_soft: "#FEF3C7"
      brand_border: "#FDE68A"
      brand_text: "#92400E"
    granite-flow:
      name: Granite Flow Controls
      initials: GF
      erp: "Windchill + JobBOSS"
      brand: "#BE123C"
      brand_hover: "#9F1239"
      brand_soft: "#FFE4E6"
      brand_border: "#FECDD3"
      brand_text: "#9F1239"
    apex-precision:
      name: Apex Precision
      initials: AP
      erp: "Acumatica + MaintainX"
      brand: "#1D4ED8"
      brand_hover: "#1E40AF"
      brand_soft: "#DBEAFE"
      brand_border: "#BFDBFE"
      brand_text: "#1E40AF"
tokens:
  surfaces:
    canvas: "#F8F9FB"
    card: "#FFFFFF"
    subtle: "#F9FAFB"
    border_hairline: "#E5E7EB"
    ink_primary: "#111827"
    ink_secondary: "#4B5563"
    ink_muted: "#6B7280"
  semantic_pills:
    nominal_green:
      bg: "#ECFDF5"
      text: "#065F46"
      border: "#A7F3D0"
    caution_amber:
      bg: "#FFFBEB"
      text: "#92400E"
      border: "#FDE68A"
    staged_indigo:
      bg: "#EEF2FF"
      text: "#3730A3"
      border: "#C7D2FE"
    critical_rose:
      bg: "#FFF1F2"
      text: "#9F1239"
      border: "#FECDD3"
  typography:
    display_serif_class: ".font-display-serif"
    display_serif_stack: 'Georgia, "Iowan Old Style", Cambria, "Times New Roman", serif'
    micro_label: "11px uppercase tracking-wider font-semibold"
    tabular_class: ".font-mono-num"
layout:
  zone_a_sidebar_width_px: 240
  zone_c_drawer_width_px: 360
  zone_c_mrb_drawer_width_px: 400
  mobile_max_width: "28rem"
ai_native_patterns:
  - confidence-flagged-extraction
  - staged-write-back-hitl
  - plain-english-view-and-rule-editing
  - inline-provenance
motion_contract:
  runtime_dependencies: 0
  ease_out_expo: "cubic-bezier(0.16, 1, 0.3, 1)"
  ease_spring: "cubic-bezier(0.34, 1.56, 0.64, 1)"
  dur_fast: "140ms"
  dur_base: "220ms"
  primitives:
    - ".t-press"
    - ".t-focus"
    - ".t-panel-swap"
    - ".t-drawer-in"
    - ".t-backdrop-in"
    - ".t-score-pop"
    - ".t-flow-path"
  reduced_motion_guarded: true
  forbid_transition_all: true
charts:
  style: evilcharts-inspired-recharts
  svg_defs:
    - "#coq-prior-hatch"
    - vertical-brand-and-rose-gradients
  grid: "dashed horizontal #E5E7EB (vertical=false)"
  tooltip: "custom tabular-num CoqChartTooltip"
---

# DESIGN.md — QA-102 FDE Suite UX/UI Design Specification

Authoritative visual and interaction specification for **QA-102: Quality Command Center**, defining the **Clean Light-Mode SaaS** aesthetic, **Dynamic Customer White-Label Theming**, **3-Zone Master-Detail Desktop Shell**, **Zero-Login QA-102 Mobile Surface**, **Native SMS Messaging Thread**, and **4 Signature AI-Native Interaction Patterns**.

---

## 1. Aesthetic Foundation: Clean Light-Mode SaaS + Dynamic White-Label Theming

QA-102 is built as a forward-deployed customer operations suite where engineering teams re-skin the workspace to each manufacturing customer's brand identity in seconds without touching component code.

### Neutral Light-Mode Surfaces
| Token | Value | Usage |
| :--- | :--- | :--- |
| **Canvas** | `#F8F9FB` | Off-white application workspace backdrop |
| **Card Surface** | `#FFFFFF` | Crisp primary cards, sidebar, master tables, context drawers |
| **Hairline Border** | `1px solid #E5E7EB` | Clean card outlines, table rows, sidebar divider |
| **Primary Ink** | `#111827` | Editorial serif page headers, KPI figures, table primary cells |
| **Secondary Ink** | `#4B5563` | Supporting descriptions, metadata values |
| **Muted Ink** | `#6B7280` | Micro-labels, provenance tags, timestamps, chart ticks |

### Dynamic Customer White-Label Presets (`src/lib/brand-theme.ts`)
Switching the customer preset in Zone A updates CSS custom properties (`--brand`, `--brand-hover`, `--brand-soft`, `--brand-border`, `--brand-text`) on `document.documentElement`, persists to `localStorage`, and dispatches `qa102:brand-change` so every CTA, active sidebar tab, selected master row, mobile submit button, and outbound SMS bubble re-themes instantaneously:

| Customer Preset | Primary `--brand` | Soft Tint `--brand-soft` | Monogram | Connected System of Record |
| :--- | :--- | :--- | :---: | :--- |
| **Current Tools** *(default)* | Amber `#D97706` | `#FEF3C7` | `CT` | `SAP QM + Epicor` |
| **Granite Flow Controls** | Crimson `#BE123C` | `#FFE4E6` | `GF` | `Windchill + JobBOSS` |
| **Apex Precision** | Cobalt `#1D4ED8` | `#DBEAFE` | `AP` | `Acumatica + MaintainX` |

### Typography & Semantic Status Pills
- **Editorial Serif Display (`.font-display-serif`):** Medium-large page titles (`Cost of Quality & P&L`, `MRB Disposition Queue`, `Escalations & Enterprise Sync`, `Ontology & Scoring Rules`) rendered in Georgia / Iowan Old Style / Cambria serif for executive clarity.
- **Micro-Labels:** `11px` uppercase tracked labels (`text-[11px] font-semibold uppercase tracking-wider text-slate-500`) for KPI headers, drawer sections, and provenance tags.
- **Tabular Numerals (`.font-mono-num`):** Strict `tabular-nums` alignment for currency, basis points, severity scores, ticket numbers, and latency metrics.
- **Semantic Status Pills (`src/components/Badges.tsx`):** Crisp `rounded-full` soft-tinted pills with high-contrast text:
  - **Green** (`bg-emerald-50 text-emerald-800 border-emerald-200`): `Use-As-Is`, `Nominal`, `Acknowledged`, `Synced`
  - **Amber** (`bg-amber-50 text-amber-800 border-amber-200`): `Major`, `Rework`, `Elevated`, `Pending MRB`
  - **Indigo** (`bg-indigo-50 text-indigo-800 border-indigo-200`): `Staged`, `In Review`
  - **Rose** (`bg-rose-50 text-rose-800 border-rose-200`): `Critical`, `Scrap`, `Line Stop`

---

## 2. Desktop Architecture: 3-Zone Master-Detail Shell

All desktop routes (`/`, `/disposition`, `/alerts`, `/config`, `/qr`) operate inside a consistent three-zone layout (`src/components/AppShell.tsx` + page workspaces):

### Zone A — Fixed Left Sidebar (`w-[240px]`, `#FFFFFF`, `border-r border-slate-200`)
- **Customer Brand Header:** Brand monogram square (`var(--brand)`), customer wordmark, `QA-102 · Quality Ops` subtitle, and live **Customer White-Label Switcher** `<select>`.
- **Primary Navigation:** Vertical icon + label items (`CoQ Dashboard`, `Disposition Queue`, `Floor & QR`, `SMS & ERP`, `Ontology & Rules`, `Shop Floor Form` -> `/inspect/workcenter-4`). Active route uses `bg-[var(--brand-soft)] text-[var(--brand-text)]` and `var(--brand)` icon highlight.
- **System of Record Card (bottom):** Bordered slate-50 card with uppercase `SYSTEM OF RECORD` label, active ERP integration (`SAP QM + Epicor` / `Windchill + JobBOSS` / `Acumatica + MaintainX`), live green indicator (`Two-way sync · live`), and scope summary (`6 work centers · 8 parts`).
- **User Profile Chip (bottom):** Circular monogram avatar (`MV`), `Marcus Vance`, `Quality Ops Lead`.
- Collapses cleanly into a slide-over drawer below the `lg` breakpoint.

### Zone B — Center Workspace (`flex-1 min-w-0 bg-[#F8F9FB]`)
- **Compact FDE Demo Strip (`FdeDemoBar.tsx`):** Slim white utility strip at top of canvas (`FDE SANDBOX`, `4-Step Tour`, `Reset Demo`, subtle `Simulate WC-04 Escape`) so sandbox actions never compete with primary page CTAs.
- **Page Header Bar:** Editorial serif title + single-line live operational status subtitle on the left; **`Edit this view in plain English`** (or `Edit rules in plain English`) trigger, secondary utility action, and primary solid `var(--brand)` CTA on the right.
- **4-Card KPI Strip:** 4 equal-height crisp white cards (`rounded-xl border border-slate-200 bg-white p-4`) with uppercase micro-label -> bold tabular metric -> muted context note.
- **Mid-Band Visualizations & Master Table:** Clean white chart cards (with the latest bar in Daily CoQ Trend highlighted in `var(--brand)`), light-mode **Plant 04 Spatial Floor Map** (`PlantFloorMap.tsx`), and selectable master tables with right-aligned workflow hints (`SELECT ROW FOR CONTEXT · PROVENANCE VERIFIED`) and `border-l-[3px] border-l-[var(--brand)] bg-[var(--brand-soft)]/40` selected-row states.

### Zone C — Right-Hand Context & Action Drawer (`w-full xl:w-[360px]` / `xl:w-[400px]`)
Stacked modular white cards tailored to each workflow:
- **Dashboard (`/`):** P&L Gross Margin Impact card (`FROM ERP COST LEDGER · 30D`), dynamic soft-green AI ROI Containment Recommendation + soft-amber Pending MRB Exposure callouts, and live Critical SMS preview with quick actions (`Export SAP JSON` / `Open MRB Queue`).
- **Disposition (`/disposition`):** Evidence & Provenance card (`FROM SHOP FLOOR QR · WC-04`) with uncropped `object-contain` CMM photo, 3 mini metric cards (`SEVERITY`, `EXPOSURE`, `STATION RATE`), Confidence-Flagged Extraction review pill, AI Scrap-vs-Rework / CTS safety callout, Staged Write-Back disposition controls, and Immutable Audit Trail timeline.
- **Alerts (`/alerts`):** **Native SMS Messaging Thread** (for Twilio escalations) or `FROM SAP QM ODATA` payload inspector (for webhooks).
- **Config (`/config`):** Live Rule Test Sandbox (`TEST A DEFECT`), live score threshold meter, configuration drift warning callout, and `Run` / `Reset defaults` controls.

---

## 3. Zero-Login Shop-Floor Mobile Surface (`/inspect/[workCenterSlug]`)

Purpose-built for factory line operators scanning a station QR placard on a phone or tablet (`AppShell` renders zero sidebar and zero demo bar on `/inspect/*`):
- **Minimal Top Bar:** Form title (`WC-04 inspection` + work center subtitle) on the left and editable submitter chip (`R. Okafor`) on the right — zero navigation menus or stacked badge clutter.
- **Single-Column Card (`max-w-md mx-auto rounded-2xl border border-slate-200 bg-white p-5`):**
  - Large touch-friendly `Part number` selector (with CTS badge indicator when applicable)
  - `Serial / Lot` input
  - 2-column row: overflow-safe `Work center` switcher + `Qty inspected` input
  - **4-Button Segmented Defect Selector (`0 | 1 | 2 | 3+`)** with active segment highlighted in `var(--brand)` (`0` logs a clean pass check; `1`/`2`/`3+` captures defect volume)
  - Defect mode selector, optional tolerance reading, Safety / Line Stop toggles, and notes
  - Dashed-border **`+ Add photo`** upload box (`border-2 border-dashed border-slate-300 rounded-xl`) with preview
  - Full-width **`Submit inspection`** primary button in `var(--brand)`

---

## 4. Native SMS Messaging Thread (`/alerts`)

Critical escalations in Zone C render as a realistic mobile messaging thread rather than raw database tables:
- **Header:** Circular customer monogram avatar (`CT` / `GF` / `AP`), assistant name (`Quality Ops Alerting`), and Shift Lead phone (`+15550104104`).
- **Outbound Escalation Bubble:** Right-aligned customer-accent bubble (`bg-[var(--brand)] text-white rounded-2xl rounded-br-sm`) carrying the formatted Critical NCR alert payload.
- **Inbound Acknowledgment / Delivery Bubble:** Left-aligned neutral bubble (`bg-slate-100 text-slate-900 rounded-2xl rounded-bl-sm`) with delivery telemetry (`Delivered · 28 sec · TWILIO_SIMULATED` or Shift Lead acknowledgment confirmation).
- **Paired Footer Actions:** `Acknowledge` + `Open in MRB`.

---

## 5. Four Signature AI-Native Interaction Patterns

1. **Confidence-Flagged Extraction (`/disposition`):** Inspection tolerance readings extracted from operator input/gauges display an inline confidence pill (e.g., `88% confidence · review`) with one-click **`Accept`** and **`Edit`** actions so MRB engineers validate anomalous readings before financial posting.
2. **Staged Write-Back — Human-in-the-Loop (`/disposition`, `/config`):** ERP-impacting actions (MRB Scrap/Rework write-offs and Ontology/Rule mutations) explicitly stage changes (`STAGED FOR SAP QM WRITE-BACK`) with live cost/score previews and paired footer buttons (`Reset` outline + solid `var(--brand)` **`Approve disposition`** / **`Confirm updates`**).
3. **Plain-English View & Rule Editing (`/`, `/config`):** Natural-language prompt bars (`Edit this view in plain English` on `/` and `Edit rules in plain English` on `/config`) parse operational phrases such as *"Show Critical defects on Shift 2"*, *"Filter WC-04 last 7 days"*, *"Lower critical threshold to 65"*, or *"Set WC-04 rate to $105"* directly into active filter chips or staged rule updates.
4. **Inline Provenance (All Zones):** Every metric group, floor cell, evidence card, and webhook view carries an explicit uppercase provenance tag (`FROM ERP COST LEDGER · 30D`, `FROM PLC / QR TELEMETRY`, `FROM SHOP FLOOR QR · WC-04`, `FROM SAP QM ODATA`, `TWILIO SMS`) linking UI state transparently back to its underlying system of record.

---

## 6. Motion Contract & EvilCharts-Style Recharts Conventions

- **Zero-Dependency CSS Motion (`src/app/globals.css`):** Physics tokens (`--ease-out-expo`, `--ease-spring`, `--dur-fast: 140ms`, `--dur-base: 220ms`) power `.t-press`, `.t-focus`, `.t-panel-swap`, `.t-drawer-in`, `.t-backdrop-in`, `.t-score-pop`, and `.t-flow-path` (inline SVG `BAY 01 → BAY 02 → BAY 03` draw-in), all guarded by `@media (prefers-reduced-motion: reduce)` with zero `transition-all`.
- **Recharts Visual Polish (`CoqDashboardClient.tsx`):** Diagonal SVG hatch pattern (`#coq-prior-hatch`) on prior-day bars, vertical brand/rose gradients on `Today` and Critical/Scrap series, dashed horizontal `#E5E7EB` gridlines, `activeBar` hover highlights, and a custom `.font-mono-num` `<CoqChartTooltip />`. See [`ANTIGRAVITY_DESIGN.md`](./ANTIGRAVITY_DESIGN.md) for copy-paste recipes.
