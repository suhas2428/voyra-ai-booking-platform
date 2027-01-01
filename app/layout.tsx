import type { Metadata, Viewport } from "next";
import { MotionConfig } from "motion/react";
import type { ReactNode } from "react";
import { SiteFooter } from "@/components/layout/site-footer";
import { SiteHeader } from "@/components/layout/site-header";
import { StoreHydrator } from "@/components/layout/store-hydrator";
import { VoyraDock } from "@/components/voyra/voyra-dock";
import { geminiSettings } from "@/lib/env";
import { getCurrentUser } from "@/lib/services/session";
import { anekLatin, anekTamil } from "./fonts";
import "./globals.css";

export const metadata: Metadata = {
  title: { default: "VOYRA: buses, movies and bikes", template: "%s | VOYRA" },
  description: "Book demo bus tickets, movie tickets and bike rides across South India.",
};
export const viewport: Viewport = { themeColor: "#0b1f24", width: "device-width", initialScale: 1 };

export default async function RootLayout({ children }: { children: ReactNode }) {
  const user = await getCurrentUser();
  return (
    <html lang="en-IN" className={`${anekLatin.variable} ${anekTamil.variable}`}>
      <body className="flex flex-col font-sans antialiased">
        <a href="#main" className="sr-only z-50 rounded-control bg-amber px-4 py-2 font-bold text-ink focus:not-sr-only focus:fixed focus:left-4 focus:top-3">Skip to content</a>
        <StoreHydrator />
        <SiteHeader user={user} />
        <MotionConfig reducedMotion="user">
          <main id="main" className="flex-1">{children}</main>
        </MotionConfig>
        <SiteFooter />
        <VoyraDock isLoggedIn={user !== null} isLive={geminiSettings() !== null} />
      </body>
    </html>
  );
}
