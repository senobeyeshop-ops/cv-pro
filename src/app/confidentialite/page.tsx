import Link from "next/link";
import { LEGAL } from "@/lib/legal";
import { SiteFooter } from "@/components/SiteFooter";

// Page statique, servie par le CDN
export const dynamic = "force-static";
export const metadata = {
  title: "Politique de confidentialité",
  description:
    "Comment Jaar Jaarou Pro collecte, utilise et protège tes données (CV, parcours, candidatures), et comment les consulter ou les supprimer.",
  alternates: { canonical: "/confidentialite" },
};

const SECTIONS = [
  ["responsable", "Qui est responsable de vos données"],
  ["donnees", "Les données que nous collectons"],
  ["finalites", "Pourquoi nous les utilisons"],
  ["ia", "L'intelligence artificielle"],
  ["acces", "Qui peut y accéder"],
  ["hebergement", "Où elles sont hébergées"],
  ["conservation", "Combien de temps nous les gardons"],
  ["droits", "Vos droits"],
  ["securite", "Comment nous les protégeons"],
  ["cookies", "Cookies et stockage"],
  ["modifications", "Modifications et réclamations"],
] as const;

export default function ConfidentialitePage() {
  const mail = <a href={`mailto:${LEGAL.email}`}>{LEGAL.email}</a>;
  return (
    <>
      <main className="container stack legal" style={{ maxWidth: 820 }}>
        <p style={{ margin: 0 }}>
          <Link href="/">← {LEGAL.service}</Link>
        </p>
        <h1 style={{ margin: 0 }}>Politique de confidentialité</h1>
        <p className="muted" style={{ margin: 0 }}>
          Version {LEGAL.version} — en vigueur le {LEGAL.effective}
        </p>

        <section className="card stack">
          <h2 style={{ margin: 0 }}>L&apos;essentiel en quelques lignes</h2>
          <ul>
            <li>
              Nous utilisons votre CV et vos informations uniquement pour vous
              proposer des offres d&apos;emploi et préparer vos candidatures.
            </li>
            <li>
              Vos données ne sont jamais vendues, ni transmises à un recruteur,
              ni utilisées pour de la publicité. C&apos;est vous qui postulez,
              sur le site de l&apos;annonce.
            </li>
            <li>
              Sans connexion de votre part pendant {LEGAL.inactivityYears} ans,
              votre compte, votre CV et vos candidatures sont supprimés
              automatiquement. Vous êtes prévenu {LEGAL.noticeDays} jours avant.
            </li>
            <li>
              Vous pouvez à tout moment télécharger vos données ou supprimer
              votre compte depuis la page{" "}
              <Link href="/app/mes-donnees">Mes données</Link>, ou nous écrire à{" "}
              {mail}.
            </li>
          </ul>
        </section>

        <nav className="card" aria-label="Sommaire">
          <strong>Sommaire</strong>
          <ol style={{ margin: "8px 0 0" }}>
            {SECTIONS.map(([id, t]) => (
              <li key={id}>
                <a href={`#${id}`}>{t}</a>
              </li>
            ))}
          </ol>
        </nav>

        <section id="responsable" className="stack">
          <h2>1. Qui est responsable de vos données</h2>
          <p>
            Le responsable du traitement est {LEGAL.operator}, éditeur du
            service {LEGAL.service}, {LEGAL.registration}, dont le siège est
            situé {LEGAL.address}.
          </p>
          <p>Pour toute question sur vos données : {mail}.</p>
          <p>
            Cette politique applique la loi sénégalaise n° 2008-12 du 25 janvier
            2008 sur la protection des données à caractère personnel,
            l&apos;Acte additionnel A/SA.1/01/10 de la CEDEAO et, lorsqu&apos;il
            s&apos;applique, le Règlement général européen sur la protection des
            données (RGPD).
          </p>
        </section>

        <section id="donnees" className="stack">
          <h2>2. Les données que nous collectons</h2>
          <div className="table-scroll">
            <table className="legal-table">
              <thead>
                <tr>
                  <th scope="col">Catégorie</th>
                  <th scope="col">Données concernées</th>
                </tr>
              </thead>
              <tbody>
                <tr>
                  <td>Compte</td>
                  <td>
                    Adresse email, mot de passe (enregistré chiffré, jamais
                    lisible par nous), nom si vous le donnez, ou identité Google
                    si vous vous connectez avec Google.
                  </td>
                </tr>
                <tr>
                  <td>CV</td>
                  <td>
                    Le fichier que vous déposez (PDF ou Word), le texte qui en
                    est extrait et un résumé de votre profil.
                  </td>
                </tr>
                <tr>
                  <td>Préférences</td>
                  <td>Pays de recherche et poste visé.</td>
                </tr>
                <tr>
                  <td>Candidatures</td>
                  <td>
                    Offres choisies, CV adapté, lettre de motivation,
                    préparation à l&apos;entretien, modèle de CV choisi et suivi
                    de chaque candidature.
                  </td>
                </tr>
                <tr>
                  <td>Offres proposées</td>
                  <td>
                    Les offres sélectionnées pour vous et leur score de
                    correspondance avec votre profil.
                  </td>
                </tr>
                <tr>
                  <td>Paiements</td>
                  <td>
                    Référence, montant, moyen de paiement (Wave ou Orange
                    Money), date et, si vous déclarez un paiement, le numéro de
                    téléphone utilisé pour payer. Le paiement se fait chez Wave
                    ou Orange Money : nous ne recevons jamais votre code secret.
                  </td>
                </tr>
                <tr>
                  <td>Support</td>
                  <td>
                    Les messages que vous écrivez à l&apos;assistant, traités
                    pour vous répondre sans être enregistrés par nous. Si vous
                    envoyez une demande à notre équipe : son texte, son motif
                    et, sans compte, votre adresse email.
                  </td>
                </tr>
                <tr>
                  <td>Utilisation de l&apos;IA</td>
                  <td>
                    Le volume de texte traité à chaque génération, pour
                    appliquer les quotas de votre formule.
                  </td>
                </tr>
                <tr>
                  <td>Données techniques</td>
                  <td>
                    Adresse IP dans les journaux de l&apos;hébergeur, cookies de
                    session, mesures de rapidité des pages (anonymes).
                  </td>
                </tr>
              </tbody>
            </table>
          </div>
          <p>
            Nous ne demandons aucune donnée sur votre santé, votre religion, vos
            opinions, votre origine ou votre situation familiale. Évitez de les
            faire figurer dans votre CV si elles ne sont pas utiles au poste.
          </p>
        </section>

        <section id="finalites" className="stack">
          <h2>3. Pourquoi nous les utilisons</h2>
          <div className="table-scroll">
            <table className="legal-table">
              <thead>
                <tr>
                  <th scope="col">Objectif</th>
                  <th scope="col">Base légale</th>
                </tr>
              </thead>
              <tbody>
                <tr>
                  <td>Créer et gérer votre compte</td>
                  <td>
                    L&apos;exécution du contrat (nos conditions
                    d&apos;utilisation)
                  </td>
                </tr>
                <tr>
                  <td>
                    Analyser votre CV et vous proposer les offres qui
                    correspondent à votre profil
                  </td>
                  <td>L&apos;exécution du contrat</td>
                </tr>
                <tr>
                  <td>
                    Rédiger votre CV adapté, votre lettre et votre préparation à
                    l&apos;entretien, à votre demande
                  </td>
                  <td>L&apos;exécution du contrat</td>
                </tr>
                <tr>
                  <td>Répondre à vos questions et traiter vos demandes</td>
                  <td>L&apos;exécution du contrat ou notre intérêt légitime</td>
                </tr>
                <tr>
                  <td>Encaisser vos paiements et tenir notre comptabilité</td>
                  <td>
                    L&apos;exécution du contrat et nos obligations légales
                  </td>
                </tr>
                <tr>
                  <td>
                    Vous envoyer les emails liés au service (CV analysé, préavis
                    de suppression)
                  </td>
                  <td>L&apos;exécution du contrat</td>
                </tr>
                <tr>
                  <td>
                    Protéger le service contre les abus (limites de tentatives,
                    quotas)
                  </td>
                  <td>Notre intérêt légitime</td>
                </tr>
              </tbody>
            </table>
          </div>
          <p>
            <strong>
              Vos données ne sont jamais vendues ni utilisées pour de la
              publicité.
            </strong>
          </p>
        </section>

        <section id="ia" className="stack">
          <h2>4. L&apos;intelligence artificielle</h2>
          <p>
            Pour analyser votre CV et rédiger vos documents, le texte de votre
            CV et celui de l&apos;offre sont envoyés à notre fournisseur
            d&apos;intelligence artificielle : {LEGAL.aiProviders}. Nous ne lui transmettons ni
            votre email, ni votre mot de passe, ni vos paiements.
          </p>
          <p>
            L&apos;assistant du site utilise le même fournisseur pour comprendre vos
            questions. Avant l&apos;envoi, les adresses email, numéros de
            téléphone, références et codes reconnus dans vos messages sont
            masqués automatiquement. Ce filtre ne peut pas tout détecter :
            n&apos;écrivez jamais de mot de passe ni de code secret. Les
            informations de votre compte affichées dans la conversation ne sont
            pas transmises à l&apos;IA. Une personne traite toute demande que
            vous envoyez à notre équipe.
          </p>
          <p>
            Le score de correspondance entre votre profil et une offre est
            calculé automatiquement. Il sert seulement à classer les offres pour
            vous : il n&apos;est transmis à aucun employeur et ne décide de rien
            à votre place. Relisez toujours les documents générés avant de les
            envoyer.
          </p>
        </section>

        <section id="acces" className="stack">
          <h2>5. Qui peut y accéder</h2>
          <ul>
            <li>
              Vous seul avez accès à votre CV, vos candidatures et vos documents
              dans votre espace.
            </li>
            <li>
              L&apos;administrateur du service, uniquement pour résoudre un
              problème technique ou répondre à votre demande.
            </li>
            <li>
              Nos prestataires techniques, qui agissent sur nos instructions :
              Supabase (base de données, comptes et stockage des CV), Netlify
              (hébergement du site), Groq et Mistral AI (intelligence artificielle), Wave et
              Orange Money (paiements), n8n (transmission technique des
              demandes de paiement et des alertes) et Resend (envoi des emails).
            </li>
            <li>Les administrations, lorsque la loi l&apos;exige.</li>
          </ul>
          <p>
            Les offres d&apos;emploi affichées proviennent de sites publics
            (emploidakar.com, senjob.com, concoursn.com, emploisenegal.com,
            goafricaonline.com, malibaara.com, educarriere.ci, Adzuna).
            Nous ne leur envoyons aucune donnée vous concernant : vous postulez
            vous-même sur leur site.
          </p>
        </section>

        <section id="hebergement" className="stack">
          <h2>6. Où elles sont hébergées</h2>
          <p>
            Nos prestataires techniques hébergent les données sur des serveurs
            situés hors du Sénégal, notamment en Europe et aux États-Unis. Ces
            transferts sont encadrés par les engagements de sécurité et de
            confidentialité de chaque prestataire. Ils relèvent de la loi n°
            2008-12, dont la Commission de protection des Données personnelles
            (CDP) contrôle l&apos;application
            {LEGAL.cdpReceipt ? ` (récépissé n° ${LEGAL.cdpReceipt})` : ""}.
          </p>
        </section>

        <section id="conservation" className="stack">
          <h2>7. Combien de temps nous les gardons</h2>
          <div className="table-scroll">
            <table className="legal-table">
              <thead>
                <tr>
                  <th scope="col">Données</th>
                  <th scope="col">Durée de conservation</th>
                </tr>
              </thead>
              <tbody>
                <tr>
                  <td>
                    Compte, CV, préférences, candidatures et documents générés
                  </td>
                  <td>
                    {LEGAL.inactivityYears} ans après votre dernière connexion.
                    Un email de préavis vous est envoyé {LEGAL.noticeDays} jours
                    avant : il suffit de vous reconnecter pour les garder.
                  </td>
                </tr>
                <tr>
                  <td>Suppression à votre demande</td>
                  <td>Immédiate, fichiers CV compris.</td>
                </tr>
                <tr>
                  <td>Paiements</td>
                  <td>
                    10 ans (obligation comptable OHADA). Après la suppression de
                    votre compte, ils ne sont plus rattachés à votre personne.
                  </td>
                </tr>
                <tr>
                  <td>Demandes envoyées à notre équipe</td>
                  <td>
                    {LEGAL.ticketMonths} mois, ou jusqu&apos;à la suppression de
                    votre compte.
                  </td>
                </tr>
                <tr>
                  <td>Utilisation de l&apos;IA</td>
                  <td>13 mois, puis effacée.</td>
                </tr>
                <tr>
                  <td>
                    Données techniques (limites de tentatives, tâches internes)
                  </td>
                  <td>De 24 heures à 7 jours.</td>
                </tr>
                <tr>
                  <td>Journal des suppressions</td>
                  <td>
                    Il garde seulement une empreinte anonyme et la date, pour
                    prouver que la suppression a eu lieu.
                  </td>
                </tr>
              </tbody>
            </table>
          </div>
          <p>
            La suppression est automatique : nos systèmes vérifient chaque jour
            les comptes arrivés au terme de leur durée de conservation.
          </p>
        </section>

        <section id="droits" className="stack">
          <h2>8. Vos droits</h2>
          <p>Vous pouvez à tout moment :</p>
          <ul>
            <li>accéder à vos données et en obtenir une copie ;</li>
            <li>les faire corriger ou compléter ;</li>
            <li>les faire supprimer ;</li>
            <li>
              vous opposer à leur utilisation ou retirer votre accord, sans que
              cela remette en cause ce qui a été fait avant.
            </li>
          </ul>
          <p>
            <strong>Comment faire :</strong> depuis la page{" "}
            <Link href="/app/mes-donnees">Mes données</Link>, vous téléchargez
            une copie complète de vos données et vous supprimez votre compte en
            quelques clics. Vous pouvez aussi écrire à {mail} avec
            l&apos;adresse email de votre compte. Nous vous répondons au plus
            tard sous un mois.
          </p>
        </section>

        <section id="securite" className="stack">
          <h2>9. Comment nous les protégeons</h2>
          <ul>
            <li>Les échanges avec le site sont chiffrés (HTTPS).</li>
            <li>
              Chaque utilisateur ne peut lire que ses propres données ; ce
              contrôle est appliqué directement par la base de données.
            </li>
            <li>
              Les CV sont stockés dans un espace privé, inaccessible au public.
            </li>
            <li>
              Les tentatives de connexion et les appels au service sont limités
              pour empêcher les abus.
            </li>
            <li>
              Chaque suppression de compte est tracée dans un journal interne,
              sans donnée personnelle.
            </li>
          </ul>
          <p>
            En cas de violation de données présentant un risque pour vous, nous
            vous prévenons et informons la CDP dans les meilleurs délais.
          </p>
        </section>

        <section id="cookies" className="stack">
          <h2>10. Cookies et stockage</h2>
          <p>
            Le site n&apos;utilise ni cookies publicitaires ni traceurs de
            mesure d&apos;audience. Il utilise seulement des cookies de session,
            indispensables pour vous garder connecté, et mesure de façon anonyme
            la rapidité des pages pour les améliorer. Ces informations ne sont
            jamais partagées.
          </p>
        </section>

        <section id="modifications" className="stack">
          <h2>11. Modifications et réclamations</h2>
          <p>
            Cette politique peut évoluer. La date de version en haut de page
            indique la dernière mise à jour. En cas de changement important,
            nous vous en informons.
          </p>
          <p>
            Si vous estimez que vos droits ne sont pas respectés, vous pouvez
            saisir la Commission de protection des Données personnelles (CDP) du
            Sénégal, sur{" "}
            <a
              href="https://www.cdp.sn"
              target="_blank"
              rel="noopener noreferrer"
            >
              www.cdp.sn
            </a>
            . Si vous résidez dans un autre pays, vous pouvez aussi saisir
            l&apos;autorité de votre pays, comme l&apos;APDP au Mali ou
            l&apos;ARTCI en Côte d&apos;Ivoire.
          </p>
        </section>

        <section className="card stack">
          <strong>Nous contacter</strong>
          <span>
            {LEGAL.operator} — {LEGAL.address}
          </span>
          <span>{mail}</span>
        </section>
      </main>
      <SiteFooter />
    </>
  );
}
