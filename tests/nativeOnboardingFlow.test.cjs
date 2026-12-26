const test = require("node:test");
const assert = require("node:assert/strict");
const { hookHarness } = require("./helpers/hookHarness.cjs");
const { sourceModule } = require("./helpers/sourceModule.cjs");
const location = sourceModule("src/utils/nativeLocationSettings.ts", {});
const noop = () => {};

test("push registration checks the session before any OS prompt and silent refresh never asks again", async () => {
  for (const OS of ["ios", "android"]) {
    let user = null;
    const calls = [];
    const push = sourceModule("src/services/pushNotifications.ts", {
      "react-native": { Platform: { OS } },
      "./supabaseClient": { hasSupabaseEnv: true, supabase: {
        auth: { getUser: async () => ({ data: { user } }) },
      } },
      "expo-notifications": {
        PermissionStatus: { GRANTED: "granted" },
        setNotificationHandler: noop,
        getPermissionsAsync: async () => { calls.push("check"); return { granted: false }; },
        requestPermissionsAsync: async () => { calls.push("prompt"); return { granted: false }; },
      },
    }, { process: { env: {} } });
    assert.equal((await push.registerPushTokenForCurrentUser()).registered, false);
    assert.deepEqual(calls, []);
    user = { id: "shopper" };
    assert.equal((await push.registerPushTokenForCurrentUser(false)).registered, false);
    assert.deepEqual(calls, ["check"]);
    assert.equal((await push.registerPushTokenForCurrentUser()).registered, false);
    assert.deepEqual(calls, ["check", "check", "prompt"]);
  }
});

test("silent migration requires a matching enabled token and logout affects only this device", async () => {
  let enabled = false;
  const writes = [], changes = [];
  const push = sourceModule("src/services/pushNotifications.ts", {
    "react-native": { Platform: { OS: "ios" } },
    "./supabaseClient": { hasSupabaseEnv: true, supabase: {
      auth: {
        getUser: async () => ({ data: { user: { id: "shopper" } } }),
        getSession: async () => ({ data: { session: { user: { id: "shopper" }, access_token: "test" } } }),
      },
      from: () => ({
        select() { return this; },
        eq(key, value) { changes.push([key, value]); return this; },
        maybeSingle: async () => ({ data: { enabled } }),
        upsert: async row => { writes.push(row); return {}; },
        update(row) { assert.equal(row.enabled, false); return this; },
      }),
    } },
    "expo-notifications": {
      setNotificationHandler: noop,
      getPermissionsAsync: async () => ({ granted: true }),
      getExpoPushTokenAsync: async () => ({ data: "device" }),
    },
  }, { process: { env: {} } });
  const scope = [["user_id", "shopper"], ["token", "device"]];
  assert.equal((await push.registerPushTokenForCurrentUser(false, "shopper", true)).registered, false);
  assert.deepEqual(changes.splice(0), scope);
  assert.equal(writes.length, 0);
  enabled = true;
  assert.equal((await push.registerPushTokenForCurrentUser(false, "shopper", true)).registered, true);
  assert.deepEqual(changes.splice(0), scope);
  assert.equal(writes.length, 1);
  assert.equal((await push.registerPushTokenForCurrentUser(true, "other")).registered, false);
  assert.ok(await push.disableDevicePushToken("other"));
  assert.ok((await push.sendSaleAlertPushNotifications([{ id: "a" }], "other")).error);
  assert.equal(writes.length, 1);
  assert.equal(await push.disableDevicePushToken("shopper"), null);
  assert.deepEqual(changes, scope);
});

function setup() {
  let requests = 0, linked = false, signIns = 0;
  let disableError = null;
  const calls = [], writes = [];
  const harness = hookHarness(react => {
    const useOnboarding = sourceModule("src/hooks/useNativeOnboarding.ts", {
      react, "../utils/nativeOnboardingState": sourceModule("src/utils/nativeOnboardingState.ts", {}),
      "@react-native-async-storage/async-storage": {
        getItem: async () => null,
        setItem: async (_, value) => writes.push(JSON.parse(value)),
      },
    }).default;
    const usePush = sourceModule("src/hooks/useNativePushSettings.ts", {
      react, "../utils/pushRegistrationState": sourceModule("src/utils/pushRegistrationState.ts", {}),
      "../services/pushNotifications": {
        configurePushNotificationHandler: noop,
        disableDevicePushToken: async id => { calls.push(id); return disableError; },
        registerPushTokenForCurrentUser: async () => {
          requests++;
          return { granted: true, registered: linked, token: "test", message: linked ? null : "Not linked" };
        },
      },
    }).default;
    const usePermissions = sourceModule("src/hooks/useNativePermissions.ts", {
      react, "./useNativePushSettings": usePush, "../utils/nativeLocationSettings": location,
      "../services/nativePermissions": {
        requestLocationPermissionAndPosition: async () => {
          calls.push("location");
          return { granted: false, message: "Location access was denied." };
        },
      },
    }).default;
    return profile => {
      const onboarding = useOnboarding();
      const permissions = usePermissions({
        onboarding, profile, openSignIn: () => signIns++,
        setMapQuery: noop, setMoreMessage: noop, setMapMessage: noop,
        focusMapOnUser: noop, setMoreLoading: noop, showToast: noop,
      });
      return { onboarding, ...permissions };
    };
  });
  return { ...harness, calls, writes, requests: () => requests, signIns: () => signIns, link: () => { linked = true; },
    failDisable: error => { disableError = error; } };
}

