import Image from "next/image";
import Link from "next/link";
import hero from "../../public/images/hero.webp";
import { SiteFooter } from "@/components/SiteFooter";
import { Logo } from "@/components/Logo";
import { JsonLd } from "@/components/JsonLd";
import { SITE_URL, SITE_NAME, AREA_SERVED } from "@/lib/site";

// Perf 20 : page générée au build (statique) — elle arrive déjà remplie, servie par le CDN.
export const dynamic = "force-static";

export const metadata = { alternates: { canonical: "/" } };

// Données structurées : qui édite le site, le site lui-même et l'outil (gratuit pour commencer).
const JSON_LD = {
  "@context": "https://schema.org",
  "@graph": [
    {
      "@type": "Organization",
      "@id": `${SITE_URL}/#organisation`,
      name: SITE_NAME,
      url: `${SITE_URL}/`,
      areaServed: AREA_SERVED,
    },
    {
      "@type": "WebSite",
      "@id": `${SITE_URL}/#site`,
      name: SITE_NAME,
      url: `${SITE_URL}/`,
      inLanguage: "fr",
      publisher: { "@id": `${SITE_URL}/#organisation` },
    },
    {
      "@type": "WebApplication",
      name: SITE_NAME,
      url: `${SITE_URL}/`,
      applicationCategory: "BusinessApplication",
      operatingSystem: "Web",
      inLanguage: "fr",
      description:
        "Chaque jour, les nouvelles offres d'emploi sont comparées à ton parcours et classées. CV et lettre réécrits pour l'offre visée, et préparation à l'entretien.",
      offers: { "@type": "Offer", price: "0", priceCurrency: "XOF" },
      publisher: { "@id": `${SITE_URL}/#organisation` },
    },
  ],
};

const STEPS = [
  {
    t: "Les offres qui valent ton temps",
    d: "Chaque jour, les nouvelles annonces sont comparées à ton parcours et classées : excellente, bonne, moyenne.",
  },
  {
    t: "Un dossier par annonce",
    d: "Ton CV et ta lettre sont réécrits pour l'offre visée, à partir de ce qui figure vraiment dans ton parcours.",
  },
  {
    t: "L'entretien préparé",
    d: "Les questions probables, tes meilleurs arguments, et le point faible à présenter sans le subir.",
  },
];

export default function Home() {
  return (
    <main>
      <nav className="top">
        <Link href="/" aria-label="Jaar Jaarou Pro, accueil" style={{ display: "inline-flex" }}>
          <Logo size={36} tagline />
        </Link>
        <span style={{ flex: 1 }} />
        <Link href="/connexion">Connexion</Link>
        <Link className="btn nav-cta" href="/connexion?inscription=1">
          Commencer gratuitement
        </Link>
      </nav>
      <section className="container hero">
        <div className="stack">
          <h1 style={{ fontSize: "clamp(30px, 8.4vw, 40px)", lineHeight: 1.15, margin: 0 }}>
            Moins de candidatures envoyées, plus d&apos;entretiens décrochés.
          </h1>
          <p className="muted" style={{ fontSize: 18 }}>
            Dépose ton CV : on repère les offres où ton profil a une vraie
            chance, on adapte ton dossier à chacune et on te prépare à
            l&apos;entretien.
          </p>
          <div className="row">
            <Link className="btn" href="/connexion?inscription=1">
              Déposer mon CV
            </Link>
            <span className="muted">PDF ou Word, 10 Mo maximum</span>
          </div>
        </div>
        {/* Image au-dessus de la ligne de flottaison : prioritaire ; servie en AVIF/WebP à la bonne taille */}
        <Image
          src={hero}
          alt="Illustration de trois dossiers de candidature"
          priority
          sizes="(max-width: 800px) 100vw, 50vw"
          placeholder="blur"
          style={{ width: "100%", height: "auto" }}
        />
      </section>
      <section
        className="container"
        style={{
          display: "grid",
          gap: 16,
          gridTemplateColumns: "repeat(auto-fit, minmax(260px, 1fr))",
        }}
      >
        {STEPS.map((s) => (
          <article key={s.t} className="card">
            <h2 style={{ fontSize: 20, marginTop: 0 }}>{s.t}</h2>
            <p className="muted">{s.d}</p>
          </article>
        ))}
      </section>
      <section className="container">
        {/* Perf 15 : images sous l'écran chargées à l'approche (loading="lazy", comportement par défaut de next/image) */}
        <Image
          src={hero}
          alt=""
          loading="lazy"
          sizes="(max-width: 800px) 100vw, 1080px"
          style={{ width: "100%", height: "auto", opacity: 0.6 }}
        />
      </section>
      <section className="container">
        <div className="card stack">
          <h2 style={{ fontSize: 20, margin: 0 }}>Besoin d&apos;un modèle pour commencer ?</h2>
          <p className="muted" style={{ margin: 0 }}>
            Trois exemples de lettre de motivation simple et courte (emploi,
            stage, première expérience), à adapter à ton offre.
          </p>
          <p style={{ margin: 0 }}>
            <Link href="/lettre-de-motivation">Voir les exemples de lettre de motivation</Link>
          </p>
        </div>
      </section>
      <SiteFooter />
      <JsonLd data={JSON_LD} />
    </main>
  );
}
