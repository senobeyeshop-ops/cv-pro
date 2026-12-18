import Link from "next/link";
import { Logo } from "@/components/Logo";
import { SiteFooter } from "@/components/SiteFooter";
import { JsonLd } from "@/components/JsonLd";
import { SITE_URL, SITE_NAME } from "@/lib/site";

// Guide public, généré au build et servi par le CDN.
export const dynamic = "force-static";

const TITLE = "Lettre de motivation simple et courte : exemples 2026";
const DESCRIPTION =
  "Exemples de lettre de motivation simple et courte pour tout type d'emploi au Sénégal, puis adaptée à l'offre visée avec Jaar Jaarou Pro.";
const PUBLISHED = "2026-12-10";

export const metadata = {
  title: { absolute: TITLE },
  description: DESCRIPTION,
  alternates: { canonical: "/lettre-de-motivation" },
};

const EXEMPLES = [
  {
    id: "emploi",
    titre: "Exemple 1 : lettre de motivation pour un emploi",
    contexte: "Pour répondre à une offre précise, quand tu as déjà une première expérience.",
    lettre: `[Prénom Nom]
[Téléphone] · [Email]
[Ville], le [date]

À l'attention de [Nom du recruteur ou Service des ressources humaines]
[Nom de l'entreprise]

Objet : candidature au poste de [intitulé exact de l'offre]

Madame, Monsieur,

Votre offre de [intitulé du poste], publiée sur [site de l'annonce], a retenu toute mon attention : elle demande [compétence clé n°1] et [compétence clé n°2], deux points que je pratique au quotidien depuis [durée].

Chez [entreprise précédente], j'ai [réalisation concrète avec un chiffre : « suivi un portefeuille de 40 clients », « réduit les délais de livraison de 3 jours »…]. Cette expérience m'a appris [qualité utile pour le poste], ce qui me permettra d'être rapidement opérationnel dans votre équipe.

Je serais heureux de vous présenter plus en détail ce que je peux apporter à [nom de l'entreprise] lors d'un entretien.

Je vous prie d'agréer, Madame, Monsieur, l'expression de mes salutations distinguées.

[Prénom Nom]`,
  },
  {
    id: "stage",
    titre: "Exemple 2 : lettre de motivation pour un stage",
    contexte: "Pour un stage de fin d'études ou une demande de stage spontanée, à Dakar ou ailleurs.",
    lettre: `[Prénom Nom]
[Téléphone] · [Email]
[Ville], le [date]

À l'attention de [Nom du responsable ou Service des ressources humaines]
[Nom de l'entreprise]

Objet : demande de stage en [domaine] de [durée], à partir du [date]

Madame, Monsieur,

Étudiant en [année et filière] à [établissement], je souhaite effectuer mon stage de [durée] au sein de [nom de l'entreprise], dont je suis [une activité précise : « les projets dans l'énergie solaire », « le développement dans la sous-région »…].

Pendant ma formation, j'ai [projet, mémoire ou travail pratique en lien avec le poste]. Je maîtrise [outil ou compétence n°1] et [outil ou compétence n°2], et je souhaite les mettre en pratique dans une équipe exigeante.

Disponible à partir du [date], je reste à votre disposition pour un entretien.

Je vous prie d'agréer, Madame, Monsieur, l'expression de mes salutations distinguées.

[Prénom Nom]`,
  },
  {
    id: "sans-experience",
    titre: "Exemple 3 : lettre de motivation sans expérience",
    contexte: "Pour un premier emploi, une reconversion ou un poste accessible sans diplôme.",
    lettre: `[Prénom Nom]
[Téléphone] · [Email]
[Ville], le [date]

À l'attention de [Nom du recruteur ou Service des ressources humaines]
[Nom de l'entreprise]

Objet : candidature au poste de [intitulé du poste]

Madame, Monsieur,

Je vous propose ma candidature pour le poste de [intitulé du poste]. Je n'ai pas encore d'expérience professionnelle dans ce métier, mais j'ai déjà montré les qualités qu'il demande.

En [activité réelle : « aidant dans le commerce familial », « organisant les activités de mon association », « assurant le service lors d'événements »…], j'ai appris à [qualité utile : « accueillir les clients », « tenir une caisse sans erreur », « respecter des horaires stricts »]. Je suis ponctuel, j'apprends vite et je suis disponible immédiatement.

Je serais heureux de vous rencontrer pour vous montrer ma motivation.

Je vous prie d'agréer, Madame, Monsieur, l'expression de mes salutations distinguées.

[Prénom Nom]`,
  },
];

