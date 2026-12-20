# Architecture Decision Records (ADRs)

Concise engineering decision log for **QA-102: Quality Command Center**, documenting the operational trade-offs made during Forward-Deployed Engineering (FDE) design for discrete manufacturing environments.

---

## ADR-001: Persona-Aware Dual Aesthetic (Tactical Dark Command Center vs. Daylight Shop-Floor UI)

- **Status:** Accepted
- **Date:** 2026-12-20

### Context
QA-102 serves two sharply different physical environments and user personas:
1. **Plant Operations, Quality Engineers, and Finance/Executives** (`/`, `/disposition`, `/alerts`, `/config`, `/qr`): Work at multi-monitor control desks, MRB review rooms, or laptops scanning high-density telemetry, spatial floor health, and multi-series Cost of Quality (CoQ) charts over 8–12 hour shifts.
2. **Shop-Floor Machine Operators** (`/inspect/[workCenterSlug]`): Stand next to CNC mills, stamping presses, and weld cells under 500+ lux overhead industrial LEDs/sodium lighting, wearing safety glasses and nitrile/work gloves, using handheld phones or ruggedized tablets for 20–30 second burst interactions.

A single uniform theme fails one of the two personas: dark UI washes out under direct factory glare, while stark white dashboards cause eye strain and dull severity-signal contrast in command-center monitoring.

### Decision
Implement a **Persona-Aware Dual Aesthetic** rooted at the layout shell (`src/components/AppShell.tsx`) and design tokens (`src/app/globals.css`):
- **Command Center Routes (`/`, `/disposition`, `/alerts`, `/config`, `/qr`):** Default to a **Tactical Dark SCADA/Foundry aesthetic** (`#070B14` canvas, `#0E1524` recessed panels, `#1E293B` 1px borders, luminous crimson/amber/emerald status tokens, tabular monospace numerals), with an optional user-persisted Light/Dark toggle for bright conference rooms and clean black-on-white `@media print` stylesheets for `/qr` station posters.
- **Shop-Floor Intake Routes (`/inspect/[workCenterSlug]`):** Lock to a **High-Visibility Daylight Mode** (`#FFFFFF` surfaces, slate-950 typography, high-contrast amber/black status banners, large gloved-hand tap targets) regardless of Command Center theme preference.

### Consequences & Trade-offs
- **Pros:** Maximizes legibility under real factory lighting where intake happens while preserving executive/SCADA visual hierarchy in the Command Center; eliminates glare complaints during line-side mobile adoption.
- **Cons:** Shared primitives such as `SeverityBadge` and `DispositionBadge` must maintain contrast ratios across both dark and light surfaces (`surface="dark" | "light"`), adding minor styling maintenance overhead.

---

## ADR-002: Zero-Login QR-Bound Intake over Authenticated Operator Portals

- **Status:** Accepted
- **Date:** 2026-12-20

### Context
In discrete manufacturing plants, legacy QMS/MES defect portals routinely suffer **60–80% line-operator non-compliance** because reporting a non-conformance requires walking to a shared terminal, remembering rotating SSO/AD credentials, navigating five dropdowns to pick the machine and shift, and logging out. Operators fall back to paper red tags or end-of-shift verbal handoffs, causing 4–8 hours of blind defect leakage.

### Decision
Expose station-specific inspection forms at **zero-login, QR-bound URLs** (`/inspect/workcenter-1` through `/inspect/workcenter-6`), generated as printable laminated station posters from `/qr`. Scanning a machine's QR placard:
1. Pre-binds the `WorkCenter` context (station code, burdened labor rate, assigned shift lead phone).
2. Auto-detects the active operating shift (`SHIFT_1` / `SHIFT_2` / `SHIFT_3`) from plant wall-clock time.
3. Captures operator accountability via lightweight badge/name entry (with quick local recall) rather than a password wall, while enforcing strict server-side Zod validation, deterministic severity scoring, and immutable `AuditEvent` logging.

### Consequences & Trade-offs
- **Pros:** Compresses defect-reporting time from ~6 minutes at a kiosk to **< 25 seconds at the spindle**, driving immediate shop-floor adoption and sub-minute containment alerts for Critical escapes.
- **Cons:** Without per-operator authentication on the intake route, deployments exposed beyond plant Wi-Fi/VPN require network-level controls (plant VLAN allowlisting, Cloudflare Access / Zero Trust at the perimeter, or signed rotating QR tokens) to prevent external spam. Disposition sign-off (`/disposition`) and ontology mutation (`/config`) remain logically isolated from the shop-floor intake route so production deployments can attach RBAC/SSO solely to supervisory routes without re-introducing operator friction.

