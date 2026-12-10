import type { MetadataRoute } from "next";
import { SITE_URL } from "@/lib/site";

// Pages publiques à indexer. Les pages de connexion et l'espace /app restent hors du sitemap.
export default function sitemap(): MetadataRoute.Sitemap {
  return [
    { url: `${SITE_URL}/`, changeFrequency: "weekly", priority: 1 },
    { url: `${SITE_URL}/lettre-de-motivation`, changeFrequency: "monthly", priority: 0.8 },
    { url: `${SITE_URL}/confidentialite`, changeFrequency: "yearly", priority: 0.2 },
  ];
}
