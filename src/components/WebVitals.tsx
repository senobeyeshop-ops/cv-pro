"use client";
import { useReportWebVitals } from "next/web-vitals";

/** Perf 30 : envoie les Core Web Vitals réels (LCP, INP, CLS…) sans bloquer la page (sendBeacon). */
export function WebVitals() {
  useReportWebVitals((m) => {
    if (!["LCP", "INP", "CLS", "FCP", "TTFB"].includes(m.name)) return;
    const conn = (navigator as Navigator & { connection?: { effectiveType?: string } }).connection?.effectiveType;
    const body = JSON.stringify({ name: m.name, value: m.value, rating: m.rating, path: location.pathname, connection: conn });
    if (!navigator.sendBeacon?.("/api/vitals", new Blob([body], { type: "application/json" }))) {
      fetch("/api/vitals", { method: "POST", body, keepalive: true, headers: { "Content-Type": "application/json" } }).catch(() => {});
    }
  });
  return null;
}
