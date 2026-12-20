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
  Sun,
  Moon,
} from "lucide-react";
import { FdeDemoBar } from "./FdeDemoBar";

const THEME_STORAGE_KEY = "qa102:theme";

const NAV_ITEMS = [
  { href: "/", label: "CoQ Ledger", icon: Activity },
  { href: "/disposition", label: "Disposition Queue", icon: ClipboardCheck },
  { href: "/inspect/workcenter-4", label: "Shop Floor", icon: Smartphone },
  { href: "/qr", label: "QR Stations", icon: QrCode },
  { href: "/alerts", label: "SMS & ERP", icon: BellRing },
  { href: "/config", label: "Ontology", icon: Sliders },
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

  // Persona 1: Austere Machined-Paper Daylight Shop-Floor Kiosk (/inspect/*)
  if (isShopFloorRoute) {
    return (
      <div className="daylight-kiosk min-h-screen bg-[#F7F7F5] text-[#111318]">
        <header className="sticky top-0 z-30 border-b border-[#D8DCE3] bg-white text-[#111318] no-print">
          <div className="mx-auto flex h-14 max-w-2xl items-center justify-between gap-2 px-3 sm:px-4">
            <div className="flex items-center gap-2 min-w-0">
              <span className="shrink-0 rounded-[3px] border border-[#D8DCE3] bg-[#F7F7F5] px-1.5 py-0.5 font-mono-num text-[11px] font-semibold tracking-wider text-[#111318]">
                QA-102
              </span>
              <span className="whitespace-nowrap text-xs text-[#4B5563]">
                Shop Floor · No Login
              </span>
            </div>

            <div className="flex items-center gap-1.5 sm:gap-2 shrink-0">
              <Link
                href="/qr"
                className="rounded border border-[#D8DCE3] bg-white px-2 py-1 sm:px-2.5 text-xs font-medium text-[#111318] transition-colors duration-150 hover:bg-[#F1F2EE]"
              >
                <span className="sm:hidden">QR</span>
                <span className="hidden sm:inline">QR Directory</span>
              </Link>
              <Link
                href="/"
                className="rounded bg-[#111318] px-2 py-1 sm:px-2.5 text-xs font-medium text-white transition-colors duration-150 hover:bg-[#272B35]"
              >
                <span className="sm:hidden">Dashboard</span>
                <span className="hidden sm:inline">Command Center</span>
              </Link>
            </div>
          </div>
        </header>
        <main className="mx-auto max-w-2xl px-3 py-4 sm:px-4 sm:py-6">{children}</main>
      </div>
    );
  }

  // Persona 2: Austere Anodized Charcoal Command Center
  return (
    <div className="cmd-shell min-h-screen flex flex-col bg-tactical-grid text-[var(--text-primary)]">
      <header className="sticky top-0 z-40 border-b border-[var(--border-subtle)] bg-[var(--bg-header)] no-print">
        <div className="mx-auto flex h-14 max-w-[1440px] items-center justify-between gap-4 px-4 sm:px-6 lg:px-8">
          <div className="flex h-full items-center gap-6 min-w-0">
            <Link href="/" className="flex items-center gap-2.5 shrink-0">
              <span className="rounded-[3px] border border-[var(--border-strong)] bg-[var(--bg-surface)] px-2 py-0.5 font-mono-num text-xs font-semibold tracking-wider text-[var(--text-primary)]">
                QA-102
              </span>
              <span className="h-3.5 w-px bg-[var(--border-subtle)]" />
              <span className="inline-flex items-center gap-1.5 font-mono-num text-xs text-[var(--text-secondary)]">
                <span className="h-1.5 w-1.5 rounded-full bg-[#30A46C]" />
                Plant 04
              </span>
            </Link>

            <nav className="hidden lg:flex h-full items-center gap-1">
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
                    className={`relative flex h-full items-center gap-1.5 px-3 text-xs font-medium transition-colors duration-150 whitespace-nowrap ${
                      isActive
                        ? "text-[var(--text-primary)] after:absolute after:inset-x-0 after:bottom-0 after:h-[2px] after:bg-[#E5A00D]"
                        : "text-[var(--text-muted)] hover:text-[var(--text-primary)]"
                    }`}
                  >
                    <Icon className="h-3.5 w-3.5 shrink-0 opacity-70" />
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
              aria-label={theme === "dark" ? "Switch to light theme" : "Switch to dark theme"}
              title={theme === "dark" ? "Switch to Light Mode" : "Switch to Dark Mode"}
              className="inline-flex h-8 items-center gap-1.5 rounded border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-2.5 text-xs text-[var(--text-secondary)] transition-colors duration-150 hover:border-[var(--border-strong)] hover:text-[var(--text-primary)] cursor-pointer"
            >
              {theme === "dark" ? (
                <Sun className="h-3.5 w-3.5 opacity-80" />
              ) : (
                <Moon className="h-3.5 w-3.5 opacity-80" />
              )}
              <span className="hidden xl:inline">{theme === "dark" ? "Light" : "Dark"}</span>
            </button>

            <Link
              href="/inspect/workcenter-4"
              className="hidden sm:inline-flex h-8 items-center rounded bg-[#E5A00D] px-3 text-xs font-medium text-[#0B0D11] transition-colors duration-150 hover:bg-[#D4920B]"
            >
              Log Defect
            </Link>

            <button
              type="button"
              onClick={() => setMobileMenuOpen((v) => !v)}
              className="inline-flex lg:hidden h-8 w-8 items-center justify-center rounded border border-[var(--border-subtle)] text-[var(--text-secondary)] hover:text-[var(--text-primary)] cursor-pointer"
              aria-label="Toggle navigation"
            >
              {mobileMenuOpen ? <X className="h-4 w-4" /> : <Menu className="h-4 w-4" />}
            </button>
          </div>
        </div>

        {mobileMenuOpen && (
          <div className="border-t border-[var(--border-subtle)] bg-[var(--bg-header)] px-4 py-2 lg:hidden">
            <div className="flex flex-col divide-y divide-[var(--border-subtle)]">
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
                    className={`flex items-center gap-2.5 py-2.5 text-sm ${
                      isActive
                        ? "font-medium text-[#E5A00D]"
                        : "text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
                    }`}
                  >
                    <Icon className="h-4 w-4 opacity-70" />
                    {item.label}
                  </Link>
                );
              })}
            </div>
          </div>
        )}
      </header>

      <FdeDemoBar />

      <main className="mx-auto w-full max-w-[1440px] flex-1 px-4 py-6 sm:px-6 lg:px-8">
        {children}
      </main>
    </div>
  );
}
