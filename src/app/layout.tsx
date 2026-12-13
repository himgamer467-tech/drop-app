import type { Metadata, Viewport } from "next";
import "@fontsource-variable/manrope";
import "./globals.css";
import { BottomNav } from "@/components/layout/bottom-nav";
import { Header } from "@/components/layout/header";

export const metadata: Metadata = {
  title: { default: "Drop App", template: "%s · Drop App" },
  description: "Everything Web3. One Drop. A Sui Testnet super app.",
  icons: { icon: "/icon.svg" },
};

export const viewport: Viewport = { width: "device-width", initialScale: 1, viewportFit: "cover" };

// Runs before paint so a saved dark theme does not flash light.
const themeScript = `try{if(localStorage.getItem("drop-theme")==="dark")document.documentElement.classList.add("dark");var r=new URLSearchParams(location.search).get("ref");if(/^[a-f0-9]{10}$/.test(r||""))localStorage.setItem("drop-ref",r)}catch(e){}`;

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" suppressHydrationWarning>
      <head>
        <script dangerouslySetInnerHTML={{ __html: themeScript }} />
      </head>
      <body className="min-h-screen font-sans antialiased">
          <Header />
          <main className="mx-auto max-w-2xl px-4 pt-4 pb-32">{children}</main>
          <BottomNav />
      </body>
    </html>
  );
}
