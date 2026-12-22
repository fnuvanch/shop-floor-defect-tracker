# ANTIGRAVITY_DESIGN.md — QA-102 UI/UX Design Contract & Component Playbook

> **Agent Instructions:** Load this file before building or modifying any page, drawer, modal, table, form, or chart in `qa-102-quality-command-center` so every future feature matches the existing **FDE Suite 3-Zone Light-Mode SaaS** UI seamlessly. Keep visual tokens synchronized with [`DESIGN.md`](./DESIGN.md), [`src/app/globals.css`](src/app/globals.css), and [`src/lib/brand-theme.ts`](src/lib/brand-theme.ts).

---

## 1. Visual Tokens & Dynamic White-Label Theming

### Base Light-Mode SaaS Tokens (`src/app/globals.css`)

| Role | CSS Variable | Hex Value | Tailwind Equivalent |
| :--- | :--- | :--- | :--- |
| App Canvas | `--bg-canvas` | `#F8F9FB` | `bg-[#F8F9FB]` |
| Card / Sidebar / Header | `--bg-surface` | `#FFFFFF` | `bg-white` |
| Subtle / Hover Surface | `--bg-surface-elevated` | `#F3F4F6` | `bg-slate-50` / `bg-slate-100` |
| Hairline Border | `--border-subtle` | `#E5E7EB` | `border-slate-200` (`1px solid`) |
| Strong Input Border | `--border-strong` | `#D1D5DB` | `border-slate-300` |
| Primary Ink | `--text-primary` | `#111827` | `text-slate-900` |
| Secondary Ink | `--text-secondary` | `#4B5563` | `text-slate-600` |
| Muted / Micro Ink | `--text-muted` | `#6B7280` | `text-slate-500` |

### Dynamic Customer Brand Variables (`src/lib/brand-theme.ts`)
Never hardcode customer brand colors (`amber-600`, `blue-700`, etc.) on primary CTAs, active nav highlights, selected table rows, mobile segmented pills, or outbound SMS bubbles. Always bind to the CSS custom properties managed by `useBrandTheme()` (persisted in `localStorage` under `qa102:brand-preset`, synchronized across tabs/components via `qa102:brand-change`):

| Preset ID | Customer | Initials | Plant / Connected ERP | `--brand` | `--brand-hover` | `--brand-soft` | `--brand-border` | `--brand-text` |
| :--- | :--- | :---: | :--- | :--- | :--- | :--- | :--- | :--- |
| `current-tools` *(default)* | **Current Tools** | `CT` | Plant 04 · `SAP QM + Epicor` | `#D97706` | `#B45309` | `#FEF3C7` | `#FDE68A` | `#92400E` |
| `granite-flow` | **Granite Flow Controls** | `GF` | Plant 02 · `Windchill + JobBOSS` | `#BE123C` | `#9F1239` | `#FFE4E6` | `#FECDD3` | `#9F1239` |
| `apex-precision` | **Apex Precision** | `AP` | Plant 07 · `Acumatica + MaintainX` | `#1D4ED8` | `#1E40AF` | `#DBEAFE` | `#BFDBFE` | `#1E40AF` |

```tsx
// Standard hook usage in any client component
import { useBrandTheme } from "@/lib/brand-theme";
const { preset, presetId, setBrandPreset, presets } = useBrandTheme();

// Safe CSS fallback for Tailwind arbitrary values
className="bg-[var(--brand,#D97706)] hover:bg-[var(--brand-hover,#B45309)] text-white"
```

### Typography Classes (`src/app/globals.css`)
- **`.font-display-serif`**: `Georgia, "Iowan Old Style", Cambria, "Times New Roman", serif` — standardized on every desktop `<h1>` header (`text-2xl sm:text-[28px] font-normal tracking-tight text-slate-900 font-display-serif`).
- **`.micro-label`**: `11px`, `font-weight: 600`, `uppercase`, `letter-spacing: 0.06em`, `#6B7280` — use for KPI labels, drawer section titles, and inline provenance tags.
- **`.font-mono-num`**: Monospace + `font-variant-numeric: tabular-nums` — mandatory on all currency amounts, bps deltas, severity scores, NCR ticket IDs, measurement deviations, timestamps, and ms latencies.
- **`.pulse-dot-stop`**: Subtle rose pulse animation reserved **strictly** for active `LINE STOP` indicators (automatically disabled under `prefers-reduced-motion: reduce`).

