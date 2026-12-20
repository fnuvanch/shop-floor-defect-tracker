---
name: QA-102 Quality Command Center Design System
version: 2.0.0
standards:
  - pbakaus/impeccable
  - heydamir/unslop
character:
  - metrological
  - austere
  - quiet-authority
references:
  - Dieter Rams / Braun Precision Instrumentation
  - Bloomberg Terminal
  - Linear Architectural Grids
personas:
  command_center:
    routes:
      - "/"
      - "/disposition"
      - "/config"
      - "/alerts"
      - "/qr"
    default_surface: dark
    optional_toggle: light
  shop_floor:
    routes:
      - "/inspect/[workCenterSlug]"
    default_surface: daylight
    locked: true
    print_qr_mode: high-contrast-monochrome
tokens:
  dark:
    canvas: "#0B0D11"
    recessed: "#0E1117"
    surface: "#11141B"
    border_hairline: "#1F2430"
    border_strong: "#2A3140"
    ink_primary: "#F3F4F6"
    ink_secondary: "#9CA3AF"
    ink_muted: "#6B7280"
  daylight:
    canvas: "#F7F7F5"
    surface: "#FFFFFF"
    border_hairline: "#D8DCE3"
    ink_primary: "#111318"
    ink_secondary: "#4B5563"
    ink_muted: "#6B7280"
  semantic:
    primary_accent: "#E5A00D"
    primary_accent_name: Signal Ochre
    fault_signal: "#E5484D"
    fault_signal_name: Fault Vermilion
    nominal_confirmation: "#30A46C"
    nominal_confirmation_name: Muted Sage
    forbidden_accents:
      - cyan
      - electric-blue
      - purple
      - neon-green
      - rainbow-gradients
  geometry:
    grid_base_px: 4
    rhythm_step_px: 8
    radius_panel: "4px"
    radius_control: "4px"
    radius_micro_tag: "3px"
    radius_mobile_sheet: "6px"
    border_width: "1px"
    accent_rail_width: "2px"
    gloved_touch_target_min_px: 48
  typography:
    body_weight: 400
    label_weight: 500
    heading_weight: 600
    tabular_class: ".font-mono-num"
    tabular_features: "tnum, lnum"
  motion:
    hover_transition_ms: 150
    easing: "cubic-bezier(0.2, 0, 0, 1)"
    continuous_animations:
      allowed:
        - active-line-stop-dot
      forbidden:
        - card-glow-pulse
        - gradient-shimmer
        - bounce-badges
---

# DESIGN.md — QA-102 Quality Command Center

