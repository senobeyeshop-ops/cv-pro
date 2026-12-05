import type { CSSProperties, ReactNode } from "react";
import { initials, period, type CvData, type TemplateId } from "@/lib/cv-model";

/**
 * Les 8 modèles de CV, au format A4 (794 × 1123 px à 96 ppp).
 * Polices système uniquement : rien à charger, rien à autoriser dans la CSP.
 */
type P = { cv: CvData; accent: string };

const SANS = "'Segoe UI', Roboto, 'Helvetica Neue', Arial, sans-serif";
const SERIF = "Georgia, 'Times New Roman', serif";
const PAGE: CSSProperties = {
  width: 794,
  minHeight: 1123,
  boxSizing: "border-box",
  background: "#fff",
  color: "#1d1d1f",
  fontFamily: SANS,
  fontSize: 13,
  lineHeight: 1.5,
  overflowWrap: "anywhere",
};
const UL: CSSProperties = { margin: "2px 0 0", paddingLeft: 18 };
const has = (x: unknown[] | string) =>
  Array.isArray(x) ? x.length > 0 : Boolean(x);
const contactLine = (cv: CvData) =>
  [
    cv.contact.ville,
    cv.contact.telephone,
    cv.contact.email,
    cv.contact.lien,
  ].filter(Boolean);
const langs = (cv: CvData) =>
  cv.langues.map((l) => (l.niveau ? `${l.langue} (${l.niveau})` : l.langue));

function Points({ points }: { points: string[] }) {
  if (!points.length) return null;
  return (
    <ul style={UL}>
      {points.map((p, i) => (
        <li key={i}>{p}</li>
      ))}
    </ul>
  );
}

/* 1 · Sobre ATS ------------------------------------------------------------------ */
function Ats({ cv, accent }: P) {
  const H = (children: ReactNode) => (
    <h2
      style={{
        margin: 0,
        fontSize: 13,
        fontWeight: 700,
        textTransform: "uppercase",
        letterSpacing: 1,
        color: accent,
        borderBottom: `1.5px solid ${accent}`,
        paddingBottom: 4,
      }}
    >
      {children}
    </h2>
  );
  return (
    <div
      style={{
        ...PAGE,
        padding: "56px 64px",
        display: "flex",
        flexDirection: "column",
        gap: 18,
      }}
    >
      <header>
        <h1 style={{ margin: 0, fontSize: 30 }}>{cv.nom}</h1>
        <div style={{ fontSize: 16, fontWeight: 600, color: accent }}>
          {cv.titre}
        </div>
        <div style={{ color: "#444" }}>{contactLine(cv).join(" · ")}</div>
      </header>
      {has(cv.profil) && (
        <section>
          {H(<>Profil</>)}
          <p style={{ margin: "6px 0 0" }}>{cv.profil}</p>
        </section>
      )}
      {has(cv.experiences) && (
        <section style={{ display: "flex", flexDirection: "column", gap: 10 }}>
          {H(<>Expérience professionnelle</>)}
          {cv.experiences.map((e, i) => (
            <div key={i}>
              <div
                style={{
                  display: "flex",
                  justifyContent: "space-between",
                  gap: 12,
                }}
              >
                <strong>
                  {[e.poste, e.entreprise].filter(Boolean).join(" — ")}
                  {e.lieu ? `, ${e.lieu}` : ""}
                </strong>
                <span style={{ color: "#555", whiteSpace: "nowrap" }}>
                  {period(e)}
                </span>
              </div>
              <Points points={e.points} />
            </div>
          ))}
        </section>
      )}
      {has(cv.formations) && (
        <section style={{ display: "flex", flexDirection: "column", gap: 6 }}>
          {H(<>Formation</>)}
          {cv.formations.map((f, i) => (
            <div
              key={i}
              style={{
                display: "flex",
                justifyContent: "space-between",
                gap: 12,
              }}
            >
              <span>
                <strong>{f.diplome}</strong>
                {f.etablissement ? ` — ${f.etablissement}` : ""}
              </span>
              <span style={{ color: "#555" }}>{f.annee}</span>
            </div>
          ))}
        </section>
      )}
      {(has(cv.competences) || has(cv.logiciels)) && (
        <section style={{ display: "flex", flexDirection: "column", gap: 4 }}>
          {H(<>Compétences</>)}
          {has(cv.competences) && (
            <p style={{ margin: 0 }}>
              <strong>Métier : </strong>
              {cv.competences.join(", ")}
            </p>
          )}
          {has(cv.logiciels) && (
            <p style={{ margin: 0 }}>
              <strong>Logiciels : </strong>
              {cv.logiciels.join(", ")}
            </p>
          )}
        </section>
      )}
      {has(cv.langues) && (
        <section>
          {H(<>Langues</>)}
          <p style={{ margin: "6px 0 0" }}>{langs(cv).join(" · ")}</p>
        </section>
      )}
      {has(cv.extras) && (
        <section>
          {H(<>Divers</>)}
          <Points points={cv.extras} />
        </section>
      )}
    </div>
  );
}

