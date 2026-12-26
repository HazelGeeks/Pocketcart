const test = require("node:test");
const assert = require("node:assert/strict");
const { sourceModule } = require("./helpers/sourceModule.cjs");
const { hookHarness } = require("./helpers/hookHarness.cjs");

const redirect = "pocketcart://auth/callback";
const authCallback = sourceModule("src/utils/authCallback.ts", {}, { URLSearchParams });
const noop = () => {};

async function setup({ newUser = false, initial = null } = {}) {
  let listener;
  const state = { tab: "home", route: "auth", exchanges: [], messages: [] };
  const user = { id: "shopper", created_at: "2026-01-01T00:00:00Z",
    last_sign_in_at: newUser ? "2026-01-01T00:00:02Z" : "2026-02-01T00:00:00Z" };
  const native = { Platform: { OS: "android" }, Linking: {
    getInitialURL: async () => initial,
    addEventListener: (_, fn) => { listener = fn; return { remove: noop }; },
  } };
  const profile = {
    completeAuthSessionFromUrl: async url => {
      state.exchanges.push(url);
      return { data: { handled: true, profile: user, type: authCallback.parseAuthCallbackUrl(url).type } };
    },
    syncAuthenticatedUserProfile: async () => ({ data: user }),
  };
  let browserResult;
  const social = sourceModule("src/services/nativeSocialAuth.ts", {
    "expo-apple-authentication": {}, "expo-crypto": {}, "react-native": native,
    "expo-web-browser": { openAuthSessionAsync: async () => {
      if (browserResult instanceof Error) throw browserResult;
      if (!browserResult) return { type: "cancel" };
      listener({ url: browserResult });
      return { type: "success", url: browserResult };
    } },
    "./supabaseClient": { hasSupabaseEnv: true, supabase: { auth: {
      signInWithOAuth: async () => ({ data: { url: "https://example.test/login" } }),
      getUser: async () => ({ data: { user } }),
    } } },
    "./userProfile": profile, "../utils/authCallback": authCallback,
    "../utils/socialAuth": sourceModule("src/utils/socialAuth.ts", {}),
  }, { process: { env: { EXPO_PUBLIC_AUTH_REDIRECT_URL: redirect } } });
  const h = hookHarness(react => {
    const deps = { react, "../services/nativeSocialAuth": social, "../services/userProfile": profile };
    const links = sourceModule("src/hooks/useNativeAccountLinks.ts", {
      ...deps, "react-native": native, "../utils/authCallback": authCallback,
    }).default;
    const actions = sourceModule("src/hooks/useNativeAuthActions.ts", deps).default;
    return options => { links(options); return actions(options); };
  });
  const actions = await h.render({
    onOpenMore: () => { state.tab = "more"; }, setAccountRoute: route => { state.route = route; },
    setMoreMessage: message => state.messages.push(message), setSocialAuthLoading: noop, setAuthMode: noop,
    setProfile: noop, setPendingEmailVerification: noop, setMoreLoading: noop, showToast: noop, loadWatchlist: noop,
  });
  return {
    state,
    async signIn(result) { browserResult = result; await actions.signInWithProvider("google"); },
    async open(url) { listener({ url }); await new Promise(resolve => setImmediate(resolve)); },
  };
}

test("Android Google redirects exchange once and keep the original tab for both existing and new users", async () => {
  for (const newUser of [false, true]) {
    const h = await setup({ newUser });
    const url = redirect + (newUser ? "#access_token=test&refresh_token=test" : "?code=test");
    await h.signIn(url);
    await h.open(url);
    assert.deepEqual(h.state.exchanges, [url]);
    assert.equal(h.state.tab, "home");
    assert.equal(h.state.route, newUser ? "personalize" : "settings");
  }
});

test("verification and recovery links during a Google session are handled by account links exactly once", async () => {
  for (const type of ["signup", "email_change", "recovery"]) {
    const h = await setup();
    const url = redirect + "?code=email&type=" + type;
    await h.signIn(url);
    assert.deepEqual(h.state.exchanges, [url]);
    assert.equal(h.state.tab, "more");
    assert.equal(h.state.route, type === "recovery" ? "resetPassword" : "settings");
    if (type !== "recovery") assert.match(h.state.messages.at(-1), /Email verified/);
  }
});

test("cold-start links and subsequent callbacks after browser cancellation or failure remain available", async () => {
  const initial = redirect + "?code=cold-start";
  const h = await setup({ initial });
  assert.deepEqual(h.state.exchanges, [initial]);
  await h.signIn(null);
  await h.open(redirect + "?code=after-cancel");
  await h.signIn(new Error("Browser unavailable"));
  await h.open(redirect + "?code=after-failure");
  assert.deepEqual(h.state.exchanges, [initial, redirect + "?code=after-cancel", redirect + "?code=after-failure"]);
});
