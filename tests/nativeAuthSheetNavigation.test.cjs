const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const ts = require("typescript");
const { sourceModule } = require("./helpers/sourceModule.cjs");
const code = ts.transpileModule(fs.readFileSync("src/hooks/useNativeAccount.ts", "utf8"), {
  compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022 },
}).outputText;

function harness() {
  const state = [];
  let cursor = 0;
  let authOptions;
  let exitError = null;
  const react = {
    useState(initial) {
      const index = cursor++;
      if (!(index in state)) state[index] = initial;
      return [state[index], value => { state[index] = typeof value === "function" ? value(state[index]) : value; }];
    },
    useRef(initial) { const i = cursor++; state[i] ??= { current: initial }; return state[i]; },
    useCallback: fn => fn,
    useEffect() {},
  };
  const endSession = async () => ({ error: exitError });
  const services = {
    react,
    "../services/userProfile": {
      getCurrentUserProfile: async () => ({ data: null }),
      signInUser: async ({ email }) => ({ data: { id: "one", email } }),
      signUpUser: async () => ({ data: { awaitingVerification: true } }),
      signOutUser: endSession,
    },
    "../services/nativeSocialAuth": {
      signInWithGoogle: async () => ({ data: { profile: { id: "one" } } }),
      deleteNativeUserAccount: endSession,
    },
  };
  const useAuthActions = sourceModule("src/hooks/useNativeAuthActions.ts", services).default;
  const modules = {
    react: { default: react },
    "./useBilling": { default: () => ({}) },
    "../services/supabaseClient": { hasSupabaseEnv: true },
    "../services/userProfile": services["../services/userProfile"],
    "./useNativeAccountLinks": { default: () => {} },
    "./useNativeAuthActions": { default: options => { authOptions = options; return useAuthActions(options); } },
    "./useNativeProfileActions": sourceModule("src/hooks/useNativeProfileActions.ts", services),
    "./useProfilePreferences": { default: () => ({ preferences: {}, loaded: true }) },
  };
  const exports = {};
  new Function("require", "exports", code)(id => {
    if (!modules[id]) throw new Error(`Unexpected import: ${id}`);
    return modules[id];
  }, exports);
  return {
    render() {
      cursor = 0;
      return exports.default({ activeTab: "more", clearWatchlist() {}, loadWatchlist() {}, showToast() {} });
    },
    setExitError(value) { exitError = value; },
    setSocialBusy(value) { authOptions.setSocialAuthLoading(value); },
  };
}

for (const [action, provider] of [["signOut", "email"], ["signOut", "google"], ["deleteAccount", "google"]]) {
  test(`${action} after ${provider} login clears both auth forms only on success`, async () => {
    const h = harness();
    h.render().openSignIn();
    const draft = h.render();
    draft.setSignInEmail("shopper@example.test");
    draft.setSignInPassword("test-password");
    draft.setSignUpEmail("signup@example.test");
    draft.setSignUpName("Shopper");
    draft.setSignUpPassword("test-signup-password");
    if (provider === "email") await h.render().signIn();
    else await h.render().signInWithProvider(provider);
    const signedIn = h.render();
    const fields = ["signInEmail", "signInPassword", "signUpName", "signUpEmail", "signUpPassword"];
    assert.equal(signedIn.profile.id, "one");
    assert.equal(signedIn.signInEmail, "shopper@example.test");
    h.setExitError("Offline");
    await signedIn[action]();
    const failed = h.render();
    assert.equal(failed.profile.id, "one");
    for (const key of fields) assert.equal(failed[key], signedIn[key]);
    h.setExitError(null);
    await failed[action]();
    const guest = h.render();
    assert.equal(guest.profile, null);
    guest.openSignIn();
    const signIn = h.render();
    assert.equal(signIn.signInEmail, "");
    assert.equal(signIn.signInPassword, "");
    signIn.openSignUp();
    const signUp = h.render();
    assert.equal(signUp.signUpName, "");
    assert.equal(signUp.signUpEmail, "");
    assert.equal(signUp.signUpPassword, "");
  });
}

test("an unverified signup retains its email through verification and the shopping survey", async () => {
  const h = harness();
  h.render().openSignUp();
  const draft = h.render();
  draft.setSignUpName("Shopper");
  draft.setSignUpEmail("signup@example.test");
  draft.setSignUpPassword("test-signup-password");
  await h.render().signUp();
  const verify = h.render();
  assert.equal(verify.accountRoute, "verify");
  assert.equal(verify.pendingEmailVerification, true);
  assert.equal(verify.signUpPassword, "");
  assert.equal(verify.signUpEmail, "signup@example.test");
  verify.setAccountRoute("personalize");
  assert.equal(h.render().signUpEmail, "signup@example.test");
});

test("closing authentication returns to the original page and clears credentials", () => {
  const h = harness();
  h.render().setAccountRoute("subscription");
  h.render().openSignIn();
  let account = h.render();
  assert.equal(account.accountRoute, "auth");
  assert.equal(account.displayRoute, "subscription");
  account.setSignInPassword("private-test-value");
  account.setSignUpPassword("private-test-value");
  account.setMoreMessage("An earlier error");
  h.render().closeSubpage();
  account = h.render();
  assert.equal(account.accountRoute, "subscription");
  assert.equal(account.signInPassword, "");
  assert.equal(account.signUpPassword, "");
  assert.equal(account.moreMessage, null);
});

test("switching between sign-in and sign-up keeps the page behind the sheet", () => {
  const h = harness();
  h.render().openSignIn();
  h.render().openSignUp();
  const account = h.render();
  assert.equal(account.authMode, "signUp");
  assert.equal(account.displayRoute, "settings");
  account.closeSubpage();
  assert.equal(h.render().accountRoute, "settings");
});

test("email and social requests cannot be dismissed while pending", () => {
  const h = harness();
  h.render().openSignIn();
  h.render().setMoreLoading(true);
  h.render().closeSubpage();
  assert.equal(h.render().accountRoute, "auth");
  h.render().setMoreLoading(false);
  h.setSocialBusy("apple");
  h.render().closeSubpage();
  assert.equal(h.render().accountRoute, "auth");
  h.setSocialBusy(null);
  h.render().closeSubpage();
  assert.equal(h.render().accountRoute, "settings");
});
