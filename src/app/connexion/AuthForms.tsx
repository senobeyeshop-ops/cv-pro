"use client";
import { useActionState, useState } from "react";
import { signIn, signUp, magicLink, resetPassword, signInWithGoogle, type FormState } from "./actions";

type Mode = "signin" | "signup" | "magic" | "reset";
const ACTIONS = { signin: signIn, signup: signUp, magic: magicLink, reset: resetPassword };
const LABEL = { signin: "Se connecter", signup: "Créer mon compte", magic: "Recevoir un lien", reset: "Réinitialiser" };

export function AuthForms({ initialMode }: { initialMode: Mode }) {
  const [mode, setMode] = useState<Mode>(initialMode);
  return (
    <div className="stack">
      <Form key={mode} mode={mode} />
      <form action={signInWithGoogle}>
        <button className="btn secondary" style={{ width: "100%", justifyContent: "center" }}>Continuer avec Google</button>
      </form>
      <div className="row muted" style={{ fontSize: 14 }}>
        {mode !== "signin" && <button className="btn secondary" onClick={() => setMode("signin")}>Connexion</button>}
        {mode !== "signup" && <button className="btn secondary" onClick={() => setMode("signup")}>Inscription</button>}
        {mode !== "magic" && <button className="btn secondary" onClick={() => setMode("magic")}>Lien magique</button>}
        {mode !== "reset" && <button className="btn secondary" onClick={() => setMode("reset")}>Mot de passe oublié</button>}
      </div>
    </div>
  );
}

function Form({ mode }: { mode: Mode }) {
  const [state, action, pending] = useActionState<FormState, FormData>(ACTIONS[mode], {});
  return (
    <form action={action} className="card stack">
      {mode === "signup" && <input className="input" name="fullName" placeholder="Nom complet" required maxLength={120} autoComplete="name" />}
      <input className="input" name="email" type="email" placeholder="Email" required maxLength={254} autoComplete="email" />
      {(mode === "signin" || mode === "signup") && (
        <input
          className="input"
          name="password"
          type="password"
          placeholder="Mot de passe"
          required
          minLength={mode === "signup" ? 10 : 1}
          maxLength={128}
          autoComplete={mode === "signup" ? "new-password" : "current-password"}
        />
      )}
      <button className="btn" disabled={pending}>{pending ? "Envoi…" : LABEL[mode]}</button>
      {state.error && <p className="error" role="alert">{state.error}</p>}
      {state.ok && <p className="success" role="status">{state.ok}</p>}
    </form>
  );
}
