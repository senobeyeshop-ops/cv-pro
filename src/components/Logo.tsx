// Logo Jaar Jaarou Pro : « le pro en marche, CV en main » (SVG en ligne, aucune requête réseau).

type Tone = "light" | "dark";

export function LogoMark({ size = 40, tone = "light" }: { size?: number; tone?: Tone }) {
  const deep = tone === "dark" ? "#FFFFFF" : "#137558";
  const sheet = tone === "dark" ? "#0B2A22" : "#FFFFFF";
  return (
    <svg
      width={size * (130 / 120)}
      height={size}
      viewBox="0 0 130 120"
      aria-hidden="true"
      focusable="false"
    >
      <path d="M6 112 Q 60 106 124 72" fill="none" stroke="#20C997" strokeWidth="4" strokeLinecap="round" opacity="0.4" />
      <circle cx="58" cy="20" r="11" fill="#20C997" />
      <path d="M54 38 C 48 56, 42 72, 26 98" fill="none" stroke="#20C997" strokeWidth="12" strokeLinecap="round" />
      <path d="M46 52 C 36 50, 28 56, 18 50" fill="none" stroke={deep} strokeWidth="7" strokeLinecap="round" />
      <path d="M44 72 C 58 78, 66 90, 78 98" fill="none" stroke={deep} strokeWidth="9" strokeLinecap="round" />
      <path d="M48 50 C 62 46, 74 46, 87 41" fill="none" stroke={deep} strokeWidth="8" strokeLinecap="round" />
      <g transform="rotate(-12 102 34)">
        <rect x="86" y="12" width="32" height="42" rx="5" fill={sheet} stroke={deep} strokeWidth="4" />
        <circle cx="96" cy="24" r="4.5" fill="#20C997" />
        <path d="M104 21 H112 M104 27 H110 M92 35 H112 M92 41 H112 M92 47 H106" stroke={deep} strokeWidth="3" strokeLinecap="round" />
      </g>
    </svg>
  );
}

export function Logo({
  size = 36,
  tone = "light",
  tagline = false,
  stacked = false,
}: {
  size?: number;
  tone?: Tone;
  tagline?: boolean;
  stacked?: boolean;
}) {
  const text = tone === "dark" ? "#FFFFFF" : "#0F3D2E";
  const fontSize = Math.round(size * 0.62);
  return (
    <span
      className="logo"
      style={{
        display: "inline-flex",
        flexDirection: stacked ? "column" : "row",
        alignItems: "center",
        gap: stacked ? 8 : Math.round(size * 0.3),
      }}
    >
      <LogoMark size={size} tone={tone} />
      <span style={{ display: "flex", flexDirection: "column", alignItems: stacked ? "center" : "flex-start", lineHeight: 1.1 }}>
        <span style={{ display: "inline-flex", alignItems: "center", gap: 6 }}>
          <span style={{ fontSize, fontWeight: 600, letterSpacing: "-0.02em", color: text }}>Jaar Jaarou</span>
          <span
            style={{
              fontSize: Math.round(fontSize * 0.5),
              fontWeight: 600,
              padding: "2px 6px",
              borderRadius: 6,
              background: tone === "dark" ? "#20C997" : "#137558",
              color: tone === "dark" ? "#0B2A22" : "#FFFFFF",
            }}
          >
            PRO
          </span>
        </span>
        {tagline && (
          <span style={{ fontSize: Math.round(fontSize * 0.5), color: tone === "dark" ? "#B9E8D8" : "#35594C" }}>
            Le parcours du pro
          </span>
        )}
      </span>
    </span>
  );
}