test("a second account never inherits alerts and a failed opt-out stays retryable", async () => {
  const h = setup();
  const owner = { id: "one" };
  h.link();
  await (await h.render(owner)).enableAlerts("settings");
  assert.equal((await h.render(owner)).alertsEnabled, true);
  assert.equal(h.writes.at(-1).alertsUserId, owner.id);
  const other = await h.render({ id: "two" });
  assert.equal(other.alertsEnabled, false);
  await other.disconnectAlerts();
  assert.deepEqual(h.calls, []);
  assert.equal(h.requests(), 1);
  h.failDisable("offline");
  await (await h.render(owner)).disableAlerts();
  assert.equal((await h.render(owner)).alertsEnabled, true);
  h.failDisable(null);
  await (await h.render(owner)).disableAlerts();
  assert.equal((await h.render(owner)).alertsEnabled, false);
  assert.deepEqual(h.calls, ["one", "one"]);
  h.unmount();
});

test("empty postal codes and location denials keep the sheet and entered code without changing the saved location", async () => {
  const h = setup();
  await (await h.render(null)).usePostalLocation();
  const invalid = await h.render(null);
  assert.match(invalid.onboarding.message, /postal code/);
  assert.equal(h.calls.length, 0);
  invalid.onboarding.setPostalCode(" V6B 1A1 ");
  await (await h.render(null)).shareLocation();
  const denied = await h.render(null);
  assert.equal(denied.onboarding.step, "location");
  assert.equal(denied.onboarding.visible, true);
  assert.equal(denied.onboarding.postalCode, " V6B 1A1 ");
  assert.match(denied.onboarding.message, /denied/);
  assert.equal(h.writes.length, 0);
  assert.equal(denied.locationSettingsLabel, "Not set");
  await denied.usePostalLocation();
  const postal = await h.render(null);
  assert.equal(postal.onboarding.step, "alerts");
  assert.equal(postal.locationSettingsLabel, "Postal code V6B 1A1");
  assert.equal(h.calls.length, 1);
  await postal.shareLocation("settings");
  assert.equal((await h.render(null)).locationSettingsLabel, "Postal code V6B 1A1");
  assert.equal(h.writes.length, 1);
  h.unmount();
});

test("a guest must sign in before permission, then explicitly confirm; a failed registration stays retryable", async () => {
  const h = setup();
  const user = { id: "one" };
  await (await h.render(null)).skipLocation();
  await (await h.render(null)).finishAlertsStep(true);
  assert.equal(h.signIns(), 1);
  const signedIn = await h.render(user);
  assert.equal(h.requests(), 0);
  assert.equal(signedIn.onboarding.visible, true);
  await signedIn.finishAlertsStep(true);
  const failed = await h.render(user);
  assert.equal(failed.onboarding.visible, true);
  assert.equal(failed.onboarding.message, "Not linked");
  assert.equal(failed.onboarding.state.alertsEnabled, false);
  assert.equal(failed.onboarding.state.alertsCompleted, false);
  h.link();
  await failed.finishAlertsStep(true);
  const enabled = await h.render(user);
  assert.equal(h.requests(), 2);
  assert.equal(enabled.onboarding.visible, false);
  assert.equal(enabled.onboarding.state.alertsEnabled, true);
  h.unmount();
});

test("deferring alerts does not request notification permission, including after login", async () => {
  const h = setup();
  await (await h.render(null)).skipLocation();
  await (await h.render(null)).finishAlertsStep(false);
  const result = await h.render({ id: "one" });
  assert.equal(result.onboarding.visible, false);
  assert.equal(result.onboarding.state.alertsEnabled, false);
  assert.equal(h.requests(), 0);
  h.unmount();
});

test("guest sale-alert sign-in retains the current product and does not subscribe by itself", async () => {
  const calls = [];
  const h = hookHarness(react => sourceModule("src/hooks/useNativeProductActions.ts", {
    react, "../utils/shoppingListState": {}, "../utils/productNames": { productDisplayName: p => p.name },
    "../utils/serviceErrors": sourceModule("src/utils/serviceErrors.ts", {}),
    "../services/watchlist": { addWatchlistItem: async item => { calls.push(item.productId); return { error: null }; } },
  }).default);
  const options = {
    catalog: {
      selectedProduct: { id: "blueberries", name: "Blueberries" },
      setActionMessage: noop, setAddSubmitting: noop, setRoute: route => calls.push(route),
    },
    shell: { openMore: () => calls.push("more"), showToast: noop },
    alerts: { loadWatchlist: noop },
    account: { profile: null, openSignIn: () => calls.push("sign in") },
  };
  await (await h.render(options)).addSelectedToWatchlist();
  assert.deepEqual(calls, ["sign in"]);
  const signedIn = await h.render({ ...options, account: { ...options.account, profile: { id: "one" } } });
  assert.deepEqual(calls, ["sign in"]);
  await signedIn.addSelectedToWatchlist();
  assert.deepEqual(calls, ["sign in", "blueberries"]);
  h.unmount();
});
