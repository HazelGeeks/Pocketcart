const test = require("node:test");
const assert = require("node:assert/strict");
const React = require("react");
const { renderToStaticMarkup } = require("react-dom/server");
const { sourceModule } = require("./helpers/sourceModule.cjs");

function renderAuth({
  configured = true,
  signedIn = false,
  checking = false,
  failed = false,
  totp = false,
} = {}) {
  const icons = ["arrow-left", "arrow-right", "eye", "eye-off", "lock-keyhole", "mail"];
  const Panels = sourceModule("src/components/admin/AdminAuthPanels.tsx", {
    react: React,
    ...Object.fromEntries(icons.map((name) => [`lucide-react-native/icons/${name}`, () => null])),
    "../../services/supabaseClient": { hasSupabaseEnv: configured },
    "../WebLink": "a",
    "../../../assets/web-logo.png": "/web-logo.png",
    "./adminAuth.css": {},
  }).default;
  const backend = {
    authUser: signedIn
      ? { email: "private@example.com", totpFactors: totp ? [{ id: "test", label: "Code" }] : [] }
      : null,
    loading: { auth: checking },
    errors: { access: failed },
    mutations: {
      signIn: { isError: failed, error: failed ? new Error("Internal auth error") : null },
      totp: {},
    },
  };
  return renderToStaticMarkup(React.createElement(Panels, { backend, actions: {} }));
}

test("admin sign in labels the credentials and keeps provider errors out of the page", () => {
  const html = renderAuth({ failed: true });
  assert.match(html, /for="admin-email"/);
  assert.match(html, /autoComplete="username"/i);
  assert.match(html, /type="password"/);
  assert.match(html, /autoComplete="current-password"/i);
  assert.match(html, /role="alert"/);
  assert.doesNotMatch(html, /Internal auth error/);
});

test("admin access and setup states do not expose configuration or request credentials", () => {
  const denied = renderAuth({ signedIn: true });
  const unavailable = renderAuth({ configured: false });
  const failed = renderAuth({ signedIn: true, failed: true });
  const checking = renderAuth({ checking: true });
  assert.match(denied, /Sign out/);
  assert.match(failed, /verify access/);
  assert.match(unavailable, /unavailable/);
  assert.match(checking, /Checking access/);
  for (const html of [denied, unavailable, failed, checking]) {
    assert.match(html, /href="\/"/);
    assert.doesNotMatch(html, /<form|private@example.com|EXPO_PUBLIC|admin_users|Supabase/);
  }
});

test("an enrolled account gets the authenticator prompt before access", () => {
  const html = renderAuth({ signedIn: true, totp: true });
  assert.match(html, /autocomplete="one-time-code"/i);
  assert.match(html, /inputmode="numeric"/i);
  assert.doesNotMatch(html, /type="password"|private@example.com/);
});