/* 2 · Classique ------------------------------------------------------------------- */
function Classique({ cv, accent }: P) {
  const H = (children: ReactNode) => (
    <h2
      style={{
        margin: 0,
        fontFamily: SERIF,
        fontSize: 15,
        fontWeight: 700,
        letterSpacing: 2,
        textTransform: "uppercase",
        textAlign: "center",
        color: accent,
      }}
    >
      {children}
    </h2>
  );
  const rule = (
    <div style={{ height: 1, background: "#cfcfcf", margin: "2px 0 8px" }} />
  );
  return (
    <div
      style={{
        ...PAGE,
        fontFamily: SERIF,
        padding: "60px 72px",
        display: "flex",
        flexDirection: "column",
        gap: 18,
      }}
    >
      <header style={{ textAlign: "center" }}>
        <h1
          style={{
            margin: 0,
            fontSize: 32,
            fontWeight: 400,
            letterSpacing: 3,
            textTransform: "uppercase",
            color: accent,
          }}
        >
          {cv.nom}
        </h1>
        <div style={{ fontSize: 15, fontStyle: "italic", marginTop: 4 }}>
          {cv.titre}
        </div>
        <div
          style={{
            fontFamily: SANS,
            fontSize: 12,
            color: "#555",
            marginTop: 6,
          }}
        >
          {contactLine(cv).join("  |  ")}
        </div>
      </header>
      {has(cv.profil) && (
        <section>
          {H(<>Profil</>)}
          {rule}
          <p style={{ margin: 0, textAlign: "justify" }}>{cv.profil}</p>
        </section>
      )}
      {has(cv.experiences) && (
        <section>
          {H(<>Expérience</>)}
          {rule}
          <div style={{ display: "flex", flexDirection: "column", gap: 10 }}>
            {cv.experiences.map((e, i) => (
              <div key={i}>
                <div
                  style={{
                    display: "flex",
                    justifyContent: "space-between",
                    gap: 12,
                  }}
                >
                  <strong>{e.poste}</strong>
                  <span style={{ fontStyle: "italic", color: "#555" }}>
                    {period(e)}
                  </span>
                </div>
                <div style={{ fontStyle: "italic" }}>
                  {[e.entreprise, e.lieu].filter(Boolean).join(", ")}
                </div>
                <Points points={e.points} />
              </div>
            ))}
          </div>
        </section>
      )}
      {has(cv.formations) && (
        <section>
          {H(<>Formation</>)}
          {rule}
          {cv.formations.map((f, i) => (
            <div
              key={i}
              style={{
                display: "flex",
                justifyContent: "space-between",
                gap: 12,
              }}
            >
              <span>
                <strong>{f.diplome}</strong>
                {f.etablissement ? `, ${f.etablissement}` : ""}
              </span>
              <span>{f.annee}</span>
            </div>
          ))}
        </section>
      )}
      {(has(cv.competences) || has(cv.logiciels) || has(cv.langues)) && (
        <section>
          {H(<>Compétences &amp; langues</>)}
          {rule}
          {has(cv.competences) && (
            <p style={{ margin: 0 }}>{cv.competences.join(" · ")}</p>
          )}
          {has(cv.logiciels) && (
            <p style={{ margin: "4px 0 0" }}>
              <em>Logiciels :</em> {cv.logiciels.join(", ")}
            </p>
          )}
          {has(cv.langues) && (
            <p style={{ margin: "4px 0 0" }}>
              <em>Langues :</em> {langs(cv).join(", ")}
            </p>
          )}
        </section>
      )}
      {has(cv.extras) && (
        <section>
          {H(<>Divers</>)}
          {rule}
          <Points points={cv.extras} />
        </section>
      )}
    </div>
  );
}

