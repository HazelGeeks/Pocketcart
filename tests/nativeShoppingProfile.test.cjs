const test = require("node:test");
const assert = require("node:assert/strict");
const { hookHarness } = require("./helpers/hookHarness.cjs");
const { sourceModule } = require("./helpers/sourceModule.cjs");
const normalization = require("../.tmp-tests/utils/profilePreferenceNormalization.js");
const empty = { interestedCategories: [], favoriteStores: [], shoppingFrequency: null, completed: false };
const answers = { ...empty, completed: true, favoriteStores: ["Walmart"], interestedCategories: ["Produce"] };
const user = { id: "one", email: "shopper@example.test" };
const noop = () => {};

test("saved answers cannot be read or uploaded through a different active session", async () => {
  const service = sourceModule("src/services/profilePreferences.ts", {
    "../utils/profilePreferenceNormalization": normalization,
    "./supabaseClient": { hasSupabaseEnv: true, supabase: {
      auth: { getUser: async () => ({ data: { user: { id: "other" } } }) },
      from: () => assert.fail("must not query another profile"),
    } },
  });
  assert.ok((await service.getProfilePreferences(user.id)).error);
  assert.ok((await service.saveProfilePreferences(answers, user.id)).error);
});

function accountHarness({ disk = new Map(), profile = null, failLocal = false, failCleanup = false, offline = false, remote = null, signInWarning = null } = {}) {
  const writes = [], toasts = [], navigation = [];
  let onLink;
  const service = {
    EMPTY_PROFILE_PREFERENCES: empty,
    getProfilePreferences: async () => ({ data: remote, error: null }),
    saveProfilePreferences: async (value, owner) => {
      writes.push({ value, owner });
      if (offline) throw Error("offline");
      remote = value;
      return { error: null };
    },
  };
  const storage = {
    getItem: async key => disk.get(key) ?? null,
    setItem: async (key, value) => {
      if (failLocal) throw Error("full");
      disk.set(key, value);
    },
    removeItem: async key => {
      if (failCleanup) throw Error("storage unavailable");
      return disk.delete(key);
    },
  };
  const userApi = {
    getCurrentUserProfile: async () => ({ data: profile }),
    signUpUser: async () => ({ data: { awaitingVerification: !profile } }),
    signInUser: async () => ({ data: user, error: signInWarning }),
    completeAuthSessionFromUrl: async url => ({
      data: { handled: true, type: new URL(url).searchParams.get("type"), profile },
    }),
  };
  const harness = hookHarness(react => {
    const preferences = sourceModule("src/hooks/useProfilePreferences.ts", {
      react, "@react-native-async-storage/async-storage": storage,
      "../services/profilePreferences": service, "../utils/profilePreferenceNormalization": normalization,
    }).default;
    const social = async () => ({ data: { profile: user, isNewUser: true } });
    const auth = sourceModule("src/hooks/useNativeAuthActions.ts", {
      react, "../services/userProfile": userApi,
      "../services/nativeSocialAuth": { signInWithApple: social, signInWithGoogle: social },
    }).default;
    const links = sourceModule("src/hooks/useNativeAccountLinks.ts", {
      react, "../services/userProfile": userApi,
      "../services/nativeSocialAuth": { isGoogleBrowserCallback: () => false },
      "../utils/authCallback": sourceModule("src/utils/authCallback.ts", {}, { URLSearchParams }),
      "react-native": { Linking: {
        getInitialURL: async () => null,
        addEventListener: (_, fn) => { onLink = fn; return { remove: noop }; },
      } },
    }).default;
    return sourceModule("src/hooks/useNativeAccount.ts", {
      react, "./useBilling": () => ({}), "./useNativeAccountLinks": links,
      "./useNativeProfileActions": () => ({}), "./useProfilePreferences": preferences,
      "./useNativeAuthActions": auth, "../services/supabaseClient": { hasSupabaseEnv: true },
      "../services/userProfile": userApi,
    }).default;
  });
  const options = { activeTab: "home", showToast: m => toasts.push(m), loadWatchlist: noop, onOpenMore: () => navigation.push("more") };
  const render = () => harness.render(options);
  const signup = async () => {
    const guest = await render();
    guest.setSignUpEmail(user.email);
    guest.setSignUpName("Test");
    guest.setSignUpPassword("test-only");
    await (await render()).signUp();
    return render();
  };
  const verify = async (account, type = "signup") => {
    profile = account;
    onLink({ url: "pocketcart://auth/callback?code=signup-test&type=" + type });
    await new Promise(resolve => setImmediate(resolve));
    return render();
  };
  return { render, signup, verify, writes, navigation, toasts, disk, unmount: harness.unmount, reconnect: () => { offline = false; } };
}

