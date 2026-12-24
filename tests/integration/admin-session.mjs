import assert from "node:assert/strict";
import { loadRelease, migrationTransaction } from "../../scripts/supabase-release-lib.mjs";
import { featureChecks } from "../../scripts/supabase-release-checks.mjs";

const { PGlite } = await import(process.env.PGLITE_MODULE ?? "@electric-sql/pglite");
const db = new PGlite();
const uid = (n) => `10000000-0000-4000-8000-${String(n).padStart(12, "0")}`;
await db.exec(`
  create role anon;
  create role authenticated;
  create schema auth;
  create table auth.users(id uuid primary key, deleted_at timestamptz, banned_until timestamptz);
  create table auth.sessions(id uuid primary key, user_id uuid, not_after timestamptz);
  create table auth.mfa_factors(user_id uuid, factor_type text, status text);
  create function auth.jwt() returns jsonb language sql stable as
    $$ select current_setting('test.claims', true)::jsonb $$;
  create function auth.uid() returns uuid language sql stable as
    $$ select (auth.jwt() ->> 'sub')::uuid $$;
  create table public.admin_users(user_id uuid primary key);
  grant all on public.admin_users to authenticated, anon;
  insert into auth.users(id) values ('${uid(1)}'),('${uid(2)}');
  insert into public.admin_users values ('${uid(1)}');
  insert into auth.sessions values ('${uid(3)}','${uid(1)}',null),('${uid(4)}','${uid(2)}',null),
    ('${uid(5)}','${uid(1)}',now()-interval '1 minute');
`);
const release = await loadRelease(new URL("../../", import.meta.url).pathname);
const changes = release.migrations.filter((m) => m.version === "20261224010000");
assert.equal(changes.length, 1);
const sql = migrationTransaction(changes, { checks: featureChecks(changes) });
await db.exec(sql);
await db.exec(sql);
async function check(sub, session, aal, expected) {
  await db.query("select set_config('test.claims',$1,false)", [
    JSON.stringify({ sub: uid(sub), session_id: session && uid(session), aal }),
  ]);
  await db.exec("set role authenticated");
  assert.equal((await db.query("select public.is_admin() as allowed")).rows[0].allowed, expected);
  await db.exec("reset role");
}
await check(1, 3, "aal1", true);
await check(1, null, "aal1", false);
await check(1, 4, "aal1", false);
await check(1, 5, "aal1", false);
await check(2, 4, "aal2", false);
await db.exec(`insert into auth.mfa_factors values ('${uid(1)}','totp','verified')`);
await check(1, 3, "aal1", false);
await check(1, 3, "aal2", true);
await db.exec("update auth.users set banned_until = now() + interval '1 hour'");
await check(1, 3, "aal2", false);
await db.exec("update auth.users set banned_until = null; delete from auth.sessions");
await check(1, 3, "aal2", false);
await db.close();
console.log(
  "PASS: admin role, session ownership, expiry, MFA, ban, sign-out and migration checks.",
);