/* 3 · Banque & Finance -------------------------------------------------------------- */
function Finance({ cv, accent }: P) {
  const gold = "#C9A24D";
  const SideH = (children: ReactNode) => (
    <h2
      style={{
        margin: 0,
        fontFamily: SERIF,
        fontSize: 13,
        color: gold,
        letterSpacing: 1,
        textTransform: "uppercase",
      }}
    >
      {children}
    </h2>
  );
  const MainH = (children: ReactNode) => (
    <h2 style={{ margin: 0, fontFamily: SERIF, fontSize: 17, color: accent }}>
      {children}
    </h2>
  );
  return (
    <div style={{ ...PAGE, display: "flex" }}>
      <aside
        style={{
          width: 245,
          flexShrink: 0,
          boxSizing: "border-box",
          background: accent,
          color: "#e8edf2",
          padding: "48px 26px",
          display: "flex",
          flexDirection: "column",
          gap: 24,
        }}
      >
        <div
          style={{
            width: 112,
            height: 112,
            borderRadius: "50%",
            border: `3px solid ${gold}`,
            background: "rgba(255,255,255,.12)",
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
            fontFamily: SERIF,
            fontSize: 38,
            color: "#fff",
            alignSelf: "center",
          }}
        >
          {initials(cv.nom)}
        </div>
        <section style={{ display: "flex", flexDirection: "column", gap: 4 }}>
          {SideH(<>Contact</>)}
          {contactLine(cv).map((c, i) => (
            <div key={i}>{c}</div>
          ))}
        </section>
        {has(cv.competences) && (
          <section style={{ display: "flex", flexDirection: "column", gap: 4 }}>
            {SideH(<>Expertise</>)}
            {cv.competences.map((c, i) => (
              <div key={i}>{c}</div>
            ))}
          </section>
        )}
        {has(cv.logiciels) && (
          <section style={{ display: "flex", flexDirection: "column", gap: 4 }}>
            {SideH(<>Logiciels</>)}
            {cv.logiciels.map((c, i) => (
              <div key={i}>{c}</div>
            ))}
          </section>
        )}
        {has(cv.langues) && (
          <section style={{ display: "flex", flexDirection: "column", gap: 4 }}>
            {SideH(<>Langues</>)}
            {langs(cv).map((c, i) => (
              <div key={i}>{c}</div>
            ))}
          </section>
        )}
      </aside>
      <main
        style={{
          flex: 1,
          padding: "50px 42px",
          display: "flex",
          flexDirection: "column",
          gap: 20,
        }}
      >
        <header
          style={{ borderBottom: `2px solid ${gold}`, paddingBottom: 14 }}
        >
          <h1
            style={{
              margin: 0,
              fontFamily: SERIF,
              fontSize: 32,
              color: accent,
            }}
          >
            {cv.nom}
          </h1>
          <div
            style={{
              fontSize: 14,
              fontWeight: 600,
              letterSpacing: 0.5,
              color: "#5b4a2a",
              textTransform: "uppercase",
            }}
          >
            {cv.titre}
          </div>
        </header>
        {has(cv.profil) && (
          <section>
            {MainH(<>Profil</>)}
            <p style={{ margin: "4px 0 0" }}>{cv.profil}</p>
          </section>
        )}
        {has(cv.experiences) && (
          <section
            style={{ display: "flex", flexDirection: "column", gap: 10 }}
          >
            {MainH(<>Expérience</>)}
            {cv.experiences.map((e, i) => (
              <div key={i}>
                <div style={{ fontWeight: 600 }}>{e.poste}</div>
                <div style={{ color: "#5b4a2a" }}>
                  {[e.entreprise, e.lieu, period(e)]
                    .filter(Boolean)
                    .join(" · ")}
                </div>
                <Points points={e.points} />
              </div>
            ))}
          </section>
        )}
        {has(cv.formations) && (
          <section style={{ display: "flex", flexDirection: "column", gap: 6 }}>
            {MainH(<>Formation</>)}
            {cv.formations.map((f, i) => (
              <div key={i}>
                <strong>{f.diplome}</strong>
                <br />
                <span style={{ color: "#5b4a2a" }}>
                  {[f.etablissement, f.annee].filter(Boolean).join(" · ")}
                </span>
              </div>
            ))}
          </section>
        )}
        {has(cv.extras) && (
          <section>
            {MainH(<>Divers</>)}
            <Points points={cv.extras} />
          </section>
        )}
      </main>
    </div>
  );
}