test("same email verification resumes only an unfinished survey and never submits it", async () => {
  const h = accountHarness();
  (await h.signup()).setAccountRoute("personalize");
  const draft = { ...answers, completed: false };
  (await h.render()).updateSurveyDraft(draft);
  const resumed = await h.verify({ ...user, email: "SHOPPER@example.test" });
  assert.equal(resumed.accountRoute, "personalize");
  assert.equal(resumed.surveyDraft, draft);
  assert.equal(resumed.pendingEmailVerification, false);
  assert.deepEqual(h.navigation, []);
  resumed.closeSubpage();
  assert.equal((await h.render()).surveyDraft, null);
  assert.equal(h.writes.length, 0);
  assert.equal(h.disk.size, 0);
  h.unmount();
});

test("verification for a different email or a password reset cannot claim a survey draft", async () => {
  for (const [profile, type, expected] of [
    [{ id: "other", email: "other@example.test" }, "signup", "settings"],
    [user, "recovery", "resetPassword"],
  ]) {
    const h = accountHarness();
    (await h.signup()).setAccountRoute("personalize");
    (await h.render()).updateSurveyDraft({ ...answers, completed: false });
    const result = await h.verify(profile, type);
    assert.equal(result.accountRoute, expected);
    assert.deepEqual(h.navigation, ["more"]);
    assert.equal(result.surveyDraft, null);
    assert.equal(h.writes.length, 0);
    h.unmount();
  }
});

test("successful email credentials with profile sync warning still complete login", async () => {
  const h = accountHarness({ signInWarning: "offline" });
  const guest = await h.render();
  guest.openSignIn();
  guest.setSignInEmail(user.email);
  guest.setSignInPassword("test-only");
  await (await h.render()).signIn();
  const account = await h.render();
  assert.equal(account.profile.id, user.id);
  assert.equal(account.signInPassword, "");
  assert.equal(account.accountRoute, "settings");
  assert.match(account.moreMessage, /profile could not sync/);
  h.unmount();
});

test("skipping verification-time answers never writes or syncs a completed survey on sign-in", async () => {
  const h = accountHarness();
  const guest = await h.signup();
  assert.equal(guest.accountRoute, "verify");
  guest.setAccountRoute("personalize");
  const survey = await h.render();
  const before = h.toasts.length;
  survey.skipPersonalization();
  const skipped = await h.render();
  assert.equal(skipped.accountRoute, "settings");
  assert.equal(skipped.profilePreferences.completed, false);
  assert.equal(h.toasts.length, before);
  skipped.setSignInEmail(user.email);
  skipped.setSignInPassword("test-only");
  await (await h.render()).signIn();
  assert.equal((await h.render()).profilePreferences.completed, false);
  assert.equal(h.writes.length, 0);
  assert.equal(h.disk.size, 0);
  h.unmount();
});

