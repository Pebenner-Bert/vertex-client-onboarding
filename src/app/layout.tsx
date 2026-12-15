import type { Metadata } from "next";
import "./globals.css";
import { DemoBanner } from "@/components/DemoBanner";
import { SiteFooter } from "@/components/SiteFooter";

export const metadata: Metadata = {
  title: "Vertex Client Onboarding",
  description: "Demo onboarding site for Vertex Planning Partners (example data only)"
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <body className="min-h-screen flex flex-col">
        <DemoBanner />
        <header className="bg-white border-b border-slate-200">
          <div className="max-w-5xl mx-auto px-4 py-3 flex items-center justify-between">
            <a href="/" className="flex items-center gap-3">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src="/logo-placeholder.svg" alt="Vertex Planning Partners" className="h-9 w-auto" />
            </a>
            <a
              href="/staff"
              className="text-sm font-medium text-brand-primary underline hover:opacity-80"
            >
              Staff View
            </a>
          </div>
        </header>
        <main className="flex-1">{children}</main>
        <SiteFooter />
      </body>
    </html>
  );
}
