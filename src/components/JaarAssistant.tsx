"use client";

/**
 * JAAR-JAAROU PRO — Assistant V4.
 * Questions libres : agent IA (/api/support), qui peut afficher une carte du compte, un bouton,
 * ou un résumé à envoyer à Mbaye. Sujets rapides et pannes : réponses locales par mots-clés, sans IA.
 * Aucun HTML injecté : tout est rendu en texte.
 * Les prix viennent de src/lib/plans.ts via le layout : ils restent toujours à jour.
 */
import { useEffect, useId, useRef, useState, type FormEvent } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { PAGES, type Brouillon, type SupportReply } from "@/lib/support/types";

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
type Msg = {
  from: "bot" | "user";
  text: string;
  link?: { href: string; label: string };
  /** Réponse de l'agent : cartes du compte, boutons, résumé à envoyer. */
  reply?: Pick<SupportReply, "cards" | "pages" | "draft"> & { connected: boolean };
  /** Exclu de l'historique envoyé à l'IA (accueil, erreurs, confirmations). */
  local?: boolean;
};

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
      ai: "Assistant IA : il peut se tromper. N'écris jamais de mot de passe ni de code.",
      privacy: "Confidentialité",
      typing: "L'assistant écrit…",
      tooMany: "Tu as envoyé beaucoup de messages. Réessaie un peu plus tard.",
      ticket: {
        title: "Message pour Mbaye (pas encore envoyé)",
        email: "Ton email, pour la réponse",
        send: "Envoyer",
        sending: "Envoi…",
        sent: (n: number) => `C'est envoyé. Ta demande porte le n° ${n}. Mbaye te répondra par email.`,
        error: "L'envoi a échoué. Réessaie dans un instant.",
      },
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
      ai: "Assistant IA la : mën na juum. Bul bind mukk sa mot de passe walla sa code.",
      privacy: "Confidentialité",
      typing: "Mu ngi bind…",
      tooMany: "Yónnee nga message yu bare. Jéemaatal ci kanam.",
      ticket: {
        title: "Message ngir Mbaye (yónneeguñu ko)",
        email: "Sa email, ngir tontu bi",
        send: "Yónnee",
        sending: "Mu ngi dem…",
        sent: (n: number) => `Yónnee nañu ko. Sa demande mooy n° ${n}. Mbaye dina la tontu ci email.`,
        error: "Yónnee bi antuwul. Jéemaatal.",
      },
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
      ai: "AI assistant: it can make mistakes. Never type a password or code.",
      privacy: "Privacy",
      typing: "The assistant is typing…",
      tooMany: "You have sent a lot of messages. Try again a little later.",
      ticket: {
        title: "Message for Mbaye (not sent yet)",
        email: "Your email, for the reply",
        send: "Send",
        sending: "Sending…",
        sent: (n: number) => `Sent. Your request is no. ${n}. Mbaye will reply by email.`,
        error: "Sending failed. Please try again.",
      },
      placeholder: "Type your message…",
      quick: ["👤 Who am I?", "📄 Documents", "⏱️ Timing", "💰 Prices", "🚀 Upload my CV"],
    },
  }[lang];

  return { ...all, prix };
}

type T = ReturnType<typeof texts>;

/** Résumé préparé par l'agent : rien ne part tant que le client n'a pas relu et appuyé sur « Envoyer ». */
function TicketForm({ draft, connected, t }: { draft: Brouillon; connected: boolean; t: T["ticket"] }) {
  const [state, setState] = useState<{ busy?: boolean; error?: string; number?: number }>({});
  const id = useId();
  if (state.number) return <p className="jj-ticket" role="status">{t.sent(state.number)}</p>;

  async function submit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const form = new FormData(e.currentTarget);
    setState({ busy: true });
    try {
      const res = await fetch("/api/support/tickets", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          motif: draft.motif,
          urgence: draft.urgence,
          resume: form.get("resume"),
          ...(connected ? {} : { email: form.get("email") }),
        }),
      });
      const data = (await res.json().catch(() => ({}))) as { number?: number; error?: string };
      setState(res.ok && data.number ? { number: data.number } : { error: (res.status < 500 && data.error) || t.error });
    } catch {
      setState({ error: t.error });
    }
  }

  return (
    <form className="jj-ticket" onSubmit={submit}>
      <label htmlFor={`${id}-r`}>{t.title}</label>
      <textarea id={`${id}-r`} name="resume" defaultValue={draft.resume} rows={4} minLength={5} maxLength={500} required />
      {!connected && (
        <>
          <label htmlFor={`${id}-e`}>{t.email}</label>
          <input id={`${id}-e`} name="email" type="email" autoComplete="email" maxLength={254} required />
        </>
      )}
      {state.error && <span className="error" role="alert">{state.error}</span>}
      <button type="submit" disabled={state.busy}>{state.busy ? t.sending : t.send}</button>
    </form>
  );
}

