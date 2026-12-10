import { ImageResponse } from "next/og";

// Image d'aperçu affichée quand le lien est partagé (WhatsApp, LinkedIn, Facebook).
export const alt = "Jaar Jaarou Pro : les offres d'emploi qui te correspondent, CV et lettre adaptés";
export const size = { width: 1200, height: 630 };
export const contentType = "image/png";

export default function OpengraphImage() {
  return new ImageResponse(
    (
      <div
        style={{
          width: "100%",
          height: "100%",
          display: "flex",
          flexDirection: "column",
          justifyContent: "center",
          padding: 80,
          background: "#137558",
          color: "#ffffff",
        }}
      >
        <div style={{ fontSize: 40, opacity: 0.85 }}>Jaar Jaarou Pro</div>
        <div style={{ fontSize: 68, fontWeight: 700, lineHeight: 1.1, marginTop: 24 }}>
          Moins de candidatures envoyées, plus d&apos;entretiens décrochés.
        </div>
        <div style={{ fontSize: 32, marginTop: 32, color: "#c9f3e4" }}>
          Offres classées selon ton parcours · CV et lettre adaptés · Entretien préparé
        </div>
      </div>
    ),
    size,
  );
}
