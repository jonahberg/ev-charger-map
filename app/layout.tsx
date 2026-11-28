import type { Metadata, Viewport } from "next";
import { Doto, Geist, Geist_Mono } from "next/font/google";
import { AgentBridge } from "@/components/agent-bridge";
import { Sidebar } from "@/components/shell/sidebar";
import { SiteFooter } from "@/components/site-footer";
import { ThemePreferences } from "@/components/theme/theme-preferences";
import { SITE } from "@/lib/site";
import "./globals.css";

const geistSans = Geist({ subsets: ["latin"], variable: "--font-geist-sans", display: "swap" });
const geistMono = Geist_Mono({ subsets: ["latin"], variable: "--font-geist-mono", display: "swap" });
/* Doto is a dot-matrix face. It is used only for large figures, never for sentences. */
const doto = Doto({ subsets: ["latin"], weight: ["900"], variable: "--font-doto", display: "swap" });

export const metadata: Metadata = {
  metadataBase: new URL(SITE.url),
  title: { default: `${SITE.name}: ${SITE.tagline}`, template: `%s | ${SITE.name}` },
  description: SITE.description,
};

export const viewport: Viewport = { themeColor: "#0a0a0a", colorScheme: "dark" };

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html
      lang="en"
      className={`${geistSans.variable} ${geistMono.variable} ${doto.variable}`}
      suppressHydrationWarning
    >
      <body className="bg-paper text-ink antialiased">
        <ThemePreferences>
          <a
            href="#main"
            className="sr-only focus:not-sr-only focus:absolute focus:top-2 focus:left-2 focus:z-50 focus:bg-sign focus:px-3 focus:py-2 focus:text-on-sign"
          >
            Skip to content
          </a>
          <div className="lg:grid lg:min-h-dvh lg:grid-cols-[15rem_minmax(0,1fr)]">
            <Sidebar />
            <div className="flex min-w-0 flex-col">
              <main id="main" className="flex-1">
                {children}
              </main>
              <SiteFooter />
            </div>
          </div>
          <AgentBridge />
        </ThemePreferences>
      </body>
    </html>
  );
}
