import type { Metadata, Viewport } from "next";
import localFont from "next/font/local";
import { WebVitals } from "@/components/WebVitals";
import { ThirdPartyScripts } from "@/components/ThirdPartyScripts";
import { SITE_URL, SITE_NAME } from "@/lib/site";
import { JaarAssistant } from "@/components/JaarAssistant";
import { PLANS, PRO_OFFERS, TEMPLATE_OFFERS } from "@/lib/plans";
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

const DESCRIPTION =
  "Chaque jour, les offres d'emploi au Sénégal et en zone UEMOA classées selon ton parcours, avec CV et lettre adaptés et préparation à l'entretien.";

export const metadata: Metadata = {
  title: {
    default: "Jaar Jaarou Pro : trouver un emploi au Sénégal plus vite",
    template: "%s · Jaar Jaarou Pro",
  },
  applicationName: SITE_NAME,
  description: DESCRIPTION,
  // Toutes les URL relatives (canonical, Open Graph) sont résolues sur l'adresse publique du site.
  metadataBase: new URL(SITE_URL),
  openGraph: {
    type: "website",
    siteName: SITE_NAME,
    locale: "fr_SN",
    // Pas de titre ici : chaque page partage son propre <title> (repris par WhatsApp, LinkedIn…).
  },
  twitter: { card: "summary_large_image" },
};

export const viewport: Viewport = { width: "device-width", initialScale: 1, themeColor: "#137558" };

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="fr" className={inter.variable}>
      <body>
        {children}
        <WebVitals />
        <ThirdPartyScripts />
        {/* JAAR-JAAROU PRO — Assistant V3 : prix lus dans src/lib/plans.ts */}
        <JaarAssistant
          prices={{
            month: PRO_OFFERS.month.priceXof,
            quarter: PRO_OFFERS.quarter.priceXof,
            semester: PRO_OFFERS.semester.priceXof,
            year: PRO_OFFERS.year.priceXof,
            templateSingle: TEMPLATE_OFFERS.single.priceXof,
            templatePack: TEMPLATE_OFFERS.pack.priceXof,
            freeApplications: PLANS.free.applicationsPerMonth,
          }}
        />
      </body>
    </html>
  );
}