/* 4 · ONG & Institutions --------------------------------------------------------- */
function Ong({ cv, accent }: P) {
  const H = (children: ReactNode) => (
    <h2
      style={{
        margin: 0,
        fontSize: 15,
        fontWeight: 700,
        color: accent,
        textTransform: "uppercase",
        letterSpacing: 1,
      }}
    >
      {children}
    </h2>
  );
  const row: CSSProperties = {
    display: "grid",
    gridTemplateColumns: "130px minmax(0,1fr)",
    columnGap: 18,
  };
  const box: CSSProperties = {
    display: "flex",
    flexDirection: "column",
    gap: 4,
    background: "#eef6f5",
    borderRadius: 10,
    padding: "14px 16px",
  };
  return (
    <div style={{ ...PAGE, fontSize: 13.5 }}>
      <header
        style={{
          background: accent,
          color: "#fff",
          padding: "38px 54px 30px",
          display: "flex",
          alignItems: "center",
          gap: 26,
        }}
      >
        <div
          style={{
            width: 96,
            height: 96,
            flexShrink: 0,
            borderRadius: 12,
            background: "#fff",
            color: accent,
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
            fontSize: 34,
            fontWeight: 700,
          }}
        >
          {initials(cv.nom)}
        </div>
        <div>
          <h1 style={{ margin: 0, fontSize: 30 }}>{cv.nom}</h1>
          <div style={{ fontSize: 16, fontWeight: 600 }}>{cv.titre}</div>
          <div style={{ fontSize: 12.5, opacity: 0.9 }}>
            {contactLine(cv).join(" · ")}
          </div>
        </div>
      </header>
      <div
        style={{
          padding: "28px 54px 40px",
          display: "flex",
          flexDirection: "column",
          gap: 20,
        }}
      >
        {has(cv.profil) && (
          <section>
            {H(<>Profil</>)}
            <p style={{ margin: "4px 0 0" }}>{cv.profil}</p>
          </section>
        )}
        {has(cv.experiences) && (
          <section
            style={{ display: "flex", flexDirection: "column", gap: 12 }}
          >
            {H(<>Expérience</>)}
            {cv.experiences.map((e, i) => (
              <div key={i} style={row}>
                <div style={{ color: "#4b5b5b", fontWeight: 600 }}>
                  {period(e)}
                </div>
                <div>
                  <strong>
                    {[e.poste, e.entreprise].filter(Boolean).join(" — ")}
                  </strong>
                  {e.lieu ? `, ${e.lieu}` : ""}
                  <Points points={e.points} />
                </div>
              </div>
            ))}
          </section>
        )}
        {has(cv.formations) && (
          <section style={{ display: "flex", flexDirection: "column", gap: 6 }}>
            {H(<>Formation</>)}
            {cv.formations.map((f, i) => (
              <div key={i} style={row}>
                <div style={{ color: "#4b5b5b", fontWeight: 600 }}>
                  {f.annee}
                </div>
                <div>
                  <strong>{f.diplome}</strong>
                  {f.etablissement ? ` — ${f.etablissement}` : ""}
                </div>
              </div>
            ))}
          </section>
        )}
        <div
          style={{
            display: "grid",
            gridTemplateColumns: "repeat(2, minmax(0,1fr))",
            gap: 20,
          }}
        >
          {(has(cv.competences) || has(cv.logiciels)) && (
            <section style={box}>
              {H(<>Compétences</>)}
              {[...cv.competences, ...cv.logiciels].map((c, i) => (
                <div key={i}>{c}</div>
              ))}
            </section>
          )}
          {(has(cv.langues) || has(cv.extras)) && (
            <section style={box}>
              {H(<>Langues &amp; divers</>)}
              {[...langs(cv), ...cv.extras].map((c, i) => (
                <div key={i}>{c}</div>
              ))}
            </section>
          )}
        </div>
      </div>
    </div>
  );
}

