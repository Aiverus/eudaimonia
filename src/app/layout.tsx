import type { Metadata, Viewport } from "next";
import "./globals.css";
import { GameProvider } from "@/components/providers/GameProvider";

export const metadata: Metadata = {
  title: "Eudaimonia — Personal Growth RPG",
  description:
    "Turn your 5-year vision into a character build, forge discipline under strict Midnight Judgment, and chronicle your growth.",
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
  themeColor: "#13100e",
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
          href="https://fonts.googleapis.com/css2?family=Cinzel:wght@500;600;700&family=JetBrains+Mono:wght@400;500;600&family=Plus+Jakarta+Sans:wght@400;500;600;700&display=swap"
          rel="stylesheet"
        />
      </head>
      <body className="font-sans antialiased text-parchment selection:bg-amber-lantern/30 selection:text-parchment">
        <div className="tavern-backdrop" aria-hidden="true" />
        <div className="tavern-vignette" aria-hidden="true" />
        <GameProvider>{children}</GameProvider>
      </body>
    </html>
  );
}
