import type { Metadata, Viewport } from "next";
import "./globals.css";
import { GameProvider } from "@/components/providers/GameProvider";

export const metadata: Metadata = {
  title: "Eudaimonia — Build Your 5-Year Self",
  description:
    "Turn your 5-year vision into a calm daily system. Gamify the process, spot your habit patterns, and watch your future compound.",
  manifest: "/manifest.webmanifest",
  icons: {
    icon: [
      { url: "/icons/icon-32.png", sizes: "32x32", type: "image/png" },
      { url: "/icons/icon-64.png", sizes: "64x64", type: "image/png" },
    ],
    apple: [{ url: "/icons/icon-180.png", sizes: "180x180", type: "image/png" }],
  },
};

export const viewport: Viewport = {
  themeColor: "#0f0d0b",
  width: "device-width",
  initialScale: 1,
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en">
      <head>
        <link rel="preconnect" href="https://fonts.googleapis.com" />
        <link rel="preconnect" href="https://fonts.gstatic.com" crossOrigin="anonymous" />
        <link
          href="https://fonts.googleapis.com/css2?family=Cormorant+Garamond:ital,wght@0,400;0,500;0,600;0,700;1,400;1,600&family=JetBrains+Mono:wght@400;500;600&family=Plus+Jakarta+Sans:wght@400;500;600;700&display=swap"
          rel="stylesheet"
        />
      </head>
      <body className="font-sans antialiased text-parchment selection:bg-amber-lantern/25 selection:text-parchment">
        <div className="tavern-backdrop" aria-hidden="true" />
        <div className="tavern-vignette" aria-hidden="true" />
        <GameProvider>{children}</GameProvider>
      </body>
    </html>
  );
}