test("only explicit submissions migrate from the verification email to the matching account", async () => {
  const h = accountHarness();
  (await h.signup()).setAccountRoute("personalize");
  await (await h.render()).savePersonalization(answers);
  assert.equal(h.writes.length, 0);
  assert.match(h.toasts.at(-1), /Verify/);
  h.unmount();
  const other = accountHarness({ profile: { id: "two", email: "other@example.test" }, disk: h.disk });
  assert.equal((await other.render()).profilePreferences.completed, false);
  assert.equal(other.writes.length, 0);
  other.unmount();
  const verified = accountHarness({ profile: user, disk: h.disk });
  assert.deepEqual([...(await verified.render()).profilePreferences.favoriteStores], ["Walmart"]);
  assert.equal(verified.writes.length, 1);
  assert.equal(verified.writes[0].owner, user.id);
  assert.equal(h.disk.size, 1);
  verified.unmount();
});

test("offline edits survive a stale completed server row, restart and manual retry", async () => {
  const options = { profile: user, remote: { ...answers, favoriteStores: ["Costco"] }, offline: true };
  const h = accountHarness(options);
  const editor = await h.render();
  editor.setAccountRoute("editPreferences");
  (await h.render()).closeSubpage();
  assert.deepEqual((await h.render()).profilePreferences.favoriteStores, ["Costco"]);
  assert.equal(h.writes.length, 0);
  await (await h.render()).savePersonalization(answers);
  assert.match(h.toasts.at(-1), /on this device/);
  assert.equal((await h.render()).preferencesPending, true);
  h.unmount();
  const again = accountHarness({ ...options, disk: h.disk });
  const pending = await again.render();
  assert.deepEqual([...pending.profilePreferences.favoriteStores], ["Walmart"]);
  assert.equal(pending.preferencesPending, true);
  again.reconnect();
  pending.retryPreferences();
  assert.equal((await again.render()).preferencesPending, false);
  assert.equal(again.writes.length, 2);
  assert.ok(again.writes.every(write => write.value.favoriteStores[0] === "Walmart"));
  again.unmount();
});

test("failure to save anywhere keeps the survey open and reports an error by the button", async () => {
  const h = accountHarness({ profile: user, offline: true, failLocal: true });
  const survey = await h.signup();
  assert.equal(survey.accountRoute, "personalize");
  const before = h.toasts.length;
  await survey.savePersonalization(answers);
  const failed = await h.render();
  assert.equal(failed.accountRoute, "personalize");
  assert.match(failed.preferencesError, /try again/);
  assert.equal(h.toasts.length, before);
  assert.equal(failed.preferencesSaving, false);
  h.unmount();
});

test("a full disk cannot replay an older synced answer over a later online save", async () => {
  const key = "pocketcart.profile-preferences.v1.user.one";
  const disk = new Map([[key, JSON.stringify({ ...answers, pendingSync: true })]]);
  const h = accountHarness({ profile: user, disk, failLocal: true });
  const editor = await h.render();
  assert.equal(disk.has(key), false);
  const newer = { ...answers, favoriteStores: ["Costco"] };
  await editor.savePersonalization(newer);
  assert.deepEqual(h.writes.map(write => write.value.favoriteStores[0]), ["Walmart", "Costco"]);
  assert.equal((await h.render()).preferencesPending, false);
  h.unmount();
  const again = accountHarness({ profile: user, disk, remote: newer });
  assert.deepEqual((await again.render()).profilePreferences.favoriteStores, ["Costco"]);
  assert.equal(again.writes.length, 0);
  again.unmount();
});

test("when an old pending entry cannot be replaced or cleared the new answers stay editable", async () => {
  const key = "pocketcart.profile-preferences.v1.user.one";
  const disk = new Map([[key, JSON.stringify({ ...answers, pendingSync: true })]]);
  const h = accountHarness({ profile: user, disk, failLocal: true, failCleanup: true });
  (await h.render()).setAccountRoute("editPreferences");
  await (await h.render()).savePersonalization({ ...answers, favoriteStores: ["Costco"] });
  const failed = await h.render();
  assert.equal(failed.accountRoute, "editPreferences");
  assert.match(failed.preferencesError, /try again/);
  assert.equal(h.writes.length, 1);
  assert.equal(JSON.parse(disk.get(key)).pendingSync, true);
  h.unmount();
});

