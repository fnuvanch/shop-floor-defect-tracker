export const SHIFTS = [
  { id: "SHIFT_1", label: "Shift 1 (Day)", hours: "06:00 – 14:00", shortLabel: "Shift 1" },
  { id: "SHIFT_2", label: "Shift 2 (Swing)", hours: "14:00 – 22:00", shortLabel: "Shift 2" },
  { id: "SHIFT_3", label: "Shift 3 (Night)", hours: "22:00 – 06:00", shortLabel: "Shift 3" },
] as const;

export type ShiftId = (typeof SHIFTS)[number]["id"];

export const DEFECT_TYPES = [
  {
    id: "STRUCTURAL_CRACK",
    label: "Structural Crack / Fracture",
    shortLabel: "Structural Crack",
    code: "DEF-STR",
    basePoints: 42,
    description: "Material fatigue, weld fracture, or casting crack",
  },
  {
    id: "FUNCTIONAL_FAIL",
    label: "Functional / Pressure Test Fail",
    shortLabel: "Functional Fail",
    code: "DEF-FNC",
    basePoints: 38,
    description: "Failed leak, torque, pressure, or electrical continuity check",
  },
  {
    id: "DIMENSIONAL",
    label: "Dimensional Out-of-Spec",
    shortLabel: "Dimensional OOT",
    code: "DEF-DIM",
    basePoints: 28,
    description: "Bore, flatness, GD&T, or thread pitch outside blueprint tolerance",
  },
  {
    id: "CONTAMINATION",
    label: "Contamination / FOD",
    shortLabel: "Contamination",
    code: "DEF-CNT",
    basePoints: 26,
    description: "Metal shavings, coolant residue, or foreign object debris",
  },
  {
    id: "ASSEMBLY_MISSING",
    label: "Missing / Wrong Component",
    shortLabel: "Missing Component",
    code: "DEF-ASM",
    basePoints: 24,
    description: "Omitted fastener, seal, O-ring, or wrong sub-assembly installed",
  },
  {
    id: "SURFACE_FINISH",
    label: "Surface Finish / Tool Chatter",
    shortLabel: "Surface Finish",
    code: "DEF-SRF",
    basePoints: 14,
    description: "Ra roughness out of range, chatter marks, or tool burn",
  },
  {
    id: "COSMETIC",
    label: "Cosmetic Scratch / Coating",
    shortLabel: "Cosmetic",
    code: "DEF-COS",
    basePoints: 8,
    description: "Minor anodizing scuff, paint blemish, or laser mark smudge",
  },
  {
    id: "PACKAGING",
    label: "Packaging / Label Issue",
    shortLabel: "Packaging",
    code: "DEF-PKG",
    basePoints: 6,
    description: "Damaged dunnage, barcode print issue, or count mismatch",
  },
] as const;

export type DefectTypeId = (typeof DEFECT_TYPES)[number]["id"];

export type SeverityLevel = "MINOR" | "MAJOR" | "CRITICAL";
export type DispositionStatus = "PENDING" | "SCRAP" | "REWORK" | "USE_AS_IS";

export const DEFECT_TYPE_MAP = Object.fromEntries(
  DEFECT_TYPES.map((d) => [d.id, d])
) as Record<DefectTypeId, (typeof DEFECT_TYPES)[number]>;

export const SHIFT_MAP = Object.fromEntries(
  SHIFTS.map((s) => [s.id, s])
) as Record<ShiftId, (typeof SHIFTS)[number]>;

export function getDefectTypeLabel(id: string): string {
  return DEFECT_TYPE_MAP[id as DefectTypeId]?.shortLabel ?? id;
}

export function getShiftLabel(id: string): string {
  return SHIFT_MAP[id as ShiftId]?.shortLabel ?? id;
}

export function getCurrentShift(): ShiftId {
  const hour = new Date().getHours();
  if (hour >= 6 && hour < 14) return "SHIFT_1";
  if (hour >= 14 && hour < 22) return "SHIFT_2";
  return "SHIFT_3";
}
