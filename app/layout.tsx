import type { Metadata } from "next";
import "./globals.css";
import { SiteHeader } from "@/components/SiteHeader";

export const metadata: Metadata = {
  title: "SwapIt — Swap goods in Uganda",
  description:
    "Swap goods of similar value without money. Built for safe, face-to-face trades in Uganda.",
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html lang="en">
      <body className="flex min-h-screen flex-col bg-page font-sans text-ink antialiased">
        <SiteHeader />

        <main className="mx-auto w-full max-w-2xl flex-1 px-4 py-5">
          {children}
        </main>

        <footer className="border-t border-line bg-surface">
          <div className="mx-auto max-w-2xl px-4 py-4 text-center text-xs text-muted">
            SwapIt connects people and does not guarantee swaps. Inspect before
            you swap.
          </div>
        </footer>
      </body>
    </html>
  );
}
