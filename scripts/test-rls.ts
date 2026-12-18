/**
 * Test des règles d'accès sur un Postgres local (pas sur Supabase).
 *   DATABASE_URL_TEST=postgres://postgres:postgres@localhost:5432/postgres npm run test:rls
 * Crée une base jetable, applique le stub Supabase + les migrations + le seed,
 * puis vérifie qu'un second utilisateur ne récupère RIEN des données du premier.
 */
import { readFileSync, readdirSync } from "node:fs";
import { join } from "node:path";
import { Client } from "pg";

const adminUrl = process.env.DATABASE_URL_TEST;
if (!adminUrl) throw new Error("DATABASE_URL_TEST manquant");
if (/supabase\.(co|com)/.test(adminUrl)) throw new Error("Refus : ce test ne tourne jamais sur une base Supabase réelle");

const DB = "cvmove_rls_test";
let failures = 0;
function check(label: string, ok: boolean) {
  console.log(`${ok ? "✔" : "✘"} ${label}`);
  if (!ok) failures++;
}

async function main() {
  const admin = new Client({ connectionString: adminUrl });
  await admin.connect();
  await admin.query(`drop database if exists ${DB}`);
  await admin.query(`create database ${DB}`);
  await admin.end();

  const url = new URL(adminUrl!);
  url.pathname = `/${DB}`;
  const db = new Client({ connectionString: url.toString() });
  await db.connect();

  const root = join(__dirname, "..", "supabase");
  await db.query(readFileSync(join(root, "tests", "supabase-stub.sql"), "utf8"));
  for (const f of readdirSync(join(root, "migrations")).sort()) {
    await db.query(readFileSync(join(root, "migrations", f), "utf8"));
  }
  await db.query(readFileSync(join(root, "seed.sql"), "utf8"));
  console.log("Migrations + seed appliqués.\n");

  // Deux utilisateurs
  const { rows: users } = await db.query(
    `insert into auth.users (email, raw_user_meta_data) values
       ('a@example.org', '{"full_name":"Utilisateur A"}'), ('b@example.org', '{"full_name":"Utilisateur B"}')
     returning id`,
  );
  const [a, b] = users.map((u) => u.id as string);
  const { rows: offers } = await db.query(`select id from public.job_offers order by external_id limit 2`);

  // Données de A (écrites par le serveur)
  await db.query(
    `insert into public.cvs (user_id, storage_path, file_name, mime_type, size_bytes) values ($1::uuid, $1::text || '/cv.pdf', 'cv.pdf', 'application/pdf', 1000)`,
    [a],
  );
  await db.query(`insert into public.matches (user_id, offer_id, score, grade) values ($1, $2, 91, 'excellente')`, [a, offers[0].id]);
  await db.query(`insert into public.applications (user_id, offer_id, cover_letter) values ($1, $2, 'Lettre de A')`, [a, offers[0].id]);
  await db.query(`insert into public.subscriptions (user_id, plan, status) values ($1, 'pro', 'active')`, [a]);
  await db.query(`insert into public.ai_usage (user_id, feature, model, cost_microeur) values ($1, 'letter', 'test', 1500)`, [a]);
  await db.query(`insert into storage.objects (bucket_id, name, owner) values ('cvs', $1::text || '/cv.pdf', $1::uuid)`, [a]);

  async function as(role: "anon" | "authenticated", sub: string | null, sql: string, params: unknown[] = []) {
    await db.query("begin");
    try {
      await db.query(`set local role ${role}`);
      await db.query(`select set_config('request.jwt.claim.sub', $1, true)`, [sub ?? ""]);
      const r = await db.query(sql, params);
      await db.query("commit");
      return { rows: r.rows, rowCount: r.rowCount ?? 0, error: null as string | null };
    } catch (e) {
      await db.query("rollback");
      return { rows: [], rowCount: 0, error: (e as Error).message };
    }
  }

  // --- A voit ses données
  check("A voit son CV", (await as("authenticated", a, "select id from public.cvs")).rows.length === 1);
  check("A voit son affinité", (await as("authenticated", a, "select id from public.matches")).rows.length === 1);
  check("A voit son fichier CV", (await as("authenticated", a, "select id from storage.objects")).rows.length === 1);

  // --- B ne voit RIEN de A
  for (const t of ["cvs", "matches", "applications", "subscriptions", "ai_usage"]) {
    const r = await as("authenticated", b, `select * from public.${t}`);
    check(`B ne voit rien dans ${t}`, !r.error && r.rows.length === 0);
  }
  check("B ne voit pas le fichier CV de A", (await as("authenticated", b, "select id from storage.objects")).rows.length === 0);
  const upd = await as("authenticated", b, "update public.applications set status = 'sent' where user_id = $1", [a]);
  check("B ne peut pas modifier la candidature de A", upd.rowCount === 0);
  const del = await as("authenticated", b, "delete from public.cvs where user_id = $1", [a]);
  check("B ne peut pas supprimer le CV de A", del.rowCount === 0);
  const profB = await as("authenticated", b, "select id from public.profiles");
  check("B ne voit que son propre profil", profB.rows.length === 1 && profB.rows[0].id === b);

  // --- Escalade de privilèges impossible
  check("B ne peut pas se nommer admin", !!(await as("authenticated", b, "update public.profiles set role = 'admin' where id = $1", [b])).error);
  check("B ne peut pas relever son plafond IA", !!(await as("authenticated", b, "update public.profiles set ai_monthly_cap_microeur = 999999999 where id = $1", [b])).error);
  check("B ne peut pas s'offrir le plan Pro", !!(await as("authenticated", b, "insert into public.subscriptions (user_id, plan, status) values ($1, 'pro', 'active')", [b])).error);
  check("B ne peut pas insérer de CV sans passer par le serveur", !!(await as("authenticated", b, "insert into public.cvs (user_id, storage_path, file_name, mime_type, size_bytes) values ($1, 'x', 'x', 'application/pdf', 1)", [b])).error);
  check("B ne lit pas la file de jobs", !!(await as("authenticated", b, "select * from public.jobs")).error);
  check("B ne peut pas appeler claim_jobs", !!(await as("authenticated", b, "select * from public.claim_jobs(5)")).error);
  check("B peut modifier son nom", !(await as("authenticated", b, "update public.profiles set full_name = 'B2' where id = $1", [b])).error);
  await db.query(`insert into public.applications (user_id, offer_id) values ($1, $2)`, [b, offers[1].id]);
  const own = await as("authenticated", b, "update public.applications set status = 'sent' where user_id = $1 returning updated_at", [b]);
  check("B peut changer le statut de SA candidature", !own.error && own.rowCount === 1);
  check("B ne peut pas réécrire la lettre lui-même", !!(await as("authenticated", b, "update public.applications set cover_letter = 'x' where user_id = $1", [b])).error);
  check("B voit les offres publiques", (await as("authenticated", b, "select id from public.job_offers")).rows.length >= 6);

  // --- Visiteur anonyme : base fermée
  for (const t of ["profiles", "cvs", "job_offers", "matches", "applications", "subscriptions"]) {
    check(`anon n'accède pas à ${t}`, !!(await as("anon", null, `select * from public.${t}`)).error);
  }

  // --- Contraintes : type et taille de fichier
  const bad = await db.query(
    `insert into public.cvs (user_id, storage_path, file_name, mime_type, size_bytes) values ($1, 'z', 'x.exe', 'application/x-msdownload', 10) returning id`,
    [b],
  ).catch((e) => ({ error: e.message }));
  check("Type de fichier interdit refusé par la base", "error" in bad);
  const big = await db.query(
    `insert into public.cvs (user_id, storage_path, file_name, mime_type, size_bytes) values ($1, 'y', 'x.pdf', 'application/pdf', 20000000)`,
    [b],
  ).catch((e) => ({ error: e.message }));
  check("Fichier > 10 Mo refusé par la base", "error" in big);

  // --- File de jobs et limitation de débit
  await db.query(`insert into public.jobs (kind, payload, max_attempts) values ('parse_cv', '{}', 2), ('send_email', '{}', 5)`);
  const claimed = await db.query(`select * from public.claim_jobs(10)`);
  check("claim_jobs réserve les jobs prêts", claimed.rows.length === 2);
  check("claim_jobs ne redonne pas un job déjà pris", (await db.query(`select * from public.claim_jobs(10)`)).rows.length === 0);
  const jid = claimed.rows.find((j) => j.kind === "parse_cv").id;
  await db.query(`select public.fail_job($1, 'boom')`, [jid]);
  await db.query(`update public.jobs set attempts = 2 where id = $1`, [jid]);
  await db.query(`select public.fail_job($1, 'boom again')`, [jid]);
  check("Job en échec après max_attempts → dead-letter", (await db.query(`select status from public.jobs where id = $1`, [jid])).rows[0].status === "dead");

  const hits: boolean[] = [];
  for (let i = 0; i < 6; i++) hits.push((await db.query(`select public.rate_limit_hit('login:1.2.3.4', 5, 60) as ok`)).rows[0].ok);
  check("Limite de 5 tentatives : la 6e est refusée", hits.slice(0, 5).every(Boolean) && hits[5] === false);

  const spend = await db.query(`select public.ai_spend_microeur($1, now() - interval '30 days') as s`, [a]);
  check("Calcul des dépenses IA", Number(spend.rows[0].s) === 1500);

  // --- Paiements manuels Wave / Orange Money
  const insReq = `insert into public.payment_requests (billing_interval, method, phone, reference) values ($1, 'wave', '771234567', $2) returning id, amount_xof, status`;
  const reqA = await as("authenticated", a, insReq, ["semester", "T_TEST_A1"]);
  check("A peut déclarer un paiement (montant fixé par la base)", !reqA.error && reqA.rows[0]?.amount_xof === 4000 && reqA.rows[0]?.status === "pending");
  check("B ne voit pas la demande de A", (await as("authenticated", b, "select id from public.payment_requests")).rows.length === 0);
  check("Référence déjà utilisée refusée", !!(await as("authenticated", b, insReq, ["month", "t_test_a1"])).error);
  check("A ne peut pas choisir le montant", !!(await as("authenticated", a, "insert into public.payment_requests (billing_interval, method, phone, reference, amount_xof) values ('year', 'wave', '771234567', 'T_TEST_A2', 1)")).error);
  check("A ne peut pas choisir le statut", !!(await as("authenticated", a, "insert into public.payment_requests (billing_interval, method, phone, reference, status) values ('year', 'wave', '771234567', 'T_TEST_A3', 'approved')")).error);
  check("A ne peut pas valider sa demande", !!(await as("authenticated", a, "update public.payment_requests set status = 'approved'")).error);
  check("A ne peut pas appeler approve_payment_request", !!(await as("authenticated", a, "select public.approve_payment_request($1, $2)", [reqA.rows[0]?.id, a])).error);
  check("Un non-admin ne peut pas valider", (await db.query(`select public.approve_payment_request($1, $2) as r`, [reqA.rows[0]?.id, b])).rows[0].r === "forbidden");

  // --- Tickets de support
  const insT = `insert into public.support_tickets (user_id, contact_email, motif, resume) values ($1, $2, 'bug', 'Ma page est blanche')`;
  await db.query(insT, [a, null]);
  await db.query(insT, [null, "visiteur@example.org"]);
  check("A voit son ticket, et lui seul", (await as("authenticated", a, "select id from public.support_tickets")).rows.length === 1);
  check("B ne voit aucun ticket", (await as("authenticated", b, "select id from public.support_tickets")).rows.length === 0);
  check("B ne peut pas créer de ticket directement", !!(await as("authenticated", b, insT, [b, null])).error);
  check("A ne peut pas modifier son ticket", !!(await as("authenticated", a, "update public.support_tickets set status = 'closed'")).error);
  check("anon n'accède pas aux tickets", !!(await as("anon", null, "select * from public.support_tickets")).error);
  check("Visiteur sans email refusé par la base", !!(await db.query(insT, [null, null]).catch((e) => e.message as string)).toString().includes("check"));
  await db.query(`insert into public.ai_usage (user_id, feature, model, cost_microeur) values (null, 'support', 'test', 700)`);
  check("Dépense du support comptée à part", Number((await db.query(`select public.support_spend_microeur(now() - interval '1 day') as s`)).rows[0].s) === 700);
  check("Le support n'entame pas le quota de A", Number((await db.query(`select public.ai_spend_microeur($1, now() - interval '1 day') as s`, [a])).rows[0].s) === 1500);
  check("B ne peut pas lire la dépense du support", !!(await as("authenticated", b, "select public.support_spend_microeur(now())")).error);
  await db.query(`delete from auth.users where id = $1`, [a]);
  check("Compte supprimé : ses tickets aussi", (await db.query(`select id from public.support_tickets where user_id is not null`)).rows.length === 0);

  // --- Index utilisés pour la liste « Mes offres »
  await db.query("analyze");
  await db.query("set enable_seqscan = off");
  const plan = await db.query(
    `explain select score, grade from public.matches where user_id = $1 order by score desc, created_at desc limit 20`,
    [a],
  );
  check("Index matches_user_score_idx utilisé", plan.rows.map((r) => r["QUERY PLAN"]).join(" ").includes("matches_user_score_idx"));

  await db.end();
  console.log(`\n${failures === 0 ? "Tous les tests passent." : `${failures} échec(s).`}`);
  process.exit(failures === 0 ? 0 : 1);
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