### Zero-Dependency CSS Motion Contract (`src/app/globals.css`)
Inspired by `transitions.dev`, `beUI`, `BoardUI`, and `anime` SVG path-drawing — **0 runtime animation dependencies**. Never use sloppy `transition-all`; always use targeted property transitions or the shared `.t-*` primitives:

- **Physics Tokens on `:root`**:
  - `--ease-out-expo: cubic-bezier(0.16, 1, 0.3, 1)`
  - `--ease-spring: cubic-bezier(0.34, 1.56, 0.64, 1)`
  - `--dur-fast: 140ms` | `--dur-base: 220ms`

| Utility Class | Behavior | Where to Apply |
| :--- | :--- | :--- |
| `.t-press` | Targeted `140ms` transform/color transition + `scale(0.98)` active press | All interactive buttons, segmented pills, filter chips, selectable cards/rows |
| `.t-focus` | `:focus-visible` `2px solid var(--brand, #d97706)` ring (`outline-offset: 2px`) | All buttons, links, tabs, selectable master rows, and floor-map cells |
| `.t-panel-swap` | `200ms` fade + `4px` rise (`key={selectedId}`) | Zone C detail drawers when switching selected part, NCR, SMS alert, or webhook |
| `.t-drawer-in` | `220ms` fade + `-4px` slide-in | Plain-English filter/rule bars, toasts, error banners, expanded mobile fields, ACK bubbles |
| `.t-backdrop-in` | `180ms` opacity fade | Mobile sidebar slide-over scrim (`AppShell.tsx`) |
| `.t-score-pop` | `240ms` spring micro-scale (`1 → 1.06 → 1`) | Keyed severity scores, live MRB cost totals, `<SeverityBadge animatePop />` |
| `.t-flow-path` | `900ms` SVG `stroke-dashoffset` draw-in (`dasharray: 120`) | Inline SVG bay material-flow connectors (`BAY 01 → BAY 02 → BAY 03` in `PlantFloorMap.tsx`) |

- **Mandatory Accessibility Guard:** `@media (prefers-reduced-motion: reduce)` in `globals.css` disables animations on `.pulse-dot-stop` and all `.t-*` classes and removes `.t-press` scale transforms. Any new keyframe animation MUST be added to that media query.

---

## 2. Layout Blueprints & Tailwind Class Recipes

### A. 3-Zone Master-Detail Desktop Shell (`AppShell.tsx` + Page Workspaces)
All desktop pages (`/`, `/disposition`, `/alerts`, `/config`, `/qr`) inherit **Zone A** from `AppShell.tsx` and compose **Zone B + Zone C** inside the main canvas:

```tsx
{/* Zone A (owned by AppShell.tsx): Fixed 240px left sidebar on lg+ */}
<aside className="hidden lg:flex w-[240px] shrink-0 flex-col justify-between border-r border-slate-200 bg-white">
  {/* Top: Brand monogram (var(--brand)) + wordmark + White-Label Tenant <select> + vertical nav */}
  {/* Bottom: SYSTEM OF RECORD card (rounded-lg border border-slate-200 bg-slate-50/80 p-3) + MV User Chip */}
</aside>

{/* Zone B + Zone C wrapper inside each desktop page */}
<div className="mx-auto max-w-[1440px] px-4 py-6 sm:px-6 lg:px-8">
  {/* Page Header Bar: Editorial serif title + single-line status subtitle left; actions right */}
  <div className="flex flex-col gap-6 xl:flex-row xl:items-start">
    {/* Zone B: Center Workspace */}
    <div className="min-w-0 flex-1 space-y-5">...</div>

    {/* Zone C: Right-Hand Context & Action Drawer (360px on dashboard/alerts/config, 400px on MRB) */}
    <aside className="w-full shrink-0 space-y-4 xl:w-[360px]">...</aside>
  </div>
</div>
```