test("a failed cache read cannot overwrite unsent edits with a previously completed server row", async () => {
  const key = "pocketcart.profile-preferences.v1.user.one";
  const disk = new Map([[key, JSON.stringify({ ...answers, pendingSync: true })]]);
  disk.get = () => { throw Error("storage unavailable"); };
  const remote = { ...answers, favoriteStores: ["Costco"] };
  const h = accountHarness({ profile: user, disk, remote });
  assert.deepEqual((await h.render()).profilePreferences.favoriteStores, ["Costco"]);
  h.unmount();
  delete disk.get;
  const again = accountHarness({ profile: user, disk, remote });
  assert.deepEqual([...(await again.render()).profilePreferences.favoriteStores], ["Walmart"]);
  assert.equal(again.writes.length, 1);
  again.unmount();
});

test("new social accounts open the same optional first-time survey as immediate email signup", async () => {
  for (const provider of ["apple", "google"]) {
    const h = accountHarness();
    await (await h.render()).signInWithProvider(provider);
    const survey = await h.render();
    assert.equal(survey.pendingEmailVerification, false);
    assert.equal(survey.accountRoute, "personalize");
    survey.skipPersonalization();
    assert.equal(h.writes.length, 0);
    h.unmount();
  }
});

test("profile ordering promotes matching categories without dropping or mutating other filters", () => {
  const original = ["Bakery", "Seafood", "Fruit", "Milk", "Vegetables", "Rice"];
  assert.deepEqual(normalization.prioritizeCategories(original, ["Produce", "Dairy & Eggs"]),
    ["Fruit", "Milk", "Vegetables", "Bakery", "Seafood", "Rice"]);
  assert.equal(original[0], "Bakery");
});

function panelHarness(editing, onSave, onSkip) {
  return hookHarness(react => {
    react.createElement = (type, props, ...children) => {
      const fields = { ...props, children: children.flat() };
      return typeof type === "function" ? type(fields) : { type, ...fields };
    };
    const { PersonalizationPanel } = sourceModule("src/components/nativeApp/PersonalizationPanel.tsx", {
      react,
      "react-native": { View: "View", Text: "Text", Pressable: "Pressable" },
      "../../services/profilePreferences": { SHOPPING_FREQUENCY_LABELS: { weekly: "Once a week" } },
      "../../screens/nativeAppStyles": { st: {} },
    });
    return () => {
      const buttons = [];
      function visit(node) {
        if (!node?.children) return;
        if (node.type === "Pressable") {
          buttons.push({ ...node, label: node.children.find(child => child?.type === "Text").children[0] });
        }
        node.children.forEach(visit);
      }
      visit(PersonalizationPanel({
        editing, onSave, onSkip, saving: false, storeOptions: ["Costco", "Walmart"],
        initialPreferences: { ...answers, shoppingFrequency: "weekly" },
      }));
      return buttons;
    };
  });
}

for (const editing of [false, true]) {
  test(`survey actions follow all stores in ${editing ? "editing" : "signup"} and only Save submits`, async () => {
    let discarded = 0;
    const saves = [];
    const h = panelHarness(editing, answer => saves.push(answer), () => discarded++);
    const press = async label => (await h.render()).find(button => button.label === label).onPress();
    const dismiss = editing ? "Cancel" : "Skip for now";
    assert.deepEqual((await h.render()).map(item => item.label).slice(-3), ["Walmart", "Save Preferences", dismiss]);
    await press("Costco");
    await press("Prefer not to answer");
    await press(dismiss);
    assert.equal(discarded, 1);
    assert.equal(saves.length, 0);
    assert.deepEqual(answers.favoriteStores, ["Walmart"]);
    h.unmount();
    const second = panelHarness(editing, answer => saves.push(answer), noop);
    (await second.render()).find(item => item.label === "Prefer not to answer").onPress();
    (await second.render()).find(item => item.label === "Save Preferences").onPress();
    assert.equal(saves.length, 1);
    assert.equal(saves[0].shoppingFrequency, null);
    assert.deepEqual(saves[0].favoriteStores, ["Walmart"]);
    second.unmount();
  });
}
