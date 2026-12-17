"use client";
import { createContext, useContext, useEffect, useRef, useState, type FormEvent, type ReactNode } from "react";
import { useRouter } from "next/navigation";

type Interval = "month" | "quarter" | "semester" | "year";
type Method = "wave" | "orange_money";

/** Réponse de /api/abonnement/checkout en mode paiement manuel (PAYMENT_PROVIDER=manual). */
type ManualCheckout = {
  mode: "manual";
  interval: Interval;
  name: string;
  amountXof: number;
  wave: { url: string; qr: string };
  orangeMoney: { url: string; qr: string };
  /** PAYMENT_PROVIDER=wave : le bouton Wave ouvre Wave Checkout, l'accès Pro s'active automatiquement. */
  waveApi?: boolean;
};

type Billing = {
  busy: Interval | null;
  error: string | null;
  start: (interval: Interval) => Promise<void>;
};

const BillingContext = createContext<Billing | null>(null);

const FALLBACK =
  "Le paiement n'a pas pu être ouvert. Aucun montant n'a été débité. Réessaie dans quelques minutes.";
const fcfa = (n: number) => `${n.toLocaleString("fr-FR")} FCFA`;

function errorFrom(res: Response, data: { error?: string }) {
  if (res.status === 401) return "Ta session a expiré. Reconnecte-toi puis réessaie.";
  return data.error && res.status !== 500 ? data.error : FALLBACK;
}

/**
 * Partage l'état de paiement entre toutes les formules : un seul paiement ouvert à la fois
 * et un seul message d'erreur pour toute la page, même si plusieurs boutons ont été cliqués.
 * Paiement manuel : ouvre une fenêtre avec les liens Wave / Orange Money puis le formulaire « J'ai payé ».
 * PayTech (si réactivé) : redirection vers la page de paiement.
 */
export function BillingProvider({ children }: { children: ReactNode }) {
  const [busy, setBusy] = useState<Interval | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [manual, setManual] = useState<ManualCheckout | null>(null);

  async function start(interval: Interval) {
    if (busy) return;
    setBusy(interval);
    setError(null);
    try {
      const res = await fetch("/api/abonnement/checkout", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ interval }),
      });
      const data = (await res.json().catch(() => ({}))) as Partial<ManualCheckout> & { url?: string; error?: string };
      if (res.ok && data.mode === "manual") {
        setManual(data as ManualCheckout);
      } else if (res.ok && data.url) {
        window.location.assign(data.url);
        return; // on garde le bouton en « Ouverture du paiement… » pendant la redirection
      } else {
        setError(errorFrom(res, data));
      }
    } catch {
      setError("Connexion impossible. Vérifie ta connexion internet puis réessaie.");
    }
    setBusy(null);
  }

  return (
    <BillingContext.Provider value={{ busy, error, start }}>
      {error && (
        <p className="error" role="alert" aria-live="assertive" style={{ margin: 0 }}>
          {error}
        </p>
      )}
      {children}
      {manual && <ManualPaymentDialog checkout={manual} onClose={() => setManual(null)} />}
    </BillingContext.Provider>
  );
}

/**
 * Bouton de paiement d'une formule Pro. Le navigateur n'envoie que la durée choisie :
 * le prix est fixé côté serveur. Paiement unique, sans renouvellement automatique.
 */
export function PlanButton({
  interval,
  label,
  primary,
}: {
  interval: Interval;
  label: string;
  primary?: boolean;
}) {
  const billing = useContext(BillingContext);
  if (!billing) throw new Error("PlanButton doit être placé dans <BillingProvider>");
  const { busy, start } = billing;

  return (
    <button
      className={`btn ${primary ? "" : "secondary"}`}
      style={{ justifyContent: "center" }}
      disabled={busy !== null}
      aria-busy={busy === interval}
      onClick={() => start(interval)}
    >
      {busy === interval ? "Ouverture du paiement…" : label}
    </button>
  );
}