### B. 4-Card KPI Strip (Zone B)
Always 4 equal-height crisp white cards on a `1px solid #E5E7EB` hairline — no gradient top borders, no colored icon boxes:
```tsx
<div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
  <div className="rounded-xl border border-slate-200 bg-white p-4">
    <p className="micro-label">Total CoQ (30D)</p>
    <p className="mt-2 font-mono-num text-2xl font-bold text-slate-900">$29,850</p>
    <p className="mt-1 text-xs text-slate-500">161 bps of $1.85M baseline</p>
  </div>
</div>
```

### C. Semantic Status Pills (`Badges.tsx`) & Master Table Selected Row
Reuse `<SeverityBadge />` and `<DispositionBadge />` whenever possible. For custom statuses, stick strictly to the 4 soft-tinted pill families:

| Semantic State | Tailwind Class Recipe |
| :--- | :--- |
| **Nominal / Use-As-Is / Synced / Ack** | `inline-flex items-center gap-1.5 rounded-full border border-emerald-200 bg-emerald-50 px-2 py-0.5 text-[11px] font-semibold text-emerald-800` |
| **Major / Rework / Elevated / Caution** | `inline-flex items-center gap-1.5 rounded-full border border-amber-200 bg-amber-50 px-2 py-0.5 text-[11px] font-semibold text-amber-800` |
| **Pending MRB / Staged / In Review** | `inline-flex items-center gap-1.5 rounded-full border border-indigo-200 bg-indigo-50 px-2 py-0.5 text-[11px] font-semibold text-indigo-800` |
| **Critical / Scrap / Line Stop / Fault** | `inline-flex items-center gap-1.5 rounded-full border border-rose-200 bg-rose-50 px-2 py-0.5 text-[11px] font-semibold text-rose-800` |
| **Minor / Neutral** | `inline-flex items-center gap-1.5 rounded-full border border-slate-200 bg-slate-100 px-2 py-0.5 text-[11px] font-semibold text-slate-700` |

**Selectable Master Row Treatment:**
```tsx
className={
  isSelected
    ? "border-l-[3px] border-l-[var(--brand,#D97706)] bg-[var(--brand-soft,#FEF3C7)]/40 cursor-pointer"
    : "border-l-[3px] border-l-transparent hover:bg-slate-50 cursor-pointer transition-colors"
}
```

### D. AI Recommendation & System Gap Callouts (Zone C)
```tsx
{/* Soft Emerald: Cost-saving recommendation / ROI containment opportunity */}
<div className="rounded-xl border border-emerald-200 bg-emerald-50/90 p-3.5 text-emerald-950">
  <p className="text-[11px] font-semibold uppercase tracking-wider text-emerald-800">
    AI Containment Recommendation
  </p>
  <p className="mt-1 text-xs leading-relaxed text-emerald-900">...</p>
</div>

{/* Soft Amber: Pending MRB exposure / CTS safety advisory / configuration drift */}
<div className="rounded-xl border border-amber-200 bg-amber-50/90 p-3.5 text-amber-950">
  <p className="text-[11px] font-semibold uppercase tracking-wider text-amber-800">
    Safety / Exposure Advisory
  </p>
  <p className="mt-1 text-xs leading-relaxed text-amber-900">...</p>
</div>
```

### E. Zero-Login Shop-Floor Mobile Form (`/inspect/[workCenterSlug]`)
- `AppShell.tsx` automatically suppresses Zone A and `FdeDemoBar` on `/inspect/*` routes, rendering a clean `min-h-screen bg-[#F8F9FB]` canvas.
- Constrain content to `mx-auto max-w-md px-4 py-5`.
- **Minimal Top Bar**: Form title (`WC-04 inspection` + station subtitle) on the left; inline-editable submitter chip (`R. Okafor`) on the right. Zero top nav menus or stacked status badges.
- **Single-Column Card**: `rounded-2xl border border-slate-200 bg-white p-5 shadow-xs space-y-4`.
- **2-Column Work Center + Qty Row**: Both inputs must include `w-full min-w-0` so long station labels never overflow `390px` viewports.
- **Segmented Defect Selector (`0 | 1 | 2 | 3+`)**: 4-column button group (`grid grid-cols-4 gap-1.5`) with active pill in `bg-[var(--brand,#D97706)] text-white` and inactive in `border border-slate-200 bg-slate-50 text-slate-700`.
- **Photo Evidence Dropzone**: `rounded-xl border-2 border-dashed border-slate-300 bg-slate-50/60 p-4 text-center` (`+ Add photo`).
- **Primary Submit**: Full-width `w-full rounded-xl bg-[var(--brand,#D97706)] py-3.5 text-sm font-semibold text-white hover:bg-[var(--brand-hover,#B45309)]`.