export function JaarAssistant({ prices }: { prices: AssistantPrices }) {
  const pathname = usePathname();
  const [open, setOpen] = useState(false);
  const [lang, setLang] = useState<Lang>("fr");
  const [msgs, setMsgs] = useState<Msg[]>([]);
  const [step, setStep] = useState(0);
  const [name, setName] = useState("");
  const [input, setInput] = useState("");
  const [busy, setBusy] = useState(false);
  const listRef = useRef<HTMLDivElement>(null);

  const T = texts(lang, prices);

  useEffect(() => {
    listRef.current?.scrollTo({ top: listRef.current.scrollHeight });
  }, [msgs, busy]);

  // Pas d'assistant dans l'espace d'administration.
  if (pathname?.startsWith("/admin")) return null;

  const bot = (text: string, link?: Msg["link"]) => setMsgs((m) => [...m, { from: "bot", text, link, local: true }]);

  function changeLang(l: Lang) {
    setLang(l);
    setStep(0);
    setMsgs([{ from: "bot", text: texts(l, prices).welcome, local: true }]);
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

  /** Question libre : agent IA. Si l'agent est indisponible, on répond par mots-clés. */
  async function ask(v: string) {
    setBusy(true);
    const messages = [...msgs.filter((m) => !m.local), { from: "user" as const, text: v }]
      .slice(-12)
      .map((m) => ({ role: m.from === "user" ? "user" : "assistant", content: m.text }));
    try {
      const res = await fetch("/api/support", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ messages }),
      });
      if (res.status === 429) {
        bot(T.tooMany);
      } else if (!res.ok) {
        handle(v);
      } else {
        const r = (await res.json()) as SupportReply & { connected: boolean };
        setMsgs((m) => [...m, { from: "bot", text: r.text, reply: r }]);
      }
    } catch {
      handle(v);
    }
    setBusy(false);
  }

  function send(text: string, quick = false) {
    const v = text.trim();
    if (!v || busy) return;
    const local = quick || step > 0; // sujets rapides et dépôt de CV guidé : réponses locales
    setMsgs((m) => [...m, { from: "user", text: v, local }]);
    setInput("");
    if (local) handle(v);
    else void ask(v);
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
          <div className="jj-msgs" ref={listRef} role="log" aria-live="polite">
            {msgs.map((m, i) => (
              <div key={i} className={`jj-msg ${m.from}`}>
                {m.text}
                {m.link && (
                  <a className="jj-link" href={m.link.href}>
                    {m.link.label} →
                  </a>
                )}
                {m.reply?.cards.map((c) => (
                  <div key={c.kind} className="jj-card">
                    <strong>{c.title}</strong>
                    {c.lines.map((l) => (
                      <span key={l}>{l}</span>
                    ))}
                  </div>
                ))}
                {m.reply?.pages.map((p) => (
                  <a key={p} className="jj-link" href={PAGES[p].href}>
                    {PAGES[p].label} →
                  </a>
                ))}
                {m.reply?.draft && <TicketForm draft={m.reply.draft} connected={m.reply.connected} t={T.ticket} />}
              </div>
            ))}
            {busy && <div className="jj-msg bot muted">{T.typing}</div>}
          </div>
          <div className="jj-quick">
            {T.quick.map((q) => (
              <button key={q} onClick={() => send(q, true)} disabled={busy}>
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
            <input value={input} onChange={(e) => setInput(e.target.value)} placeholder={T.placeholder} aria-label={T.placeholder} maxLength={500} />
            <button type="submit" disabled={busy} aria-label={T.ticket.send}>➤</button>
          </form>
          <p className="jj-note">
            {T.ai} <Link href="/confidentialite#ia">{T.privacy}</Link>
          </p>
        </div>
      )}
    </>
  );
}
