"use client";

/** Règle 17 : message générique ; le détail technique n'est jamais affiché (Next masque déjà le message en production). */
export default function ErrorPage({ reset }: { error: Error & { digest?: string }; reset: () => void }) {
  return (
    <main className="container stack" style={{ maxWidth: 520 }}>
      <h1>Une erreur est survenue</h1>
      <p className="muted">Ce n&apos;est pas de ta faute. Réessaie dans un instant.</p>
      <button className="btn" onClick={reset}>Réessayer</button>
    </main>
  );
}
