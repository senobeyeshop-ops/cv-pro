"use client";
import { useState } from "react";
import { useRouter } from "next/navigation";

const MAX = 10 * 1024 * 1024;
const ACCEPT = ".pdf,.docx,application/pdf,application/vnd.openxmlformats-officedocument.wordprocessingml.document";

/** Contrôle côté navigateur pour le confort ; le serveur refait TOUS les contrôles (règle 11). */
export function CvUpload() {
  const router = useRouter();
  const [msg, setMsg] = useState<{ ok?: string; error?: string }>({});
  const [busy, setBusy] = useState(false);

  async function onChange(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file) return;
    if (file.size > MAX) return setMsg({ error: "10 Mo maximum" });
    if (!/\.(pdf|docx)$/i.test(file.name)) return setMsg({ error: "Formats acceptés : PDF ou Word (.docx)" });
    setBusy(true);
    setMsg({});
    const fd = new FormData();
    fd.append("file", file);
    const res = await fetch("/api/cv", { method: "POST", body: fd });
    const body = await res.json().catch(() => ({}));
    setBusy(false);
    if (!res.ok) return setMsg({ error: body.error ?? "Envoi impossible" });
    setMsg({ ok: "CV reçu. L'analyse se fait en arrière-plan, tu peux continuer." });
    router.refresh();
  }

  return (
    <label className="card stack" style={{ borderStyle: "dashed", cursor: "pointer", textAlign: "center" }}>
      <strong>{busy ? "Envoi en cours…" : "Dépose ton CV"}</strong>
      <span className="muted">PDF ou Word, 10 Mo maximum</span>
      <input type="file" accept={ACCEPT} onChange={onChange} disabled={busy} hidden />
      {msg.error && <span className="error" role="alert">{msg.error}</span>}
      {msg.ok && <span className="success" role="status">{msg.ok}</span>}
    </label>
  );
}