/* 5 · Jeune diplômé ------------------------------------------------------------- */
function Diplome({ cv, accent }: P) {
  const H = (children: ReactNode) => (
    <h2 style={{ margin: 0, fontSize: 16, fontWeight: 700 }}>{children}</h2>
  );
  return (
    <div
      style={{
        ...PAGE,
        background: "#fbf8f4",
        padding: "50px 54px",
        display: "flex",
        flexDirection: "column",
        gap: 20,
      }}
    >
      <header
        style={{
          display: "flex",
          justifyContent: "space-between",
          alignItems: "flex-end",
          gap: 20,
          borderBottom: `3px solid ${accent}`,
          paddingBottom: 16,
        }}
      >
        <div>
          <h1 style={{ margin: 0, fontSize: 36, lineHeight: 1.1 }}>{cv.nom}</h1>
          <div style={{ fontSize: 16, fontWeight: 600, color: accent }}>
            {cv.titre}
          </div>
        </div>
        <div style={{ textAlign: "right", color: "#4a443e" }}>
          {contactLine(cv).map((c, i) => (
            <div key={i}>{c}</div>
          ))}
        </div>
      </header>
      {has(cv.profil) && (
        <section>
          {H(<>À propos</>)}
          <p style={{ margin: "4px 0 0" }}>{cv.profil}</p>
        </section>
      )}
      {has(cv.competences) && (
        <section>
          {H(<>Compétences clés</>)}
          <div
            style={{ display: "flex", flexWrap: "wrap", gap: 8, marginTop: 6 }}
          >
            {[...cv.competences, ...cv.logiciels].map((c, i) => (
              <span
                key={i}
                style={{
                  background: "#fff",
                  border: `1.5px solid ${accent}`,
                  borderRadius: 999,
                  padding: "3px 11px",
                }}
              >
                {c}
              </span>
            ))}
          </div>
        </section>
      )}
      {has(cv.experiences) && (
        <section style={{ display: "flex", flexDirection: "column", gap: 10 }}>
          {H(<>Expériences &amp; stages</>)}
          {cv.experiences.map((e, i) => (
            <div
              key={i}
              style={{ borderLeft: `3px solid ${accent}`, paddingLeft: 14 }}
            >
              <div style={{ fontWeight: 600 }}>
                {[e.poste, e.entreprise].filter(Boolean).join(" — ")}
              </div>
              <div style={{ color: "#6b625a" }}>
                {[e.lieu, period(e)].filter(Boolean).join(" · ")}
              </div>
              <Points points={e.points} />
            </div>
          ))}
        </section>
      )}
      <div
        style={{
          display: "grid",
          gridTemplateColumns: "repeat(2, minmax(0,1fr))",
          gap: 20,
        }}
      >
        {has(cv.formations) && (
          <section style={{ display: "flex", flexDirection: "column", gap: 6 }}>
            {H(<>Formation</>)}
            {cv.formations.map((f, i) => (
              <div key={i}>
                <strong>{f.diplome}</strong>
                <br />
                <span style={{ color: "#6b625a" }}>
                  {[f.etablissement, f.annee].filter(Boolean).join(" · ")}
                </span>
              </div>
            ))}
          </section>
        )}
        {(has(cv.langues) || has(cv.extras)) && (
          <section style={{ display: "flex", flexDirection: "column", gap: 6 }}>
            {H(<>Langues &amp; engagements</>)}
            {[...langs(cv), ...cv.extras].map((c, i) => (
              <div key={i}>{c}</div>
            ))}
          </section>
        )}
      </div>
    </div>
  );
}

