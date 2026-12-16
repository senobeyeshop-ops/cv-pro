"use client";

/**
 * JAAR-JAAROU PRO — Assistant V3 (version adaptée à Next.js).
 * Reprend la logique de l'ancien script HTML (langues, documents, délai, dépôt de CV),
 * réécrite en composant React : aucun accès direct au DOM, aucun HTML injecté
 * (les messages sont rendus en texte), rien n'est envoyé à un serveur.
 * Les prix viennent de src/lib/plans.ts via le layout : ils restent toujours à jour.
 */
import { useEffect, useRef, useState } from "react";
import { usePathname } from "next/navigation";

export type AssistantPrices = {
  month: number;
  quarter: number;
  semester: number;
  year: number;
  templateSingle: number;
  templatePack: number;
  freeApplications: number;
};

type Lang = "fr" | "wo" | "en";
type Msg = { from: "bot" | "user"; text: string; link?: { href: string; label: string } };

const f = (n: number) => `${n.toLocaleString("fr-FR")} FCFA`;

function texts(lang: Lang, p: AssistantPrices) {
  const prix = {
    fr:
      `💰 Nos tarifs :\n` +
      `• Gratuit : 0 FCFA (${p.freeApplications} candidatures par mois)\n` +
      `• Pro : ${f(p.month)}/mois · ${f(p.quarter)}/3 mois · ${f(p.semester)}/6 mois · ${f(p.year)}/an\n` +
      `• Modèle de CV Premium : ${f(p.templateSingle)} l'unité, ou ${f(p.templatePack)} le pack\n` +
      `Paiement par Wave ou Orange Money.`,
    wo:
      `💰 Sunuy njëg :\n` +
      `• Free : 0 FCFA (${p.freeApplications} candidature ci weer wi)\n` +
      `• Pro : ${f(p.month)}/weer · ${f(p.quarter)}/3 weer · ${f(p.semester)}/6 weer · ${f(p.year)}/at\n` +
      `• Modèle CV Premium : ${f(p.templateSingle)} benn, walla ${f(p.templatePack)} pack bi\n` +
      `Fey ak Wave walla Orange Money.`,
    en:
      `💰 Our prices:\n` +
      `• Free: 0 FCFA (${p.freeApplications} applications per month)\n` +
      `• Pro: ${f(p.month)}/month · ${f(p.quarter)}/3 months · ${f(p.semester)}/6 months · ${f(p.year)}/year\n` +
      `• Premium CV template: ${f(p.templateSingle)} each, or ${f(p.templatePack)} for the pack\n` +
      `Pay with Wave or Orange Money.`,
  }[lang];

  const all = {
    fr: {
      welcome:
        "👋 Bonjour ! Je suis l'assistant Jaar Jaarou Pro. Je t'aide à trouver un emploi au Sénégal et dans l'UEMOA. Que veux-tu savoir ?",
      docs:
        "📄 Pour commencer, il te faut seulement ton CV (PDF ou Word). Jaar Jaarou Pro l'adapte à chaque offre et rédige ta lettre de motivation. Un diplôme ou une attestation peut être ajouté si l'offre le demande.",
      delai:
        "⏱️ Ton CV et ta lettre adaptés sont prêts en moins d'une minute. Les nouvelles offres du Sénégal et de l'UEMOA arrivent chaque jour.",
      askName: "🚀 Super ! Quel est ton prénom ?",
      askJob: (n: string) => `Enchanté ${n} ! Quel poste recherches-tu ? (ex. comptable, commercial…)`,
      done: (n: string, j: string) =>
        `Parfait ${n} ! Crée ton compte gratuit, dépose ton CV et je te montrerai les offres de « ${j} ».`,
      signup: "Créer mon compte gratuit",
      seePlans: "Voir les abonnements",
      about:
        "👤 Qui suis-je ? Je suis Mbaye Gueye, membre de ton groupe 🤝. Je suis le fondateur et le gestionnaire de Jaar Jaarou Pro, le site qui aide les membres et leurs proches à trouver un emploi au Sénégal et dans l'UEMOA : les offres du jour selon ton parcours, ton CV et ta lettre adaptés à chaque offre, et la préparation à l'entretien. Comptable de métier, basé à Dakar, j'ai créé cet outil pour que chaque candidature compte. Inscris-toi gratuitement et dis-moi ce que tu en penses !",
      fallback:
        "Je n'ai pas bien compris 🙂 Choisis un sujet ci-dessous : documents, délai, prix ou dépôt de CV.",
      placeholder: "Écris ton message…",
      quick: ["👤 Qui suis-je ?", "📄 Documents", "⏱️ Délai", "💰 Prix", "🚀 Déposer mon CV"],
    },
    wo: {
      welcome:
        "👋 Salaam aleekum ! Maa ngi tudd assistant Jaar Jaarou Pro. Dinaa la dimbali nga gis liggéey ci Senegaal ak UEMOA. Lan nga bëgg xam ?",
      docs:
        "📄 Sa CV rekk (PDF walla Word) la soxla ngir tàmbali. Jaar Jaarou Pro dina ko méngale ak bépp offre te bind sa lettre de motivation.",
      delai:
        "⏱️ Sa CV ak sa lettre dinañu pare ci lu dul benn minit. Offre yu bees yi ñoo ngi ñëw bés bu nekk.",
      askName: "🚀 Baax na ! Naka nga tudd ?",
      askJob: (n: string) => `Dalal ak jàmm ${n} ! Ban liggéey ngay seet ? (ex. comptable, commercial…)`,
      done: (n: string, j: string) =>
        `Baax na ${n} ! Sosal sa compte bu free, def sa CV te dinaa la won offre yu « ${j} ».`,
      signup: "Sosal sama compte",
      seePlans: "Xool abonnement yi",
      about:
        "👤 Kan laa ? Maa ngi tudd Mbaye Gueye, ma bokk ci sa groupe 🤝. Maay fondateur te maay toppatoo Jaar Jaarou Pro, site bi di dimbali ñu bokk ci groupe bi ak seen mbokk ñu gis liggéey ci Senegaal ak UEMOA : offre yu bés bi, CV ak lettre bu méngoo ak bépp offre, ak waajal entretien. Comptable laa, dëkk Dakar. Bindu ci free te wax ma li nga ci xalaat !",
      fallback: "Dégguma bu baax 🙂 Tànnal benn ci suuf : documents, waxtu, njëg walla CV.",
      placeholder: "Bindal sa message…",
      quick: ["👤 Kan laa ?", "📄 Documents", "⏱️ Waxtu", "💰 Njëg", "🚀 Def sama CV"],
    },
    en: {
      welcome:
        "👋 Hello! I'm the Jaar Jaarou Pro assistant. I help you find a job in Senegal and the WAEMU zone. What would you like to know?",
      docs:
        "📄 All you need is your CV (PDF or Word). Jaar Jaarou Pro tailors it to each job offer and writes your cover letter.",
      delai: "⏱️ Your tailored CV and cover letter are ready in under a minute. New job offers arrive every day.",
      askName: "🚀 Great! What's your first name?",
      askJob: (n: string) => `Nice to meet you ${n}! What job are you looking for? (e.g. accountant, sales…)`,
      done: (n: string, j: string) =>
        `Perfect ${n}! Create your free account, upload your CV and I'll show you "${j}" offers.`,
      signup: "Create my free account",
      seePlans: "See plans",
      about:
        "👤 Who am I? I'm Mbaye Gueye, a member of your group 🤝. I'm the founder and manager of Jaar Jaarou Pro, the site that helps members and their families find a job in Senegal and the WAEMU zone: daily offers matched to your background, a CV and cover letter tailored to each offer, and interview preparation. I'm an accountant based in Dakar. Sign up for free and tell me what you think!",
      fallback: "I didn't quite get that 🙂 Pick a topic below: documents, timing, prices or CV upload.",
      placeholder: "Type your message…",
      quick: ["👤 Who am I?", "📄 Documents", "⏱️ Timing", "💰 Prices", "🚀 Upload my CV"],
    },
  }[lang];

  return { ...all, prix };
}