const FAQ = [
  {
    q: "Quelle longueur pour une lettre de motivation simple et courte ?",
    r: "Entre 150 et 250 mots, en trois ou quatre paragraphes. Le recruteur la lit en moins d'une minute : chaque phrase doit parler de l'offre ou de ce que tu peux apporter.",
  },
  {
    q: "Peut-on utiliser la même lettre pour tout type d'emploi ?",
    r: "La structure, oui. Le contenu, non : l'intitulé du poste, les deux compétences demandées et l'exemple concret doivent changer à chaque offre. Une lettre identique pour tout se repère tout de suite.",
  },
  {
    q: "Faut-il écrire « Madame, Monsieur » ou le nom du recruteur ?",
    r: "Le nom du recruteur quand l'annonce le donne (« Madame Diop, »). Sinon, « Madame, Monsieur, » reste la formule attendue au Sénégal et dans la zone UEMOA.",
  },
  {
    q: "Lettre de motivation et demande d'emploi, quelle différence ?",
    r: "La demande d'emploi est souvent spontanée et adressée à une entreprise sans offre publiée. La lettre de motivation répond à une annonce précise. La structure est la même ; seul l'objet change.",
  },
  {
    q: "Faut-il joindre une lettre si l'offre ne la demande pas ?",
    r: "Oui, dès que c'est possible. Une lettre courte et adaptée à l'offre te distingue des candidats qui n'envoient que leur CV.",
  },
];

const JSON_LD = {
  "@context": "https://schema.org",
  "@graph": [
    {
      "@type": "Article",
      headline: TITLE,
      description: DESCRIPTION,
      inLanguage: "fr",
      datePublished: PUBLISHED,
      dateModified: PUBLISHED,
      mainEntityOfPage: `${SITE_URL}/lettre-de-motivation`,
      author: { "@type": "Organization", name: SITE_NAME, url: `${SITE_URL}/` },
      publisher: { "@id": `${SITE_URL}/#organisation` },
    },
    {
      "@type": "FAQPage",
      mainEntity: FAQ.map(({ q, r }) => ({
        "@type": "Question",
        name: q,
        acceptedAnswer: { "@type": "Answer", text: r },
      })),
    },
  ],
};

