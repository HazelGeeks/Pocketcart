const test = require("node:test");
const assert = require("node:assert/strict");
const { sourceModule } = require("./helpers/sourceModule.cjs");

const backend = { url: "https://project.example.invalid", key: "public-key" };
const headers = { Authorization: "Bearer test-session", Cookie: "not-for-upstream" };
const request = new Request("https://site.invalid/admin/access", { headers });

test("Worker access requires database membership and an optional verified email match", async () => {
  const calls = [];
  let member = false;
  let verified = false;
  const { adminAccess } = sourceModule(
    "src/web/adminAccess.ts",
    {},
    {
      URL,
      Response,
      AbortSignal,
      fetch: async (url, options) => {
        calls.push({ url, options });
        if (url.pathname === "/rest/v1/rpc/is_admin") return Response.json(member);
        return Response.json({
          email: "Admin@example.com",
          email_confirmed_at: verified ? "today" : null,
        });
      },
    },
  );
  const allowed = async (emails) => {
    const response = await adminAccess(request, backend, emails);
    assert.match(response.headers.get("Cache-Control"), /no-store/);
    return response.json();
  };
  assert.equal(await allowed([]), false);
  assert.equal(calls.length, 1);
  member = true;
  assert.equal(await allowed([]), true);
  assert.equal(await allowed(["admin@example.com"]), false);
  verified = true;
  assert.equal(await allowed(["other@example.com"]), false);
  assert.equal(await allowed(["admin@example.com"]), true);
  for (const { url, options } of calls) {
    assert.equal(url.origin, backend.url);
    assert.equal(options.headers.Authorization, headers.Authorization);
    assert.equal(options.headers.apikey, backend.key);
    assert.equal(options.headers.Cookie, undefined);
    assert.equal(options.redirect, "manual");
  }
});

test("Worker rejects redirects from either access check without forwarding credentials", async () => {
  for (const redirectAt of [1, 2]) {
    let calls = 0;
    const { adminAccess } = sourceModule("src/web/adminAccess.ts", {}, {
      URL, Response, AbortSignal,
      fetch: async (url, options) => {
        assert.equal(url.origin, backend.url);
        assert.equal(options.redirect, "manual");
        if (++calls === redirectAt) return Response.redirect("https://other.invalid/");
        return Response.json(true);
      },
    });
    const response = await adminAccess(request, backend, ["admin@example.com"]);
    assert.equal(response.status, 503);
    assert.equal(await response.json(), false);
    assert.equal(calls, redirectAt);
  }
});

test("Worker access fails closed on missing credentials and backend failures", async () => {
  const { adminAccess } = sourceModule(
    "src/web/adminAccess.ts",
    {},
    {
      URL,
      Response,
      AbortSignal,
      fetch: async () => {
        throw new Error("private backend message");
      },
    },
  );
  assert.equal((await adminAccess(new Request(request.url), backend, [])).status, 401);
  const failed = await adminAccess(request, backend, []);
  assert.equal(failed.status, 503);
  assert.equal(await failed.json(), false);
});

test("admin documents never reuse persistent shopper auth storage", () => {
  const config = (pathname) =>
    sourceModule(
      "src/services/supabaseClient.ts",
      {
        "@react-native-async-storage/async-storage": "shopper-storage",
        "@supabase/supabase-js": { createClient: (_url, _key, options) => options.auth },
      },
      {
        window: { location: { pathname } },
        process: {
          env: {
            EXPO_PUBLIC_SUPABASE_URL: backend.url,
            EXPO_PUBLIC_SUPABASE_ANON_KEY: backend.key,
          },
        },
      },
    ).supabase;
  assert.equal(config("/admin/").persistSession, false);
  assert.equal(config("/admin").storage, undefined);
  assert.equal(config("/").persistSession, true);
  assert.equal(config("/").storage, "shopper-storage");
});

test("spreadsheet exports treat formula-like text literally while preserving numeric coordinates", () => {
  const { csvCell } = require("../.tmp-tests/utils/csvCell.js");
  for (const value of [" =1+1", "\t+example", "@value", "-text", "＝text"]) {
    assert.equal(csvCell(value)[0], "'");
  }
  assert.equal(csvCell("-123.4500"), "-123.4500");
  assert.equal(csvCell('Food, "fresh"'), '"Food, ""fresh"""');
});

test("admin password sign-in requires a session and returns only the user identity", async () => {
  const user = { id: "user-1", email: "admin@example.com" };
  let session = null;
  const auth = {
    signInWithPassword: async () => ({ data: { user, session }, error: null }),
  };
  const { signInAdmin } = sourceModule("src/services/adminBackoffice/auth.ts", {
    "../supabaseClient": { hasSupabaseEnv: true, supabase: { auth } },
    "./shared": { userFromAuth: (identity) => ({ ...identity }) },
  });
  const credentials = { email: user.email, password: "test-only" };
  assert.equal((await signInAdmin(credentials)).data, null);
  session = { access_token: "test-session" };
  const result = await signInAdmin(credentials);
  assert.equal(result.error, null);
  assert.deepEqual(result.data, user);
});
