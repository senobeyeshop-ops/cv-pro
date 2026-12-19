import { notFound } from "next/navigation";
import { supabaseServer } from "@/lib/supabase/server";
import { uuidParam } from "@/lib/validation";
import { Generator } from "./Generator";
import { requireUserPage } from "@/lib/auth";
import { planOf } from "@/lib/plans";
import { parseStoredCv } from "@/lib/cv-model";
import { ownedTemplates } from "@/lib/templates-access";

type Detail = {
  id: string;
  adapted_cv: string | null;
  cover_letter: string | null;
  interview_prep: string | null;
  offer: {
    title: string;
    company: string | null;
    location: string | null;
    url: string;
  } | null;
};

export default async function CandidaturePage({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ achat?: string }>;
}) {
  const [{ id }, { achat }] = await Promise.all([params, searchParams]);
  const parsed = uuidParam.safeParse(id);
  if (!parsed.success) notFound();
  const user = await requireUserPage();
  const supabase = await supabaseServer();
  // RLS : une candidature d'un autre utilisateur renvoie null → 404
  const [{ data }, plan, owned] = await Promise.all([
    supabase
      .from("applications")
      .select(
        "id,adapted_cv,cover_letter,interview_prep,offer:job_offers(title,company,location,url)",
      )
      .eq("id", parsed.data)
      .maybeSingle<Detail>(),
    planOf(user.id),
    ownedTemplates(user.id),
  ]);
  if (!data) notFound();
  const storedCv = parseStoredCv(data.adapted_cv);

  return (
    <main className="container stack">
      <h1 style={{ margin: 0 }}>{data.offer?.title}</h1>
      <p className="muted" style={{ margin: 0 }}>
        {[data.offer?.company, data.offer?.location]
          .filter(Boolean)
          .join(" · ")}
      </p>
      {data.offer?.url && (
        <div>
          <a
            className="btn btn-offer"
            href={data.offer.url}
            target="_blank"
            rel="noopener noreferrer nofollow"
          >
            <span>
              Voir l&apos;annonce et postuler <span aria-hidden="true">↗</span>
            </span>
            <small>
              Génère et télécharge d&apos;abord ton CV adapté et ta lettre de
              motivation
            </small>
          </a>
        </div>
      )}
      {achat === "ok" && (
        <p className="success" style={{ margin: 0 }}>
          Paiement reçu. Ton modèle se débloque dans quelques secondes :
          recharge la page si besoin.
        </p>
      )}
      {achat === "annule" && (
        <p className="muted" style={{ margin: 0 }}>
          Achat annulé. Aucun montant n&apos;a été débité.
        </p>
      )}
      <Generator
        applicationId={data.id}
        offerTitle={data.offer?.title ?? ""}
        initial={{
          cv: storedCv ? "" : (data.adapted_cv ?? ""),
          lettre: data.cover_letter ?? "",
          entretien: data.interview_prep ?? "",
        }}
        initialCv={storedCv}
        isPro={plan === "pro"}
        owned={owned}
      />
    </main>
  );
}
