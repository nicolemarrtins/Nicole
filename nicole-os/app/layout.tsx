import type { Metadata, Viewport } from "next";
import { Fraunces, DM_Sans } from "next/font/google";
import "./globals.css";
import { BottomNav } from "@/components/BottomNav";
import { CaptureProvider } from "@/components/CaptureProvider";
import { ClientBoot } from "@/components/ClientBoot";
import { OfflineBanner } from "@/components/AppStatus";

const fraunces = Fraunces({ subsets: ["latin"], variable: "--font-fraunces", axes: ["opsz", "SOFT"] });
const dmSans = DM_Sans({ subsets: ["latin"], variable: "--font-dm-sans" });

export const metadata: Metadata = {
  title: "Nicole OS",
  description: "One place that remembers my life for me.",
  manifest: "/manifest.webmanifest",
  appleWebApp: { capable: true, title: "Nicole OS", statusBarStyle: "default" },
  icons: { icon: "/icons/icon-192.png", apple: "/apple-touch-icon.png" },
  formatDetection: { telephone: false },
};

export const viewport: Viewport = {
  themeColor: "#faf6f0",
  width: "device-width",
  initialScale: 1,
  viewportFit: "cover",
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" className={`${fraunces.variable} ${dmSans.variable}`}>
      <body className="min-h-dvh antialiased">
        <a href="#content" className="skip-link">Skip to content</a>
        <OfflineBanner />
        <CaptureProvider>
          <div id="content" tabIndex={-1} className="mx-auto w-full max-w-2xl px-5 pt-safe pb-nav outline-none">{children}</div>
          <BottomNav />
        </CaptureProvider>
        <ClientBoot />
      </body>
    </html>
  );
}