export function JaarAssistant({ prices }: { prices: AssistantPrices }) {
  const pathname = usePathname();
  const [open, setOpen] = useState(false);
  const [lang, setLang] = useState<Lang>("fr");
  const [msgs, setMsgs] = useState<Msg[]>([]);
  const [step, setStep] = useState(0);
  const [name, setName] = useState("");
  const [input, setInput] = useState("");
  const listRef = useRef<HTMLDivElement>(null);

  const T = texts(lang, prices);

  useEffect(() => {
    listRef.current?.scrollTo({ top: listRef.current.scrollHeight });
  }, [msgs]);

  // Pas d'assistant dans l'espace d'administration.
  if (pathname?.startsWith("/admin")) return null;

  const bot = (text: string, link?: Msg["link"]) => setMsgs((m) => [...m, { from: "bot", text, link }]);

  function changeLang(l: Lang) {
    setLang(l);
    setStep(0);
    setMsgs([{ from: "bot", text: texts(l, prices).welcome }]);
  }

  function toggle() {
    const next = !open;
    setOpen(next);
    if (next && msgs.length === 0) changeLang(lang);
  }

  function handle(raw: string) {
    const v = raw.trim();
    const t = v.toLowerCase();

    if (step === 1) {
      const n = v.slice(0, 40);
      setName(n);
      setStep(2);
      bot(T.askJob(n));
      return;
    }
    if (step === 2) {
      setStep(0);
      bot(T.done(name, v.slice(0, 60)), { href: "/connexion", label: T.signup });
      return;
    }

    if (t.includes("👤") || t.includes("qui es") || t.includes("qui suis") || t.includes("fondateur") || t.includes("kan la") || t.includes("who are") || t.includes("who am")) {
      bot(T.about, { href: "/connexion", label: T.signup });
      return;
    }
    if (t.includes("document") || t.includes("📄") || /\blan\b/.test(t)) {
      bot(T.docs);
      return;
    }
    if (t.includes("prix") || t.includes("💰") || t.includes("tarif") || t.includes("njëg") || t.includes("price") || t.includes("abonnement")) {
      bot(T.prix, { href: "/app/abonnement", label: T.seePlans });
      return;
    }
    if (t.includes("temps") || t.includes("⏱️") || t.includes("délai") || t.includes("waxtu") || t.includes("time") || t.includes("combien")) {
      bot(T.delai);
      return;
    }
    if (t.includes("cv") || t.includes("🚀") || t.includes("déposer") || t.includes("dossier") || t.includes("upload")) {
      setStep(1);
      bot(T.askName);
      return;
    }
    bot(T.fallback);
  }

  function send(text: string) {
    const v = text.trim();
    if (!v) return;
    setMsgs((m) => [...m, { from: "user", text: v }]);
    setInput("");
    handle(v);
  }

  return (
    <>
      <button className="jj-btn" onClick={toggle} aria-label="Ouvrir l'assistant Jaar Jaarou Pro" aria-expanded={open}>
        {open ? "✕" : "💬"}
      </button>
      {open && (
        <div className="jj-box" role="dialog" aria-label="Assistant Jaar Jaarou Pro">
          <div className="jj-head">
            <strong>Assistant Jaar Jaarou Pro</strong>
            <div className="jj-langs">
              {(["fr", "wo", "en"] as Lang[]).map((l) => (
                <button key={l} className={l === lang ? "on" : ""} onClick={() => changeLang(l)}>
                  {l.toUpperCase()}
                </button>
              ))}
              <button onClick={() => setOpen(false)} aria-label="Fermer">✕</button>
            </div>
          </div>
          <div className="jj-msgs" ref={listRef}>
            {msgs.map((m, i) => (
              <div key={i} className={`jj-msg ${m.from}`}>
                {m.text}
                {m.link && (
                  <a className="jj-link" href={m.link.href}>
                    {m.link.label} →
                  </a>
                )}
              </div>
            ))}
          </div>
          <div className="jj-quick">
            {T.quick.map((q) => (
              <button key={q} onClick={() => send(q)}>
                {q}
              </button>
            ))}
          </div>
          <form
            className="jj-input"
            onSubmit={(e) => {
              e.preventDefault();
              send(input);
            }}
          >
            <input value={input} onChange={(e) => setInput(e.target.value)} placeholder={T.placeholder} maxLength={200} />
            <button type="submit">➤</button>
          </form>
        </div>
      )}
    </>
  );
}
