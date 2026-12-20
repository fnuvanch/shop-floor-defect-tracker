import type { Metadata } from "next";
import "./globals.css";
import { AppShell } from "@/components/AppShell";

export const metadata: Metadata = {
  title: "QA-102 | Quality Command Center & CoQ Analytics",
  description:
    "Mobile-first shop floor defect logging, automated severity scoring with Twilio SMS escalation, MRB disposition costing, and Executive Cost of Quality (CoQ) P&L Dashboard.",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en">
      <body className="min-h-screen bg-slate-50 text-slate-900">
        <AppShell>{children}</AppShell>
      </body>
    </html>
  );
}
