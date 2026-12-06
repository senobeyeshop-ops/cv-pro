import type { Metadata, Viewport } from "next";
import localFont from "next/font/local";
import { WebVitals } from "@/components/WebVitals";
import { ThirdPartyScripts } from "@/components/ThirdPartyScripts";
import "./globals.css";

// Perf 29 : police auto-hébergée, 2 graisses seulement, en WOFF2 (préchargée, sans requête vers Google)
const inter = localFont({
  src: [
    { path: "../fonts/inter-latin-400-normal.woff2", weight: "400", style: "normal" },
    { path: "../fonts/inter-latin-600-normal.woff2", weight: "600", style: "normal" },
  ],
  variable: "--font-inter",
  display: "swap",
});

export const metadata: Metadata = {
  title: {
    default: "Jaar Jaarou Pro — ton prochain poste, candidature par candidature",
    template: "%s · Jaar Jaarou Pro",
  },
  applicationName: "Jaar Jaarou Pro",
  description: "Les offres où tu as une vraie chance, un CV et une lettre adaptés à chacune, et la préparation à l'entretien.",
  metadataBase: new URL(process.env.NEXT_PUBLIC_SITE_URL ?? "http://localhost:3000"),
};

export const viewport: Viewport = { width: "device-width", initialScale: 1, themeColor: "#137558" };

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="fr" className={inter.variable}>
      <body>
        {children}
        <WebVitals />
        <ThirdPartyScripts />
      </body>
    </html>
  );
}
