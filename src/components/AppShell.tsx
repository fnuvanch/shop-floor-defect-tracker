"use client";

import React, { useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  Activity,
  ClipboardCheck,
  QrCode,
  BellRing,
  Smartphone,
  Sliders,
  Menu,
  X,
  Building2,
} from "lucide-react";
import { useBrandTheme, type BrandPresetId } from "@/lib/brand-theme";
import { FdeDemoBar } from "./FdeDemoBar";

const PRIMARY_NAV = [
  { href: "/", label: "CoQ Dashboard", icon: Activity },
  { href: "/disposition", label: "Disposition Queue", icon: ClipboardCheck },
  { href: "/qr", label: "Floor & QR", icon: QrCode },
  { href: "/alerts", label: "SMS & ERP", icon: BellRing },
  { href: "/config", label: "Ontology & Rules", icon: Sliders },
];

const FLOOR_LINK = {
  href: "/inspect/workcenter-4",
  label: "Shop Floor Form",
  icon: Smartphone,
};

export function AppShell({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const [mobileDrawerOpen, setMobileDrawerOpen] = useState(false);
  const { preset, presetId, setBrandPreset, presets } = useBrandTheme();

  const isShopFloorRoute = pathname.startsWith("/inspect/");

  // QA-102 Zero-Login Mobile Surface: zero desktop sidebar or demo bar chrome
  if (isShopFloorRoute) {
    return (
      <div className="min-h-screen bg-[#F8F9FB] text-[#111827]">{children}</div>
    );
  }

  function isNavActive(href: string) {
    if (href === "/") return pathname === "/";
    return pathname.startsWith(href.split("/").slice(0, 2).join("/"));
  }

  function renderSidebarContent(onNavigate?: () => void) {
    return (
      <div className="flex h-full flex-col justify-between">
        {/* Top: Customer Brand Header + Tenant Switcher + Primary Navigation */}
        <div>
          <div className="border-b border-slate-200 px-4 py-4">
            <Link
              href="/"
              onClick={onNavigate}
              className="t-focus flex items-center gap-3 rounded-lg group"
            >
              <div
                className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg text-xs font-bold tracking-wider text-white shadow-xs transition-colors duration-150"
                style={{ backgroundColor: "var(--brand)" }}
              >
                {preset.initials}
              </div>
              <div className="min-w-0">
                <p className="truncate text-sm font-semibold text-slate-900 leading-tight">
                  {preset.name}
                </p>
                <p className="mt-0.5 text-[11px] text-slate-500 leading-none">
                  QA-102 · Quality Ops
                </p>
              </div>
            </Link>

            {/* White-Label Customer Preset Switcher */}
            <div className="mt-3.5">
              <label
                htmlFor="brand-tenant-select"
                className="flex items-center gap-1 text-[10px] font-semibold uppercase tracking-wider text-slate-400"
              >
                <Building2 className="h-3 w-3" />
                White-Label Tenant
              </label>
              <select
                id="brand-tenant-select"
                aria-label="Switch customer white-label brand"
                value={presetId}
                onChange={(e) => setBrandPreset(e.target.value as BrandPresetId)}
                className="t-focus mt-1 w-full rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-1.5 text-xs font-medium text-slate-800 transition-colors duration-150 focus:border-[var(--brand)] focus:bg-white cursor-pointer"
              >
                {presets.map((item) => (
                  <option key={item.id} value={item.id}>
                    {item.name}
                  </option>
                ))}
              </select>
            </div>
          </div>

          {/* Primary Vertical Navigation */}
          <nav className="px-3 py-3 space-y-0.5" aria-label="Primary navigation">
            <p className="px-2.5 pb-1.5 text-[10px] font-semibold uppercase tracking-wider text-slate-400">
              Quality Operations
            </p>
            {PRIMARY_NAV.map((item) => {
              const Icon = item.icon;
              const active = isNavActive(item.href);
              return (
                <Link
                  key={item.href}
                  href={item.href}
                  onClick={onNavigate}
                  aria-current={active ? "page" : undefined}
                  className={`t-press t-focus relative flex items-center gap-2.5 rounded-lg px-2.5 py-2 text-[13px] cursor-pointer ${
                    active
                      ? "font-semibold"
                      : "font-medium text-slate-600 hover:bg-slate-100 hover:text-slate-900"
                  }`}
                  style={
                    active
                      ? {
                          backgroundColor: "var(--brand-soft)",
                          color: "var(--brand-text)",
                        }
                      : undefined
                  }
                >
                  {active && (
                    <span
                      aria-hidden="true"
                      className="absolute left-0 top-1.5 bottom-1.5 w-[2.5px] rounded-full"
                      style={{ backgroundColor: "var(--brand)" }}
                    />
                  )}
                  <Icon
                    className="h-4 w-4 shrink-0"
                    style={active ? { color: "var(--brand)" } : undefined}
                  />
                  <span className="truncate">{item.label}</span>
                </Link>
              );
            })}

            <div className="my-2.5 border-t border-slate-100 pt-2.5">
              <p className="px-2.5 pb-1.5 text-[10px] font-semibold uppercase tracking-wider text-slate-400">
                Operator Terminal
              </p>
              <Link
                href={FLOOR_LINK.href}
                onClick={onNavigate}
                className="t-press t-focus flex items-center justify-between gap-2 rounded-lg px-2.5 py-2 text-[13px] font-medium text-slate-600 hover:bg-slate-100 hover:text-slate-900 cursor-pointer"
              >
                <span className="flex items-center gap-2.5 min-w-0">
                  <FLOOR_LINK.icon className="h-4 w-4 shrink-0 text-slate-400" />
                  <span className="truncate">{FLOOR_LINK.label}</span>
                </span>
                <span className="rounded-full border border-slate-200 bg-slate-50 px-1.5 py-0.5 font-mono-num text-[10px] font-semibold text-slate-500">
                  WC-04
                </span>
              </Link>
            </div>
          </nav>
        </div>

        {/* Bottom: System of Record Card + User Profile Chip */}
        <div className="border-t border-slate-200 p-3 space-y-3">
          <div className="rounded-lg border border-slate-200 bg-slate-50/80 p-3">
            <p className="text-[10px] font-semibold uppercase tracking-wider text-slate-500">
              System of Record
            </p>
            <p className="mt-1 text-xs font-semibold text-slate-900">
              {preset.erp}
            </p>
            <div className="mt-1.5 flex items-center gap-1.5 text-[11px] font-medium text-emerald-700">
              <span className="h-1.5 w-1.5 rounded-full bg-emerald-500 shrink-0" />
              Two-way sync · live
            </div>
            <p className="mt-1.5 font-mono-num text-[11px] text-slate-500">
              6 work centers · 8 parts
            </p>
          </div>

          <div className="flex items-center gap-2.5 px-1">
            <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-slate-900 text-[11px] font-semibold text-white">
              MV
            </div>
            <div className="min-w-0">
              <p className="truncate text-xs font-semibold text-slate-900 leading-tight">
                Marcus Vance
              </p>
              <p className="truncate text-[11px] text-slate-500 leading-tight mt-0.5">
                Quality Ops Lead
              </p>
            </div>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen flex flex-col lg:flex-row bg-[#F8F9FB] text-[#111827]">
      {/* Zone A: Fixed Left Sidebar (Desktop lg+) */}
      <aside className="no-print hidden lg:flex lg:w-[240px] lg:shrink-0 lg:flex-col border-r border-slate-200 bg-white sticky top-0 h-screen overflow-y-auto saas-scroll">
        {renderSidebarContent()}
      </aside>

      {/* Mobile Top Header (< lg) */}
      <header className="no-print sticky top-0 z-40 flex h-14 items-center justify-between border-b border-slate-200 bg-white px-4 lg:hidden">
        <Link href="/" className="t-focus flex items-center gap-2.5 rounded-lg min-w-0">
          <div
            className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg text-xs font-bold text-white"
            style={{ backgroundColor: "var(--brand)" }}
          >
            {preset.initials}
          </div>
          <div className="min-w-0">
            <p className="truncate text-sm font-semibold text-slate-900 leading-tight">
              {preset.name}
            </p>
            <p className="text-[10px] text-slate-500 leading-none mt-0.5">
              QA-102 · Quality Ops
            </p>
          </div>
        </Link>

        <button
          type="button"
          onClick={() => setMobileDrawerOpen(true)}
          aria-label="Open navigation menu"
          className="t-press t-focus inline-flex h-9 w-9 items-center justify-center rounded-lg border border-slate-200 text-slate-600 hover:bg-slate-50 cursor-pointer"
        >
          <Menu className="h-5 w-5" />
        </button>
      </header>

      {/* Mobile Slide-Over Drawer */}
      {mobileDrawerOpen && (
        <div className="no-print fixed inset-0 z-50 flex lg:hidden">
          <div
            className="t-backdrop-in fixed inset-0 bg-slate-900/35 backdrop-blur-[1px]"
            onClick={() => setMobileDrawerOpen(false)}
          />
          <div className="t-drawer-in relative z-10 flex w-[264px] max-w-[85vw] flex-col bg-white shadow-xl h-full overflow-y-auto">
            <div className="flex items-center justify-end border-b border-slate-100 px-3 py-2">
              <button
                type="button"
                onClick={() => setMobileDrawerOpen(false)}
                aria-label="Close navigation menu"
                className="t-press t-focus rounded-lg p-1.5 text-slate-500 hover:bg-slate-100 cursor-pointer"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            <div className="flex-1">
              {renderSidebarContent(() => setMobileDrawerOpen(false))}
            </div>
          </div>
        </div>
      )}

      {/* Right Scrollable Main Area (Demo Strip + Zone B/C Workspace) */}
      <div className="flex-1 min-w-0 flex flex-col bg-[#F8F9FB]">
        <FdeDemoBar />
        <main className="mx-auto w-full max-w-[1440px] flex-1 px-4 py-6 sm:px-6 lg:px-8">
          {children}
        </main>
      </div>
    </div>
  );
}
