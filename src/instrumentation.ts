import { registerOTel } from "@vercel/otel";

/**
 * Perf 18 : traces OpenTelemetry. Chaque requête et chaque fetch (Supabase, IA, PayTech, Adzuna)
 * devient un « span » avec sa durée. Pour les voir, renseigne OTEL_EXPORTER_OTLP_ENDPOINT
 * (+ OTEL_EXPORTER_OTLP_HEADERS) vers Grafana Cloud, Honeycomb, Axiom… (offres gratuites).
 */
export function register() {
  registerOTel({ serviceName: "cvmove-clone" });
}