export default function LettreDeMotivationPage() {
  return (
    <>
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
      <main className="container stack" style={{ maxWidth: 820 }}>
        <h1 style={{ fontSize: 36, lineHeight: 1.2, marginBottom: 0 }}>
          Lettre de motivation simple et courte : 3 exemples à adapter
        </h1>
        <p className="muted" style={{ fontSize: 18, marginTop: 0 }}>
          Une bonne lettre de motivation tient en trois paragraphes : pourquoi
          cette offre, ce que tu as déjà fait qui lui correspond, et la demande
          d&apos;entretien. Voici trois exemples prêts à copier, pour un emploi,
          un stage ou un premier poste, avec les erreurs qui font écarter une
          candidature au Sénégal et dans la zone UEMOA.
        </p>

        <nav className="card" aria-label="Sommaire">
          <strong>Sommaire</strong>
          <ol style={{ margin: "8px 0 0" }}>
            <li><a href="#structure">La structure en 3 paragraphes</a></li>
            {EXEMPLES.map((e) => (
              <li key={e.id}><a href={`#${e.id}`}>{e.titre}</a></li>
            ))}
            <li><a href="#erreurs">Les 6 erreurs qui font écarter ta lettre</a></li>
            <li><a href="#adapter">Adapter ta lettre à chaque offre</a></li>
            <li><a href="#questions">Questions fréquentes</a></li>
          </ol>
        </nav>

        <section id="structure" className="stack">
          <h2>La structure d&apos;une lettre de motivation simple et courte</h2>
          <p>
            Le recruteur reçoit souvent des dizaines de candidatures pour une
            seule annonce. Il lit ta lettre en moins d&apos;une minute et cherche
            une seule chose : la preuve que tu as lu son offre et que ton
            parcours y répond. Vise 150 à 250 mots.
          </p>
          <ol>
            <li>
              <strong>Toi et l&apos;offre.</strong> Cite l&apos;intitulé exact du
              poste et les deux compétences que l&apos;annonce met en avant.
              Pas de « Je me permets de vous écrire », va droit au but.
            </li>
            <li>
              <strong>La preuve.</strong> Un exemple concret tiré de ton
              parcours, si possible avec un chiffre : un nombre de clients, une
              durée, un résultat. C&apos;est le paragraphe qui décroche
              l&apos;entretien.
            </li>
            <li>
              <strong>La demande.</strong> Une phrase pour proposer un entretien,
              puis la formule de politesse.
            </li>
          </ol>
          <p>
            En haut à gauche : ton nom, ton téléphone (avec l&apos;indicatif si
            tu postules dans un autre pays) et ton email. En dessous :
            l&apos;objet, qui reprend l&apos;intitulé du poste.
          </p>
        </section>

        {EXEMPLES.map((e) => (
          <section key={e.id} id={e.id} className="stack">
            <h2>{e.titre}</h2>
            <p className="muted" style={{ margin: 0 }}>{e.contexte}</p>
            <pre
              className="card"
              style={{ whiteSpace: "pre-wrap", fontFamily: "inherit", margin: 0, lineHeight: 1.6 }}
            >
              {e.lettre}
            </pre>
          </section>
        ))}

        <section id="erreurs" className="stack">
          <h2>Les 6 erreurs qui font écarter ta lettre</h2>
          <ul>
            <li>
              <strong>Envoyer la même lettre partout.</strong> Un recruteur
              repère en une ligne une lettre qui ne cite ni son entreprise ni son
              offre.
            </li>
            <li>
              <strong>Répéter le CV.</strong> La lettre choisit un ou deux
              éléments du parcours et explique pourquoi ils comptent pour ce
              poste.
            </li>
            <li>
              <strong>Parler de ce que le poste t&apos;apporte</strong> plutôt
              que de ce que tu apportes à l&apos;entreprise.
            </li>
            <li>
              <strong>Inventer ou gonfler une compétence.</strong> Elle sera
              vérifiée en entretien ; mieux vaut un exemple modeste mais vrai.
            </li>
            <li>
              <strong>Laisser des fautes ou un mauvais nom d&apos;entreprise</strong>,
              souvent dus à un copier-coller. Relis l&apos;objet et la première
              phrase avant chaque envoi.
            </li>
            <li>
              <strong>Dépasser une page.</strong> Si tu as besoin de plus, garde
              les détails pour l&apos;entretien.
            </li>
          </ul>
        </section>

        <section id="adapter" className="card stack">
          <h2 style={{ margin: 0 }}>Adapter ta lettre à chaque offre, sans tout réécrire</h2>
          <p style={{ margin: 0 }}>
            C&apos;est ce que fait {SITE_NAME}. Tu déposes ton CV une fois.
            Chaque jour, les nouvelles offres sont comparées à ton parcours et
            classées : excellente, bonne, moyenne. Pour l&apos;offre que tu
            choisis, ta lettre et ton CV sont réécrits à partir de ce qui figure
            vraiment dans ton parcours, sans rien inventer, et tu reçois les
            questions probables de l&apos;entretien.
          </p>
          <div className="row">
            <Link className="btn" href="/connexion?inscription=1">
              Adapter ma lettre à une offre
            </Link>
            <span className="muted">Gratuit pour commencer</span>
          </div>
        </section>

        <section id="questions" className="stack">
          <h2>Questions fréquentes</h2>
          {FAQ.map(({ q, r }) => (
            <div key={q}>
              <h3 style={{ fontSize: 18, marginBottom: 4 }}>{q}</h3>
              <p style={{ marginTop: 0 }}>{r}</p>
            </div>
          ))}
        </section>
      </main>
      <SiteFooter />
      <JsonLd data={JSON_LD} />
    </>
  );
}
