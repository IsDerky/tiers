import type { Metadata, Viewport } from "next";
import { Inter } from "next/font/google";
import "./globals.css";

const inter = Inter({ subsets: ["latin"], variable: "--fuente" });

export const metadata: Metadata = {
  title: "Tiers · ¿A qué jugamos?",
  description: "Elige juegos de Steam, mira sus tráileres y ordénalos en una tier list.",
  metadataBase: new URL("https://tier.derkyu.com"),
};

export const viewport: Viewport = { themeColor: "#09090b" };

export default function Layout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="es" className={inter.variable}>
      <body>{children}</body>
    </html>
  );
}