/* 6 · Commercial ------------------------------------------------------------------ */
function Commercial({ cv, accent }: P) {
  const H = (children: ReactNode) => (
    <h2
      style={{
        margin: 0,
        fontSize: 14,
        fontWeight: 800,
        textTransform: "uppercase",
        letterSpacing: 1.5,
        color: accent,
      }}
    >
      {children}
    </h2>
  );
  return (
    <div style={{ ...PAGE }}>
      <header
        style={{ padding: "46px 56px 26px", borderTop: `10px solid ${accent}` }}
      >
        <h1
          style={{
            margin: 0,
            fontSize: 40,
            fontWeight: 800,
            letterSpacing: -0.5,
            lineHeight: 1.05,
          }}
        >
          {cv.nom}
        </h1>
        <div
          style={{
            display: "inline-block",
            marginTop: 8,
            background: accent,
            color: "#fff",
            fontWeight: 700,
            padding: "4px 12px",
            borderRadius: 4,
          }}
        >
          {cv.titre}
        </div>
        <div style={{ marginTop: 10, color: "#444" }}>
          {contactLine(cv).join("  •  ")}
        </div>
      </header>
      {has(cv.profil) && (
        <div
          style={{
            margin: "0 56px",
            padding: "14px 18px",
            background: "#f6f2f4",
            borderRadius: 8,
            fontSize: 14,
            fontWeight: 500,
          }}
        >
          {cv.profil}
        </div>
      )}
      <div
        style={{
          padding: "22px 56px 44px",
          display: "grid",
          gridTemplateColumns: "minmax(0,1fr) 200px",
          gap: 30,
        }}
      >
        <div style={{ display: "flex", flexDirection: "column", gap: 12 }}>
          {has(cv.experiences) && H(<>Parcours & résultats</>)}
          {cv.experiences.map((e, i) => (
            <div key={i}>
              <div style={{ fontWeight: 700, fontSize: 14 }}>{e.poste}</div>
              <div style={{ color: accent, fontWeight: 600 }}>
                {[e.entreprise, e.lieu].filter(Boolean).join(", ")}{" "}
                <span style={{ color: "#666", fontWeight: 400 }}>
                  · {period(e)}
                </span>
              </div>
              <Points points={e.points} />
            </div>
          ))}
          {has(cv.formations) && H(<>Formation</>)}
          {cv.formations.map((f, i) => (
            <div key={i}>
              <strong>{f.diplome}</strong>
              {f.etablissement ? ` — ${f.etablissement}` : ""}{" "}
              <span style={{ color: "#666" }}>{f.annee}</span>
            </div>
          ))}
        </div>
        <aside style={{ display: "flex", flexDirection: "column", gap: 16 }}>
          {has(cv.competences) && (
            <section
              style={{ display: "flex", flexDirection: "column", gap: 4 }}
            >
              {H(<>Atouts</>)}
              {cv.competences.map((c, i) => (
                <div
                  key={i}
                  style={{ borderBottom: "1px solid #eee", paddingBottom: 3 }}
                >
                  {c}
                </div>
              ))}
            </section>
          )}
          {has(cv.logiciels) && (
            <section
              style={{ display: "flex", flexDirection: "column", gap: 4 }}
            >
              {H(<>Outils</>)}
              {cv.logiciels.map((c, i) => (
                <div key={i}>{c}</div>
              ))}
            </section>
          )}
          {has(cv.langues) && (
            <section
              style={{ display: "flex", flexDirection: "column", gap: 4 }}
            >
              {H(<>Langues</>)}
              {langs(cv).map((c, i) => (
                <div key={i}>{c}</div>
              ))}
            </section>
          )}
          {has(cv.extras) && (
            <section
              style={{ display: "flex", flexDirection: "column", gap: 4 }}
            >
              {H(<>Divers</>)}
              {cv.extras.map((c, i) => (
                <div key={i}>{c}</div>
              ))}
            </section>
          )}
        </aside>
      </div>
    </div>
  );
}

