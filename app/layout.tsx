import { Install } from "@/components/Install";
import { site, indexable } from "@/lib/site";
import { T } from "@/components/Language";
import type { Metadata, Viewport } from "next";
import "@fontsource-variable/plus-jakarta-sans";
import "./globals.css";
import { MarketProvider } from "@/components/Market";
import { SiteHeader } from "@/components/SiteHeader";
import { LanguageProvider, Switch } from "@/components/Language";
import Link from "next/link";
export const dynamic = "force-dynamic";
export const viewport: Viewport = { themeColor: "#0e5a66" };
export const metadata: Metadata = {
  metadataBase: new URL(site),
  robots: { index: indexable, follow: indexable },
  openGraph: {
    title: "SwapIt Uganda",
    description: "Swap goods close to home.",
    images: [
      {
        url: "/swapit-share.png",
        width: 1200,
        height: 630,
        alt: "SwapIt Uganda",
      },
    ],
  },
  icons: { apple: "/swapit-apple.png" },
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
        <LanguageProvider>
          <MarketProvider demo={process.env.NEXT_PUBLIC_SWAPIT_DEMO === "1"}>
            <SiteHeader />
            <main className="wrap">{children}</main>
            <footer>
              <div className="wrap">
                <span>
                  <T>
                    SwapIt Uganda · Meet in public and inspect both items before
                    trading.
                  </T>
                </span>
                <Switch />
                <Install />
                <Link href="/privacy">
                  <T>Privacy & safety</T>
                </Link>
              </div>
            </footer>
          </MarketProvider>
        </LanguageProvider>
      </body>
    </html>
  );
}
