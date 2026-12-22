import type { Metadata } from "next";
import "@fontsource-variable/plus-jakarta-sans";
import "./globals.css";
import { MarketProvider } from "@/components/Market";
import { SiteHeader } from "@/components/SiteHeader";
import Link from "next/link";
export const dynamic = "force-dynamic";
export const metadata: Metadata = {
  title: "SwapIt — Swap goods in Uganda",
  description:
    "Find people nearby to trade phones, fashion, furniture and more. Browse open swaps across Uganda.",
};
export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html lang="en">
      <body>
        <MarketProvider demo={process.env.NEXT_PUBLIC_SWAPIT_DEMO === "1"}>
          <SiteHeader />
          <main className="wrap">{children}</main>
          <footer>
            <div className="wrap">
              <span>
                SwapIt Uganda · Meet in public and inspect both items before
                trading.
              </span>
              <Link href="/privacy">Privacy & safety</Link>
            </div>
          </footer>
        </MarketProvider>
      </body>
    </html>
  );
}