/* 7 · Tech -------------------------------------------------------------------- */
function Tech({ cv, accent }: P) {
  const H = (children: ReactNode) => (
    <h2
      style={{
        margin: 0,
        fontSize: 13,
        fontWeight: 700,
        fontFamily: "Consolas, 'Courier New', monospace",
        color: accent,
      }}
    >{`// ${children}`}</h2>
  );
  return (
    <div
      style={{
        ...PAGE,
        padding: "50px 58px",
        display: "flex",
        flexDirection: "column",
        gap: 18,
      }}
    >
      <header style={{ display: "flex", alignItems: "center", gap: 20 }}>
        <div
          style={{
            width: 70,
            height: 70,
            borderRadius: 14,
            background: accent,
            color: "#fff",
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
            fontSize: 26,
            fontWeight: 700,
          }}
        >
          {initials(cv.nom)}
        </div>
        <div>
          <h1 style={{ margin: 0, fontSize: 30 }}>{cv.nom}</h1>
          <div style={{ fontSize: 15, color: "#444" }}>{cv.titre}</div>
        </div>
      </header>
      <div
        style={{
          display: "flex",
          flexWrap: "wrap",
          gap: "4px 18px",
          fontSize: 12.5,
          color: "#333",
          borderTop: "1px solid #e5e7eb",
          borderBottom: "1px solid #e5e7eb",
          padding: "8px 0",
        }}
      >
        {contactLine(cv).map((c, i) => (
          <span key={i}>{c}</span>
        ))}
      </div>
      {has(cv.profil) && (
        <section>
          {H(<>profil</>)}
          <p style={{ margin: "4px 0 0" }}>{cv.profil}</p>
        </section>
      )}
      {(has(cv.competences) || has(cv.logiciels)) && (
        <section>
          {H(<>compétences</>)}
          <div
            style={{
              display: "grid",
              gridTemplateColumns: "repeat(3, minmax(0,1fr))",
              gap: 6,
              marginTop: 6,
            }}
          >
            {[...cv.competences, ...cv.logiciels].map((c, i) => (
              <span
                key={i}
                style={{
                  background: "#f1f5f9",
                  borderRadius: 6,
                  padding: "4px 8px",
                  fontSize: 12.5,
                }}
              >
                {c}
              </span>
            ))}
          </div>
        </section>
      )}
      {has(cv.experiences) && (
        <section style={{ display: "flex", flexDirection: "column", gap: 10 }}>
          {H(<>expérience</>)}
          {cv.experiences.map((e, i) => (
            <div key={i}>
              <div
                style={{
                  display: "flex",
                  justifyContent: "space-between",
                  gap: 12,
                }}
              >
                <span>
                  <strong>{e.poste}</strong>
                  {e.entreprise ? (
                    <span style={{ color: accent }}> @ {e.entreprise}</span>
                  ) : null}
                </span>
                <span
                  style={{
                    color: "#666",
                    whiteSpace: "nowrap",
                    fontSize: 12.5,
                  }}
                >
                  {period(e)}
                </span>
              </div>
              <Points points={e.points} />
            </div>
          ))}
        </section>
      )}
      <div
        style={{
          display: "grid",
          gridTemplateColumns: "repeat(2, minmax(0,1fr))",
          gap: 20,
        }}
      >
        {has(cv.formations) && (
          <section style={{ display: "flex", flexDirection: "column", gap: 4 }}>
            {H(<>formation</>)}
            {cv.formations.map((f, i) => (
              <div key={i}>
                <strong>{f.diplome}</strong>{" "}
                <span style={{ color: "#666" }}>
                  {[f.etablissement, f.annee].filter(Boolean).join(", ")}
                </span>
              </div>
            ))}
          </section>
        )}
        {(has(cv.langues) || has(cv.extras)) && (
          <section style={{ display: "flex", flexDirection: "column", gap: 4 }}>
            {H(<>langues &amp; plus</>)}
            {[...langs(cv), ...cv.extras].map((c, i) => (
              <div key={i}>{c}</div>
            ))}
          </section>
        )}
      </div>
    </div>
  );
}