/** Étape 1 : payer via Wave ou Orange Money. Étape 2 : déclarer le paiement (« J'ai payé »). */
function ManualPaymentDialog({ checkout, onClose }: { checkout: ManualCheckout; onClose: () => void }) {
  const ref = useRef<HTMLDialogElement>(null);
  const router = useRouter();
  const [step, setStep] = useState<"pay" | "declare" | "done">("pay");
  const [method, setMethod] = useState<Method>(checkout.waveApi ? "orange_money" : "wave");
  const [waveBusy, setWaveBusy] = useState(false);
  const [waveError, setWaveError] = useState<string | null>(null);
  const [sending, setSending] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);
  const amount = fcfa(checkout.amountXof);

  useEffect(() => {
    const d = ref.current;
    if (d && !d.open) d.showModal();
  }, []);

  /** API Wave : crée la session côté serveur puis redirige vers la page de paiement Wave. */
  async function payWithWave() {
    if (waveBusy) return;
    setWaveBusy(true);
    setWaveError(null);
    try {
      const res = await fetch("/api/abonnement/checkout", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ interval: checkout.interval, pay: "wave" }),
      });
      const data = (await res.json().catch(() => ({}))) as { url?: string; error?: string };
      if (res.ok && data.url) {
        window.location.assign(data.url);
        return; // le bouton reste en « Ouverture de Wave… » pendant la redirection
      }
      setWaveError(errorFrom(res, data));
    } catch {
      setWaveError("Connexion impossible. Vérifie ta connexion internet puis réessaie.");
    }
    setWaveBusy(false);
  }

  function close() {
    ref.current?.close();
  }

  async function submit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (sending) return;
    const form = new FormData(e.currentTarget);
    setSending(true);
    setFormError(null);
    try {
      const res = await fetch("/api/abonnement/paiement", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          interval: checkout.interval,
          method: form.get("method"),
          phone: String(form.get("phone") ?? ""),
          reference: String(form.get("reference") ?? ""),
        }),
      });
      const data = (await res.json().catch(() => ({}))) as { error?: string };
      if (res.ok) {
        setStep("done");
        router.refresh(); // la page Abonnement affiche « Paiement en cours de vérification »
      } else {
        setFormError(
          res.status === 401
            ? "Ta session a expiré. Reconnecte-toi puis réessaie."
            : data.error && res.status !== 500
              ? data.error
              : "L'envoi a échoué. Réessaie dans un instant.",
        );
      }
    } catch {
      setFormError("Connexion impossible. Vérifie ta connexion internet puis réessaie.");
    }
    setSending(false);
  }

  return (
    <dialog ref={ref} className="pay-dialog" onClose={onClose} aria-labelledby="pay-title">
      <div className="stack">
        <div className="row" style={{ justifyContent: "space-between", alignItems: "flex-start" }}>
          <h2 id="pay-title" style={{ margin: 0, fontSize: 20 }}>
            {step === "done" ? "Paiement envoyé" : `${checkout.name} : ${amount}`}
          </h2>
          <button type="button" className="pay-close" onClick={close} aria-label="Fermer">
            ×
          </button>
        </div>

        {step === "pay" && (
          <>
            <p className="pay-amount">
              Montant exact à payer : <strong>{amount}</strong>
            </p>
            <div className="pay-options">
              {checkout.waveApi ? (
                <section className="pay-option">
                  <button
                    type="button"
                    className="btn pay-btn pay-wave"
                    onClick={payWithWave}
                    disabled={waveBusy}
                    aria-busy={waveBusy}
                  >
                    {waveBusy ? "Ouverture de Wave…" : "Payer avec Wave"}
                  </button>
                  <p className="muted" style={{ margin: 0 }}>
                    Le montant de {amount} est déjà rempli. Ton accès Pro s&apos;active automatiquement après le
                    paiement, sans rien déclarer.
                  </p>
                  {waveError && (
                    <p className="error" role="alert" style={{ margin: 0 }}>
                      {waveError}
                    </p>
                  )}
                </section>
              ) : (
              <section className="pay-option">
                <a
                  className="btn pay-btn pay-wave"
                  href={checkout.wave.url}
                  target="_blank"
                  rel="noopener noreferrer"
                  onClick={() => setMethod("wave")}
                >
                  Payer avec Wave
                </a>
                <p className="muted" style={{ margin: 0 }}>
                  Le montant de {amount} est déjà rempli.
                </p>
                {/* eslint-disable-next-line @next/next/no-img-element -- QR code en data URL généré côté serveur */}
                <img src={checkout.wave.qr} alt={`QR code Wave pour payer ${amount}`} width={168} height={168} className="pay-qr" />
                <span className="muted pay-qr-hint">Sur ordinateur : scanne ce code avec l&apos;appli Wave.</span>
              </section>
              )}
              <section className="pay-option">
                <a
                  className="btn pay-btn pay-orange"
                  href={checkout.orangeMoney.url}
                  target="_blank"
                  rel="noopener noreferrer"
                  onClick={() => setMethod("orange_money")}
                >
                  Payer avec Orange Money
                </a>
                <p style={{ margin: 0 }}>
                  Saisis toi-même le montant : <strong>{amount}</strong>
                </p>
                {/* eslint-disable-next-line @next/next/no-img-element -- QR code en data URL généré côté serveur */}
                <img src={checkout.orangeMoney.qr} alt="QR code Orange Money" width={168} height={168} className="pay-qr" />
                <span className="muted pay-qr-hint">Sur ordinateur : scanne ce code avec Orange Money (Max it).</span>
              </section>
            </div>
            <p className="muted" style={{ margin: 0 }}>
              {checkout.waveApi
                ? "Avec Orange Money : une fois le paiement fait, garde le reçu, tu auras besoin de la référence de la transaction."
                : "Une fois le paiement fait, garde le reçu : tu auras besoin de la référence de la transaction."}
            </p>
            <div className="row" style={{ justifyContent: "flex-end" }}>
              <button type="button" className="btn secondary" onClick={close}>
                Annuler
              </button>
              <button type="button" className="btn" onClick={() => setStep("declare")}>
                {checkout.waveApi ? "J'ai payé avec Orange Money" : "J'ai payé"}
              </button>
            </div>
          </>
        )}

        {step === "declare" && (
          <form className="stack" onSubmit={submit}>
            <p className="muted" style={{ margin: 0 }}>
              Indique les informations de ton paiement : on le vérifie puis on active ton accès Pro.
            </p>
            <fieldset className="pay-methods">
              <legend>Moyen de paiement utilisé</legend>
              {!checkout.waveApi && (
                <label>
                  <input type="radio" name="method" value="wave" checked={method === "wave"} onChange={() => setMethod("wave")} />{" "}
                  Wave
                </label>
              )}
              <label>
                <input
                  type="radio"
                  name="method"
                  value="orange_money"
                  checked={method === "orange_money"}
                  onChange={() => setMethod("orange_money")}
                />{" "}
                Orange Money
              </label>
            </fieldset>
            <label className="stack" style={{ gap: 4 }}>
              <span>Numéro de téléphone utilisé pour payer</span>
              <input
                className="input"
                name="phone"
                type="tel"
                inputMode="tel"
                autoComplete="tel"
                required
                maxLength={20}
                placeholder="77 123 45 67"
              />
            </label>
            <label className="stack" style={{ gap: 4 }}>
              <span>Référence / ID de la transaction</span>
              <input
                className="input"
                name="reference"
                required
                minLength={4}
                maxLength={64}
                autoComplete="off"
                spellCheck={false}
                placeholder={method === "wave" ? "Ex. : T_ABCD1234EFGH" : "Ex. : MP241214.1234.A56789"}
              />
              <span className="muted" style={{ fontSize: 14 }}>
                Elle figure sur le reçu ou le SMS de confirmation de {method === "wave" ? "Wave" : "Orange Money"}.
              </span>
            </label>
            <label className="stack" style={{ gap: 4 }}>
              <span>Montant payé</span>
              <input className="input" name="amount" value={amount} readOnly aria-readonly="true" />
            </label>
            {formError && (
              <p className="error" role="alert" style={{ margin: 0 }}>
                {formError}
              </p>
            )}
            <div className="row" style={{ justifyContent: "space-between" }}>
              <button type="button" className="btn secondary" onClick={() => setStep("pay")} disabled={sending}>
                ← Retour au paiement
              </button>
              <button className="btn" disabled={sending} aria-busy={sending}>
                {sending ? "Envoi…" : "Envoyer"}
              </button>
            </div>
          </form>
        )}

        {step === "done" && (
          <>
            <p className="success" style={{ margin: 0 }}>
              Merci ! Ton paiement est en cours de vérification. Ton accès Pro est activé dès qu&apos;il est validé,
              en général sous 24 h.
            </p>
            <div className="row" style={{ justifyContent: "flex-end" }}>
              <button type="button" className="btn" onClick={close}>
                Fermer
              </button>
            </div>
          </>
        )}
      </div>
    </dialog>
  );
}
