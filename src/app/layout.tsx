import type { Metadata, Viewport } from "next";
import "./globals.css";
import { PreferencesProvider } from "@/components/providers/PreferencesProvider";
import { GameProvider } from "@/components/providers/GameProvider";
import { HearthBackdrop } from "@/components/layout/HearthBackdrop";

const THEME_INIT_SCRIPT = `(function(){try{var t=localStorage.getItem("eudaimonia_theme");var r=t==="light"?"light":t==="system"?(window.matchMedia("(prefers-color-scheme: light)").matches?"light":"dark"):"dark";var el=document.documentElement;el.dataset.theme=r;el.style.colorScheme=r;var l=localStorage.getItem("eudaimonia_lang");if(l==="en"||l==="vi"){el.lang=l;}}catch(e){}})();`;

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
  themeColor: "#141210",
  width: "device-width",
  initialScale: 1,
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en" suppressHydrationWarning>
      <head>
        <link rel="preconnect" href="https://fonts.googleapis.com" />
        <link rel="preconnect" href="https://fonts.gstatic.com" crossOrigin="anonymous" />
        <link
          href="https://fonts.googleapis.com/css2?family=Cormorant+Garamond:ital,wght@0,400;0,500;0,600;0,700;1,400;1,600&family=JetBrains+Mono:wght@400;500;600&family=Plus+Jakarta+Sans:wght@400;500;600;700&display=swap"
          rel="stylesheet"
        />
        <script dangerouslySetInnerHTML={{ __html: THEME_INIT_SCRIPT }} />
      </head>
      <body className="font-sans antialiased text-parchment selection:bg-amber-lantern/25 selection:text-parchment">
        <PreferencesProvider>
          <HearthBackdrop />
          <GameProvider>{children}</GameProvider>
        </PreferencesProvider>
      </body>
    </html>
  );
}