/* 8 · Cadre dirigeant ---------------------------------------------------------- */
function Dirigeant({ cv, accent }: P) {
  const H = (children: ReactNode) => (
    <h2
      style={{
        margin: 0,
        fontFamily: SERIF,
        fontSize: 16,
        fontWeight: 400,
        letterSpacing: 2,
        textTransform: "uppercase",
        color: accent,
        borderBottom: "1px solid #bdb5ae",
        paddingBottom: 4,
      }}
    >
      {children}
    </h2>
  );
  return (
    <div
      style={{
        ...PAGE,
        padding: "58px 62px",
        display: "flex",
        flexDirection: "column",
        gap: 22,
      }}
    >
      <header
        style={{
          display: "flex",
          justifyContent: "space-between",
          alignItems: "flex-end",
          gap: 20,
        }}
      >
        <div>
          <h1
            style={{
              margin: 0,
              fontFamily: SERIF,
              fontSize: 36,
              fontWeight: 400,
              color: accent,
            }}
          >
            {cv.nom}
          </h1>
          <div
            style={{
              fontSize: 15,
              letterSpacing: 1,
              textTransform: "uppercase",
              color: "#6b625a",
            }}
          >
            {cv.titre}
          </div>
        </div>
        <div style={{ textAlign: "right", fontSize: 12.5, color: "#555" }}>
          {contactLine(cv).map((c, i) => (
            <div key={i}>{c}</div>
          ))}
        </div>
      </header>
      {has(cv.profil) && (
        <p
          style={{
            margin: 0,
            fontFamily: SERIF,
            fontSize: 15,
            fontStyle: "italic",
            borderLeft: `3px solid ${accent}`,
            paddingLeft: 16,
          }}
        >
          {cv.profil}
        </p>
      )}
      <div
        style={{
          display: "grid",
          gridTemplateColumns: "minmax(0,1fr) 210px",
          gap: 32,
        }}
      >
        <div style={{ display: "flex", flexDirection: "column", gap: 12 }}>
          {has(cv.experiences) && H(<>Parcours</>)}
          {cv.experiences.map((e, i) => (
            <div key={i}>
              <div
                style={{
                  display: "flex",
                  justifyContent: "space-between",
                  gap: 12,
                }}
              >
                <strong>{e.poste}</strong>
                <span style={{ color: "#6b625a", whiteSpace: "nowrap" }}>
                  {period(e)}
                </span>
              </div>
              <div style={{ color: "#6b625a" }}>
                {[e.entreprise, e.lieu].filter(Boolean).join(", ")}
              </div>
              <Points points={e.points} />
            </div>
          ))}
        </div>
        <aside style={{ display: "flex", flexDirection: "column", gap: 14 }}>
          {has(cv.competences) && (
            <section
              style={{ display: "flex", flexDirection: "column", gap: 4 }}
            >
              {H(<>Domaines</>)}
              {cv.competences.map((c, i) => (
                <div key={i}>{c}</div>
              ))}
            </section>
          )}
          {has(cv.formations) && (
            <section
              style={{ display: "flex", flexDirection: "column", gap: 4 }}
            >
              {H(<>Formation</>)}
              {cv.formations.map((f, i) => (
                <div key={i}>
                  <strong>{f.diplome}</strong>
                  <br />
                  <span style={{ color: "#6b625a", fontSize: 12.5 }}>
                    {[f.etablissement, f.annee].filter(Boolean).join(", ")}
                  </span>
                </div>
              ))}
            </section>
          )}
          {has(cv.logiciels) && (
            <section
              style={{ display: "flex", flexDirection: "column", gap: 4 }}
            >
              {H(<>Outils</>)}
              <div>{cv.logiciels.join(", ")}</div>
            </section>
          )}
          {has(cv.langues) && (
            <section
              style={{ display: "flex", flexDirection: "column", gap: 4 }}
            >
              {H(<>Langues</>)}
              {langs(cv).map((c, i) => (
                <div key={i}>{c}</div>
              ))}
            </section>
          )}
          {has(cv.extras) && (
            <section
              style={{ display: "flex", flexDirection: "column", gap: 4 }}
            >
              {H(<>Mandats &amp; divers</>)}
              {cv.extras.map((c, i) => (
                <div key={i}>{c}</div>
              ))}
            </section>
          )}
        </aside>
      </div>
    </div>
  );
}

export const RENDERERS: Record<TemplateId, (p: P) => ReactNode> = {
  ats: Ats,
  classique: Classique,
  finance: Finance,
  ong: Ong,
  diplome: Diplome,
  commercial: Commercial,
  tech: Tech,
  dirigeant: Dirigeant,
};
