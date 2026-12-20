"use client";

import { useCallback, useEffect, useState } from "react";

export type BrandPresetId = "current-tools" | "granite-flow" | "apex-precision";

export interface BrandPreset {
  id: BrandPresetId;
  name: string;
  shortName: string;
  initials: string;
  erp: string;
  plantLabel: string;
  brand: string;
  brandHover: string;
  brandSoft: string;
  brandBorder: string;
  brandText: string;
}

export const BRAND_PRESETS: readonly BrandPreset[] = [
  {
    id: "current-tools",
    name: "Current Tools",
    shortName: "Current Tools",
    initials: "CT",
    erp: "SAP QM + Epicor",
    plantLabel: "Plant 04",
    brand: "#D97706",
    brandHover: "#B45309",
    brandSoft: "#FEF3C7",
    brandBorder: "#FDE68A",
    brandText: "#92400E",
  },
  {
    id: "granite-flow",
    name: "Granite Flow Controls",
    shortName: "Granite Flow",
    initials: "GF",
    erp: "Windchill + JobBOSS",
    plantLabel: "Plant 02",
    brand: "#BE123C",
    brandHover: "#9F1239",
    brandSoft: "#FFE4E6",
    brandBorder: "#FECDD3",
    brandText: "#9F1239",
  },
  {
    id: "apex-precision",
    name: "Apex Precision",
    shortName: "Apex Precision",
    initials: "AP",
    erp: "Acumatica + MaintainX",
    plantLabel: "Plant 07",
    brand: "#1D4ED8",
    brandHover: "#1E40AF",
    brandSoft: "#DBEAFE",
    brandBorder: "#BFDBFE",
    brandText: "#1E40AF",
  },
] as const;

export const BRAND_STORAGE_KEY = "qa102:brand-preset";
export const BRAND_CHANGE_EVENT = "qa102:brand-change";

export function getBrandPreset(id?: string | null): BrandPreset {
  return BRAND_PRESETS.find((p) => p.id === id) ?? BRAND_PRESETS[0];
}

export function applyBrandPresetToDocument(preset: BrandPreset): void {
  if (typeof document === "undefined") return;
  const root = document.documentElement;
  root.style.setProperty("--brand", preset.brand);
  root.style.setProperty("--brand-hover", preset.brandHover);
  root.style.setProperty("--brand-soft", preset.brandSoft);
  root.style.setProperty("--brand-border", preset.brandBorder);
  root.style.setProperty("--brand-text", preset.brandText);
  root.setAttribute("data-brand", preset.id);
}

export function useBrandTheme() {
  const [presetId, setPresetIdState] = useState<BrandPresetId>("current-tools");

  useEffect(() => {
    const readAndApply = () => {
      try {
        const stored = window.localStorage.getItem(BRAND_STORAGE_KEY);
        const resolved = getBrandPreset(stored);
        setPresetIdState(resolved.id);
        applyBrandPresetToDocument(resolved);
      } catch {
        applyBrandPresetToDocument(BRAND_PRESETS[0]);
      }
    };

    readAndApply();

    const handleBrandEvent = (event: Event) => {
      const custom = event as CustomEvent<{ id?: BrandPresetId }>;
      const resolved = getBrandPreset(
        custom.detail?.id ?? window.localStorage.getItem(BRAND_STORAGE_KEY)
      );
      setPresetIdState(resolved.id);
      applyBrandPresetToDocument(resolved);
    };

    window.addEventListener(BRAND_CHANGE_EVENT, handleBrandEvent);
    window.addEventListener("storage", readAndApply);
    return () => {
      window.removeEventListener(BRAND_CHANGE_EVENT, handleBrandEvent);
      window.removeEventListener("storage", readAndApply);
    };
  }, []);

  const setBrandPreset = useCallback((nextId: BrandPresetId) => {
    const resolved = getBrandPreset(nextId);
    setPresetIdState(resolved.id);
    applyBrandPresetToDocument(resolved);
    try {
      window.localStorage.setItem(BRAND_STORAGE_KEY, resolved.id);
    } catch {
      // Ignore private browsing quota errors
    }
    window.dispatchEvent(
      new CustomEvent(BRAND_CHANGE_EVENT, { detail: { id: resolved.id } })
    );
  }, []);

  const preset = getBrandPreset(presetId);

  return {
    preset,
    presetId,
    setBrandPreset,
    presets: BRAND_PRESETS,
  };
}
