"use client";

import React, { useEffect, useState } from "react";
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
  ShieldAlert,
  Sun,
  Moon,
  SunMedium,
} from "lucide-react";
import { FdeDemoBar } from "./FdeDemoBar";

const THEME_STORAGE_KEY = "qa102:theme";

const NAV_ITEMS = [
  { href: "/", label: "CoQ Dashboard", icon: Activity },
  { href: "/disposition", label: "Disposition Queue", icon: ClipboardCheck },
  { href: "/inspect/workcenter-4", label: "Shop Floor Form", icon: Smartphone },
  { href: "/qr", label: "QR Stations", icon: QrCode },
  { href: "/alerts", label: "SMS & ERP", icon: BellRing },
  { href: "/config", label: "Ontology & Rules", icon: Sliders },
];

export function AppShell({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [theme, setTheme] = useState<"dark" | "light">("dark");

  const isShopFloorRoute = pathname.startsWith("/inspect/");

  useEffect(() => {
    try {
      const saved = window.localStorage.getItem(THEME_STORAGE_KEY);
      const initial: "dark" | "light" = saved === "light" ? "light" : "dark";
      setTheme(initial);
      document.documentElement.setAttribute("data-theme", initial);
      window.dispatchEvent(
        new CustomEvent("qa102:theme-change", { detail: { theme: initial } })
      );
    } catch {
      document.documentElement.setAttribute("data-theme", "dark");
    }
  }, []);

  function toggleTheme() {
    const next: "dark" | "light" = theme === "dark" ? "light" : "dark";
    setTheme(next);
    document.documentElement.setAttribute("data-theme", next);
    try {
      window.localStorage.setItem(THEME_STORAGE_KEY, next);
    } catch {
      // Ignore storage quota / private mode failures
    }
    window.dispatchEvent(
      new CustomEvent("qa102:theme-change", { detail: { theme: next } })
    );
  }

  // Persona 1: High-Visibility Daylight Shop-Floor Mobile Kiosk (/inspect/*)
  if (isShopFloorRoute) {
    return (
      <div className="daylight-kiosk min-h-screen bg-slate-100 text-slate-950">
        <header className="sticky top-0 z-30 border-b-2 border-slate-300 bg-white text-slate-950 shadow-xs no-print">
          <div className="mx-auto flex max-w-2xl flex-wrap items-center justify-between gap-2 px-4 py-3">
            <div className="flex items-center gap-2.5">
              <div className="flex h-9 w-9 items-center justify-center rounded-lg border-2 border-slate-950 bg-amber-400 text-slate-950 font-bold shadow-xs">
                <ShieldAlert className="h-5 w-5" />
              </div>
              <div>
                <div className="flex flex-wrap items-center gap-1.5">
                  <span className="text-sm font-extrabold tracking-tight text-slate-950">
                    QA-102 Shop Floor
                  </span>
                  <span className="inline-flex items-center gap-1 rounded-md border border-slate-950/25 bg-amber-400 px-2 py-0.5 text-[10px] font-black uppercase tracking-wider text-slate-950">
                    <SunMedium className="h-3 w-3" />
                    DAYLIGHT SHOP-FLOOR MODE • ZERO LOGIN
                  </span>
                </div>
                <p className="text-xs font-medium text-slate-600 mt-0.5">
                  High-contrast operator terminal — optimized for overhead factory lighting
                </p>
              </div>
            </div>

            <div className="flex items-center gap-2">
              <Link
                href="/qr"
                className="rounded-lg border-2 border-slate-300 bg-slate-50 px-2.5 py-1.5 text-xs font-bold text-slate-900 hover:bg-slate-200 transition-colors"
              >
                QR Directory
              </Link>
              <Link
                href="/"
                className="rounded-lg bg-slate-950 px-2.5 py-1.5 text-xs font-bold text-white hover:bg-slate-800 transition-colors"
              >
                Command Center
              </Link>
            </div>
          </div>
        </header>
        <main className="mx-auto max-w-2xl px-3 py-4 sm:px-4 sm:py-6">{children}</main>
      </div>
    );
  }

  // Persona 2: Tactical Dark SCADA / Foundry Command Center
  return (
    <div className="cmd-shell min-h-screen flex flex-col bg-tactical-grid text-[var(--text-primary)]">
      <header className="sticky top-0 z-40 border-b border-[var(--border-subtle)] bg-[var(--bg-header)]/95 backdrop-blur-md no-print">
        <div className="mx-auto flex h-16 max-w-[1440px] items-center justify-between gap-3 px-4 sm:px-6 lg:px-8">
          <div className="flex items-center gap-5 xl:gap-7 min-w-0">
            <Link href="/" className="flex items-center gap-3 shrink-0 group">
              <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-gradient-to-br from-amber-400 to-orange-500 text-slate-950 shadow-sm shadow-amber-500/20">
                <ShieldAlert className="h-5 w-5" />
              </div>
              <div>
                <div className="flex items-center gap-2">
                  <span className="text-sm font-bold tracking-tight text-[var(--text-primary)]">
                    QA-102
                  </span>
                  <span className="inline-flex items-center gap-1.5 rounded-full border border-emerald-500/35 bg-emerald-500/15 px-2 py-0.5 font-mono-num text-[10px] font-bold uppercase tracking-wider text-emerald-400">
                    <span className="h-1.5 w-1.5 rounded-full bg-emerald-400 pulse-dot-emerald" />
                    PLANT 04 • LIVE
                  </span>
                </div>
                <p className="text-[11px] text-[var(--text-muted)] leading-none mt-0.5">
                  Quality Command Center
                </p>
              </div>
            </Link>

            <nav className="hidden lg:flex items-center gap-1">
              {NAV_ITEMS.map((item) => {
                const Icon = item.icon;
                const isActive =
                  item.href === "/"
                    ? pathname === "/"
                    : pathname.startsWith(item.href.split("/").slice(0, 2).join("/"));
                return (
                  <Link
                    key={item.href}
                    href={item.href}
                    className={`flex items-center gap-1.5 rounded-lg px-2.5 py-1.5 text-xs font-semibold transition-colors whitespace-nowrap ${
                      isActive
                        ? "border border-cyan-500/35 bg-cyan-500/12 text-cyan-400"
                        : "border border-transparent text-[var(--text-secondary)] hover:bg-[var(--bg-surface-elevated)] hover:text-[var(--text-primary)]"
                    }`}
                  >
                    <Icon className="h-3.5 w-3.5 shrink-0" />
                    {item.label}
                  </Link>
                );
              })}
            </nav>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={toggleTheme}
              aria-label={theme === "dark" ? "Switch to light theme" : "Switch to tactical dark theme"}
              title={theme === "dark" ? "Switch to Light Mode" : "Switch to Tactical Dark Mode"}
              className="inline-flex items-center gap-1.5 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-2.5 py-1.5 text-xs font-semibold text-[var(--text-secondary)] transition-colors hover:border-[var(--border-strong)] hover:text-[var(--text-primary)] cursor-pointer"
            >
              {theme === "dark" ? (
                <>
                  <Sun className="h-3.5 w-3.5 text-amber-400" />
                  <span className="hidden xl:inline">Light</span>
                </>
              ) : (
                <>
                  <Moon className="h-3.5 w-3.5 text-cyan-500" />
                  <span className="hidden xl:inline">Dark</span>
                </>
              )}
            </button>

            <Link
              href="/inspect/workcenter-4"
              className="hidden sm:inline-flex items-center gap-1.5 rounded-lg bg-amber-400 px-3 py-1.5 text-xs font-bold text-slate-950 hover:bg-amber-300 transition-colors shadow-xs"
            >
              <Smartphone className="h-3.5 w-3.5" />
              Log Defect (WC-04)
            </Link>

            <button
              type="button"
              onClick={() => setMobileMenuOpen((v) => !v)}
              className="inline-flex lg:hidden items-center justify-center rounded-lg border border-[var(--border-subtle)] p-2 text-[var(--text-secondary)] hover:bg-[var(--bg-surface-elevated)] hover:text-[var(--text-primary)] cursor-pointer"
              aria-label="Toggle navigation"
            >
              {mobileMenuOpen ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
            </button>
          </div>
        </div>

        {mobileMenuOpen && (
          <div className="border-t border-[var(--border-subtle)] bg-[var(--bg-header)] px-4 py-3 lg:hidden">
            <div className="flex flex-col gap-1">
              {NAV_ITEMS.map((item) => {
                const Icon = item.icon;
                const isActive =
                  item.href === "/"
                    ? pathname === "/"
                    : pathname.startsWith(item.href.split("/").slice(0, 2).join("/"));
                return (
                  <Link
                    key={item.href}
                    href={item.href}
                    onClick={() => setMobileMenuOpen(false)}
                    className={`flex items-center gap-2.5 rounded-lg px-3 py-2.5 text-sm font-semibold ${
                      isActive
                        ? "border border-cyan-500/35 bg-cyan-500/12 text-cyan-400"
                        : "text-[var(--text-secondary)] hover:bg-[var(--bg-surface-elevated)] hover:text-[var(--text-primary)]"
                    }`}
                  >
                    <Icon className="h-4 w-4" />
                    {item.label}
                  </Link>
                );
              })}
            </div>
          </div>
        )}
      </header>

      {/* FDE Interactive Simulator & Walkthrough Bar */}
      <FdeDemoBar />

      <main className="mx-auto w-full max-w-[1440px] flex-1 px-4 py-6 sm:px-6 lg:px-8">
        {children}
      </main>
    </div>
  );
}