### F. Native SMS Messaging Thread (Zone C on `/alerts`)
```tsx
{/* Header: Brand monogram avatar + assistant identity + recipient phone */}
<div className="flex items-center gap-3 border-b border-slate-200 px-4 py-3">
  <div
    className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full text-xs font-bold text-white"
    style={{ backgroundColor: "var(--brand)" }}
  >
    {preset.initials}
  </div>
  <div className="min-w-0">
    <p className="text-xs font-semibold text-slate-900">Quality Ops Alerting</p>
    <p className="font-mono-num text-[11px] text-slate-500">+15550104104</p>
  </div>
</div>

{/* Outbound Critical Escalation Bubble (right-aligned, brand accent) */}
<div className="ml-auto max-w-[88%] rounded-2xl rounded-br-sm bg-[var(--brand,#D97706)] px-3.5 py-2.5 text-xs leading-relaxed text-white">
  ...
</div>

{/* Inbound Delivery / Shift Lead Ack Bubble (left-aligned, neutral gray) */}
<div className="mr-auto max-w-[88%] rounded-2xl rounded-bl-sm bg-slate-100 px-3.5 py-2.5 text-xs text-slate-800">
  ...
  <p className="mt-1 font-mono-num text-[10px] text-slate-500">Delivered · 28 sec · TWILIO_SIMULATED</p>
</div>
```

### G. EvilCharts-Style Recharts Conventions (`CoqDashboardClient.tsx`)
All Recharts visualizations stay zero-dependency (native Recharts 2.15 + SVG `<defs>`) and follow five strict rules:
1. **SVG `<defs>` Hatch & Gradients:** Prior-day neutral bars use the diagonal hatch pattern `#coq-prior-hatch` (`patternUnits="userSpaceOnUse"`, crisp slate-200/slate-300 hatch); `Today` / primary focus bars use a vertical `var(--brand)` gradient, and Scrap/Critical bars use a vertical rose gradient.
2. **Dashed Horizontal Gridlines:** `<CartesianGrid vertical={false} strokeDasharray="3 3" stroke="#E5E7EB" />` — never render vertical chart cage lines.
3. **Custom Tabular Tooltip (`<CoqChartTooltip />`):** Crisp white `rounded-lg border border-slate-200 shadow-md` tooltip displaying color dots, NCR/critical counts, Scrap vs. Rework split, and bold `.font-mono-num` Total CoQ.
4. **Hover Highlight & Crisp Entry:** Enable `activeBar` subtle highlight on hover and `animationDuration={420}` `animationEasing="ease-out"` on `<Bar />` series.
5. **Flattened Spatial Floor Map:** `PlantFloorMap.tsx` uses a single outer white card divided into 3 architectural bay columns (`lg:divide-x lg:divide-slate-200`) topped by an inline SVG material-flow schematic (`BAY 01 Machining → BAY 02 Forming & Weld → BAY 03 Final Test`) animated via `.t-flow-path`.

---

## 3. Four Signature AI-Native Interaction Patterns

Every new workflow that introduces automation, parsing, or ERP mutations must follow these four patterns:

1. **Confidence-Flagged Extraction:** Any inferred measurement, OCR value, or parsed deviation renders a review pill (`88% confidence · review` in soft amber) with one-click `Accept` and `Edit` controls — never silently commit uncertain values.
2. **Staged Write-Back (Human-in-the-Loop):** Mutations that write to SAP QM / ERP ledgers or change scoring ontology display a `STAGED FOR SAP QM WRITE-BACK` indicator, a live cost/score preview, and paired footer buttons (`Reset` secondary outline + solid `var(--brand)` `Approve disposition` / `Confirm updates`).
3. **Plain-English View & Rule Editing:** List views and rule studios expose a compact `Edit this view in plain English` / `Edit rules in plain English` bar that translates natural-language queries into transparent, removable filter chips or staged rule diffs.
4. **Inline Provenance:** Ground every KPI group, spatial map, evidence panel, and webhook view with an uppercase `.micro-label` source badge (`FROM ERP COST LEDGER · 30D`, `FROM PLC / QR TELEMETRY`, `FROM SHOP FLOOR QR · WC-04`, `FROM SAP QM ODATA`, `TWILIO SMS`).

---

## 4. Do / Don't Anti-Slop Redlines

| Do | Don't |
| :--- | :--- |
| Use `#F8F9FB` canvas + `#FFFFFF` cards with `1px solid #E5E7EB` borders. | Never add neon dark-mode leftovers, purple/cyan gradients, or colored drop-shadow glows. |
| Keep cards flat and modular (single card layer with internal hairline dividers). | Never nest rounded cards inside rounded cards inside rounded cards ("cards-in-cards"). |
| Use **one** solid `var(--brand)` primary CTA per page/drawer; keep secondary actions subtle outline/ghost. | Never place competing bright green, bright blue, and solid red buttons next to each other. |
| Stage ERP/MRB write-backs behind explicit human confirmation (`Approve` / `Confirm`). | Never auto-post Scrap write-offs or rule changes to ERP without a preview & confirm step. |
| Display CMM / technical SVG evidence with `object-contain` inside a clean `bg-slate-50` well. | Never use `object-cover` on annotated engineering drawings (crops tolerance callouts). |
| Apply `w-full min-w-0` on mobile form inputs/selects and test at `390×844`. | Never let `<select>` options or stacked top badges overflow or truncate with `...` on mobile. |
| Dispatch `window.dispatchEvent(new CustomEvent("qa102:refresh"))` after mutating data. | Never leave stale KPIs or floor-map cells after simulate/disposition/reset actions. |
| Use `.t-press`, `.t-focus`, and targeted `transition-[width,background-color]` utilities with `prefers-reduced-motion` guards. | Never write `transition-all` or install heavy animation runtimes (`lottie-web`, `framer-motion`, `lenis`, `animejs`). |
| Write terse, direct operational English (`Click a row to inspect`, `Unsaved rule changes`, `Estimated severity`). | Never use robotic/jargon labels (`PROVENANCE VERIFIED`, `Unpublished configuration drift`, `SELECT ROW TO INSPECT THREAD`). |

---

## 5. Pre-Ship Visual QA Checklist

Before merging any UI change, verify all items:
- [ ] **Typecheck & Build:** `npx tsc --noEmit`, `npm test`, and `npm run build` pass with 0 errors.
- [ ] **Desktop 3-Zone (`1440×900`):** Zone A (`240px`), Zone B, and Zone C (`360–400px`) align cleanly with zero horizontal scrollbar, crisp editorial serif titles, and uncropped Recharts labels / CMM SVGs.
- [ ] **Mobile Shop Floor (`390×844`):** `/inspect/workcenter-4` renders zero desktop chrome, zero horizontal overflow, clean `WC-04 inspection` / `R. Okafor` header, and full-width brand-accent submit button.
- [ ] **All 3 White-Label Tenants:** Switching between **Current Tools** (`#D97706`), **Granite Flow Controls** (`#BE123C`), and **Apex Precision** (`#1D4ED8`) cleanly re-themes primary CTAs, active sidebar tabs, selected master rows, System of Record card, and SMS bubbles with high text contrast.
- [ ] **Zero Runtime Noise:** Zero browser console errors and zero uncaught page exceptions across `/`, `/inspect/workcenter-4`, `/disposition`, `/config`, `/alerts`, and `/qr`.