Design specification governing all desktop Command Center routes (`/`, `/disposition`, `/config`, `/alerts`, `/qr`) and the mobile Shop Floor Inspection Terminal (`/inspect/[workCenterSlug]`), adhering to the [`pbakaus/impeccable`](https://github.com/pbakaus/impeccable) machine-readable design-doc standard and the [`heydamir/unslop`](https://github.com/heydamir/unslop) 5-Line Creative Direction & 9 Ordered Passes.

---

## 5-Line Creative Direction

1. **Product:** Manufacturing non-conformance telemetry, MRB disposition costing, and Plant P&L Cost-of-Quality ledger for Plant 04 quality engineers and executives.
2. **Character:** Metrological, austere, quiet-authority (Dieter Rams / Braun instrumentation meets Bloomberg Terminal / Linear precision).
3. **World:** Anodized charcoal aluminum & etched 1px Vernier hairlines on desktop (`#0B0D11` obsidian matte, `#11141B` panels, `#1F2430` 1px structural rules — zero neon gradients, zero cards-in-cards); machined-paper high-contrast daylight clipboard (`#F7F7F5` canvas, `#FFFFFF` hairline sheets, `#D8DCE3` borders, `#111318` ink) on mobile `/inspect/*`.
4. **Color:** Quiet monochrome graphite chrome (`#F3F4F6`, `#9CA3AF`, `#6B7280`) across >90% of screen; **ONE** primary action accent (`#E5A00D` Signal Ochre) and **ONE** strict fault-only signal (`#E5484D` Fault Vermilion exclusively for `CRITICAL` / `LINE STOP` / Scrap write-offs); muted sage (`#30A46C`) only for nominal confirmation. Zero cyan/purple/blue rainbow accents.
5. **Signature Detail:** Unified 1px architectural ledger grids (`divide-x` / `divide-y` inside a single outer frame instead of floating nested cards), tight `4px` (`rounded`) industrial chamfers, and tabular monospace metrology readouts.

---

## Surface & Semantic Token Specification

### Persona-Aware Dual Surfaces

| Token | Command Center Dark (Default) | Daylight Shop Floor (`/inspect/*`) & Light Toggle | Usage |
| :--- | :--- | :--- | :--- |
| **Canvas** | `#0B0D11` | `#F7F7F5` | Root page background |
| **Recessed / Utility** | `#0E1117` | `#EFEFE9` | Utility strips (`FdeDemoBar`), inputs, CMM image wells |
| **Panel Surface** | `#11141B` | `#FFFFFF` | Primary architectural ledger frames and sheets |
| **Hairline Rule** | `#1F2430` | `#D8DCE3` | 1px outer borders and internal `divide-x`/`divide-y` grid rules |
| **Primary Ink** | `#F3F4F6` | `#111318` | Titles, primary figures, selected states |
| **Secondary Ink** | `#9CA3AF` | `#4B5563` | Supporting labels, metadata values |
| **Muted Ink** | `#6B7280` | `#6B7280` | Axis ticks, units, timestamps, inactive controls |

### Disciplined Signal Palette (>90% Monochrome Rule)

| Signal | Hex | Strictly Permitted Usage | Strictly Forbidden Usage |
| :--- | :--- | :--- | :--- |
| **Signal Ochre** | `#E5A00D` | Primary CTA (`Log Defect`, `Simulate WC-04 Escape`, `Confirm Disposition`), active nav/tab underline, `MAJOR` / `REWORK` tags, `ELEVATED` 2px cell rail, range slider thumb/accent | Multi-card borders, full-width promotional banners, decorative backgrounds |
| **Fault Vermilion** | `#E5484D` | `CRITICAL` severity, active `LINE STOP` 2px rail & status dot, `SCRAP` cost write-offs, `CTS` / `Safety Hazard` alerts, unacknowledged alert count (> 0) | General buttons, decorative icons, non-fault KPI metrics |
| **Muted Sage** | `#30A46C` | Nominal 6px cell status dot, `USE-AS-IS` / acknowledged confirmation ticks | Large solid fills, bright green export buttons, glowing pills |

---

## The 9 Ordered Unslop Passes

Every screen and component is audited in strict sequence:

### 1. Spacing (Strict 4px / 8px Grid)
- Align all padding, gaps, and bar heights to `4px` / `8px` multiples (`p-3`, `p-4`, `gap-4`, `h-10`, `h-12`).
- Maintain compact industrial density on desktop command views and generous `min-h-[48px]` touch targets on `/inspect/[workCenterSlug]` for gloved hands.
- Eliminate arbitrary spacing mismatches or cramped multi-row toolbars.

### 2. Color (Eliminate the Neon Rainbow)
- Enforce the >90% monochrome graphite surface budget (`#0B0D11` / `#11141B` / `#1F2430`).
- Strip all cyan, electric-blue, purple, and emerald glowing borders, top gradient stripes, colored `box-shadow` glows, and rainbow multi-colored KPI metrics.
- Limit every viewport to **one** Signal Ochre focal action and reserve Fault Vermilion exclusively for real quality faults.

### 3. Icons (Utility Only)
- Remove decorative boxed/tinted icon containers from KPI strips, section headers, and status cards.
- Render small (`14px`–`16px`) muted monochrome Lucide icons only where they accelerate scanning (e.g., navigation, download, print, acknowledgment check).

### 4. Copy (Terse Engineering Register)
- Strip shouty colored uppercase eyebrow labels (e.g., `EXECUTIVE QUALITY FINANCE • PLANT 04`, `FDE LIVE SIMULATOR`, `ZERO-CODE CUSTOMER DEPLOYMENT STUDIO`, `HIGH-VISIBILITY DAYLIGHT MODE`) and redundant marketing subtitles.
- Use crisp, factual nomenclature (`Plant 04 / Cost of Quality`, `Shop Floor • No Login`, `WC-04`, `Scrap`, `Rework`, `Use-As-Is`). Zero exclamation marks in operational UI chrome.

### 5. Typography (Calm Hierarchy & Tabular Metrology)
- Use `400` regular weight for body text and descriptions; reserve `500`–`600` for concise labels and section titles rather than bolding every element.
- Apply `.font-mono-num` (`tabular-nums lining-nums`) strictly to currency figures, basis points, severity scores, ticket numbers (`NCR-2026-...`), tolerances (`+0.18mm OOT`), latency (`ms`), and timestamps so ledger columns align vertically to the pixel.

### 6. Layout (Zero Cards-in-Cards)
- Replace floating grids of separate rounded cards and nested boxes with **unified 1px architectural ledger frames** (`rounded border border-[#1F2430] bg-[#11141B] divide-x divide-y divide-[#1F2430]`):
  - **CoQ KPI Strip (`CoqDashboardClient.tsx`)**: Single 5-column divided ledger (`grid-cols-2 lg:grid-cols-5`).
  - **Plant 04 Floor Map (`PlantFloorMap.tsx`)**: Single outer frame split into 3 bay columns (`divide-x`), each containing 2 flat divided cell rows (`divide-y`) with inline monospace telemetry columns and a `2px` left status rail (`Vermilion` for `LINE_STOP`, `Ochre` for `ELEVATED`).
  - **Disposition Workbench (`DispositionWorkbench.tsx`)**: Single 4-column summary strip + flat hairline-divided detail pane (`Header -> Notes & CMM Photo -> Inline Severity Trace -> Segmented Disposition Bar & Cost Strip -> Audit Timeline`).
  - **Ontology & Rules Studio (`ConfigStudioClient.tsx`)**: Single hairline rules table paired with a precision sandbox meter and flat ledger tables for P&L Baselines, Work Centers, and Parts.
  - **Alerts & ERP Hub (`AlertsClient.tsx`)**: Single 4-column monochrome telemetry strip + underline tab bar (`border-b-2 border-[#E5A00D]`).
  - **Header & Demo Bar (`AppShell.tsx`, `FdeDemoBar.tsx`)**: Bottom-border active nav tabs; calm `h-10` `#0E1117` hairline simulator strip.
  - **Mobile Shop Floor (`ShopFloorInspectionForm.tsx`)**: Crisp flat `#FFFFFF` machined-paper sheets (`rounded-[6px] border border-[#D8DCE3]`), zero duplicate header pills.

### 7. Details (Precision Chamfers & Micro-Tags)
- Standardize geometry to `4px` (`rounded`) across panels, inputs, and buttons (`6px` on daylight mobile sheets). Eliminate bloated `rounded-2xl` bubbles.
- Replace puffy `rounded-full` pill clouds (`Badges.tsx`) with razor-sharp `3px` (`rounded-[3px]`) hairline micro-tags (`px-1.5 py-0.5 text-[10px] font-mono-num uppercase tracking-wider border`).
- Render CMM/inspection SVG graphics with `object-contain` inside a recessed `#0B0D11` well so dimensional callouts are never cropped.

### 8. Visuals (Bloomberg-Grade Charts)
- Calibrate Recharts (`AreaChart`, `BarChart`) with restrained `#1F2430` horizontal rules, `#6B7280` monospace axis labels, flat `#E5484D` (Scrap) and `#E5A00D` (Rework) series (`12%` subtle fill on stacked area, zero neon gradients), and crisp `#11141B` tooltips with `#2A3140` 1px borders.
- Style export controls (`Export CSV`, `SAP JSON`) as quiet monochrome hairline ghost buttons rather than competing bright colored blocks.

### 9. Motion (Restrained Instrument Feedback)
- Restrict transitions to crisp `150ms` hover/focus states (`cubic-bezier(0.2, 0, 0, 1)`).
- Remove continuous glow/shimmer/pulse animations everywhere except a single restrained 6px indicator dot on an active `LINE STOP` cell.

---

## The "Template Check" (Unslop Audit Gate)

Before any UI change ships, inspect desktop (`1440×900`) and mobile (`390×844`) captures against five binary checks:

1. **Instrument vs. AI Template:** If you blur the text, does the page look like a calibrated physical instrument / financial ledger rather than a generic dark-mode SaaS template with glowing bento cards?
2. **Zero Rainbow Leakage:** Are cyan, purple, electric blue, and neon green completely absent from borders, icons, pills, tabs, and charts?
3. **Zero Cards-in-Cards:** Are KPIs, floor bays, rules, and detail sections divided by 1px architectural hairlines inside a single outer frame rather than nested rounded boxes?
4. **Focal Discipline:** Does each screen have at most **one** Signal Ochre focal button, with Fault Vermilion drawing the eye immediately to active `LINE STOP` / `CRITICAL` / `SCRAP` events?
5. **Shop-Floor Legibility:** On `/inspect/workcenter-4`, is the form crisp black-on-paper daylight contrast with zero horizontal overflow, zero redundant status pills, and `≥ 48px` touch targets?