---

## ADR-003: Deterministic Customer-Configurable Severity Engine over Black-Box ML Classification

- **Status:** Accepted
- **Date:** 2026-12-20

### Context
Manufacturing quality systems operating under **ISO 9001** and **IATF 16949** require auditable, reproducible escalation criteria. When a production line is halted or a Shift Lead is paged at 02:30 AM via SMS, quality auditors and plant managers must be able to verify *exact* causal rules—not probabilistic confidence scores from an opaque classifier. Simultaneously, every factory has different tolerance for material risk, Critical-to-Safety (CTS) parts, and defect modes, and waiting on engineering sprints to change hardcoded thresholds slows FDE site rollouts.

### Decision
Implement a **deterministic, additive rules engine** (`src/lib/severity-engine.ts`) backed by a live database-stored **`PlantConfig` ontology** editable without code deploys via `/config` (`GET/PATCH /api/config`):
- Evaluates six transparent factors (`0–100` capped score): Defect Type Base Weight, CTS Part Weight, Safety/Containment Hazard Weight, Line-Stop Weight, Batch Quantity Escalation tier, and Material Dollar Exposure tier, plus a mandatory **CTS Safety Override** floor (minimum score `75` / `CRITICAL` whenever `safetyImpact && partCriticalToSafety`).
- Persists the full per-factor `severityRationale` JSON array on every `DefectLog` alongside an immutable `AuditEvent` (`SCORED`), and provides an interactive **Live Rule Test Sandbox** in `/config` so Quality Engineers can dry-run rule changes before publishing.

### Consequences & Trade-offs
- **Pros:** 100% explainable during ISO/IATF customer audits; zero model drift or cold-start training data requirement on day one at a new plant; FDEs and plant QA leads can tune weights, burdened labor rates, and P&L baselines live in under 60 seconds.
- **Cons:** Does not automatically parse free-text operator notes or detect subtle image anomalies from uploaded photos. A future phase can layer vision/LLM assistants as *advisory pre-fill suggestions* on the intake form while keeping the deterministic scoring engine as the authoritative system of record for escalations and compliance.

---

## ADR-004: Hybrid Local SQLite + Turso LibSQL Serverless Adapter & Serverless-Safe Photo Upload Fallback

- **Status:** Accepted
- **Date:** 2026-12-20

### Context
An FDE field prototype and portfolio showcase must satisfy two opposing deployment constraints:
1. **Zero-Config Local & Edge Setup:** Engineers, reviewers, and air-gapped plant edge gateways should be able to clone the repository and run the full stack (`npm run db:setup && npm run dev`) without provisioning Postgres, Docker, or cloud storage buckets.
2. **Zero-Cost Serverless Cloud Hosting (Vercel):** Serverless runtimes (Vercel Functions / AWS Lambda) have ephemeral, read-only application filesystems (`EROFS` on `public/uploads/`), which breaks both local file-based SQLite databases and disk-backed multipart image uploads.

### Decision
Adopt a **dual-mode persistence and upload strategy** using a single Prisma schema (`prisma/schema.prisma` with `previewFeatures = ["driverAdapters"]`):
1. **Database Layer (`src/lib/prisma.ts`):** When `TURSO_DATABASE_URL` is configured, Prisma automatically initializes with `@prisma/adapter-libsql` and `@libsql/client` targeting a managed serverless Turso LibSQL database. When unset, it falls back seamlessly to local SQLite via `DATABASE_URL="file:./dev.db"`.
2. **Photo Evidence Uploads (`POST /api/uploads`):** In local/edge environments, validated images (`JPG`, `PNG`, `WebP`, `GIF`) are written to `public/uploads/`. When running on Vercel (`process.env.VERCEL === "1"`) or if a filesystem write throws `EROFS` / `EACCES`, the endpoint gracefully falls back to encoding the image as a size-capped (`≤ 1.5 MB`) `data:<mime>;base64,...` URI validated by Zod in `POST /api/defects` and stored directly on the defect record.

### Consequences & Trade-offs
- **Pros:** One codebase runs identically on a developer laptop, a factory-floor edge NUC, and free-tier Vercel + Turso with zero external S3/R2 dependency or Docker setup; demos never fail due to read-only serverless disk errors.
- **Cons:** Base64 data URLs increase database row size by ~33% compared to raw binary objects and are bounded to 1.5 MB per image. For high-volume multi-plant production (>10,000 inspections/month with high-res photography), the upload route should be pointed to pre-signed S3 / Cloudflare R2 / Azure Blob URLs while retaining the exact `photoUrl` string contract on `DefectLog`.
