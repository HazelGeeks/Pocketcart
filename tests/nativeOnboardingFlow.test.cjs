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
    const signedOut = await push.registerPushTokenForCurrentUser();
    assert.equal(signedOut.registered, false);
    assert.equal(signedOut.permissionDenied, undefined);
    assert.deepEqual(calls, []);
    user = { id: "shopper" };
    assert.equal((await push.registerPushTokenForCurrentUser(false)).permissionDenied, true);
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

function setup({ stored, service, failSave = false, locationRequest, locationCheck = async () => "prompt" } = {}) {
  let requests = 0, linked = false, signIns = 0;
  let disableError = null;
  const calls = [], writes = [], messages = [];
  const setMoreMessage = message => messages.push(message);
  const listeners = new Set();
  const native = {
    AppState: { addEventListener(_, callback) { listeners.add(callback); return { remove: () => listeners.delete(callback) }; } },
    Linking: { openSettings: async () => { calls.push("settings"); } },
  };
  const harness = hookHarness(react => {
    const useOnboarding = sourceModule("src/hooks/useNativeOnboarding.ts", {
      "react-native": native, "../services/nativePermissions": { readLocationAccess: locationCheck },
      react, "../utils/nativeOnboardingState": sourceModule("src/utils/nativeOnboardingState.ts", {}),
      "@react-native-async-storage/async-storage": {
        getItem: async () => stored ? JSON.stringify(stored) : null,
        setItem: async (_, value) => {
          if (failSave) throw Error("Storage unavailable");
          writes.push(JSON.parse(value));
        },
      },
    }).default;
    const usePush = sourceModule("src/hooks/useNativePushSettings.ts", {
      "react-native": native,
      react, "../utils/pushRegistrationState": sourceModule("src/utils/pushRegistrationState.ts", {}),
      "../services/pushNotifications": service ?? {
        configurePushNotificationHandler: noop,
        hasDevicePushPermission: async () => true,
        disableDevicePushToken: async id => { calls.push(id); return disableError; },
        registerPushTokenForCurrentUser: async () => {
          requests++;
          return { granted: true, registered: linked, token: "test", message: linked ? null : "Not linked" };
        },
      },
    }).default;
    const usePermissions = sourceModule("src/hooks/useNativePermissions.ts", {
      "react-native": native,
      react, "./useNativePushSettings": usePush, "../utils/nativeLocationSettings": location,
      "../services/nativePermissions": {
        requestLocationPermissionAndPosition: async () => {
          calls.push("location");
          if (locationRequest) return locationRequest();
          return { granted: false, message: "Location access was denied." };
        },
      },
    }).default;
    return profile => {
      const onboarding = useOnboarding();
      const permissions = usePermissions({
        onboarding, profile, openSignIn: () => signIns++,
        setMapQuery: noop, setMoreMessage, setMapMessage: noop,
        focusMapOnUser: noop, setMoreLoading: noop, showToast: noop,
      });
      return { onboarding, ...permissions };
    };
  });
  return { ...harness, calls, writes, messages, appState: next => listeners.forEach(listener => { listener(next); }), requests: () => requests, signIns: () => signIns, link: () => { linked = true; },
    failDisable: error => { disableError = error; } };
}

const savedAlerts = { alertsEnabled: true, alertsUserId: "one", locationCompleted: true, alertsCompleted: true };

function restoredSettings(OS, { authError, unlinkError, pendingUnlink, stored = savedAlerts } = {}) {
  const calls = [], updates = [];
  let granted = false;
  const service = sourceModule("src/services/pushNotifications.ts", {
    "react-native": { Platform: { OS } },
    "expo-notifications": {
      PermissionStatus: { GRANTED: "granted" },
      setNotificationHandler: noop,
      getPermissionsAsync: async () => { calls.push("permission"); return { granted }; },
      getExpoPushTokenAsync: async () => { calls.push("token"); return { data: "device" }; },
    },
    "./supabaseClient": { hasSupabaseEnv: true, supabase: {
      auth: { getUser: async () => {
        calls.push("auth");
        return authError ? { data: { user: null }, error: authError } : { data: { user: { id: "one" } } };
      } },
      from: table => ({
        upsert: async () => ({}),
        update(row) { updates.push({ table, enabled: row.enabled }); return this; },
        eq(key, value) {
          updates.at(-1)[key] = value;
          return key === "token" ? pendingUnlink ?? { error: unlinkError } : this;
        },
      }),
    } },
  }, { process: { env: {} } });
  return { ...setup({ stored, service }), serviceCalls: calls, updates,
    reconnect() { authError = unlinkError = null; }, grantPermission() { granted = true; }, revokePermission() { granted = false; } };
}

test("temporary auth failure preserves the owner and logout unlinks only the owner's device", async () => {
  for (const OS of ["ios", "android"]) {
    const h = restoredSettings(OS, { authError: { message: "offline" } });
    const owner = { id: "one" };
    const settings = await h.render(owner);
    assert.equal(settings.alertsEnabled, true);
    assert.deepEqual(h.serviceCalls, ["auth"]);
    assert.equal(h.writes.length, 0);
    h.reconnect();
    assert.equal(await settings.disconnectAlerts(), null);
    assert.deepEqual(h.updates, [{ table: "user_push_tokens", enabled: false, user_id: "one", token: "device" }]);
    assert.equal(h.writes.at(-1).alertsEnabled, false);
    assert.equal((await h.render({ id: "two" })).alertsEnabled, false);
    h.unmount();
  }
});

test("revoked system permission unlinks an existing registration and failed cleanup retries at logout", async () => {
  for (const OS of ["ios", "android"]) {
    for (const unlinkError of [null, { message: "offline" }]) {
      const h = restoredSettings(OS, { unlinkError });
      const settings = await h.render({ id: "one" });
      assert.equal(h.updates.length, 1);
      if (unlinkError) {
        assert.match(h.messages.at(-1), /try again/i);
        assert.equal(settings.onboarding.state.alertsUserId, "one");
        assert.equal(h.writes.length, 0);
        h.reconnect();
      }
      assert.equal(await settings.disconnectAlerts(), null);
      assert.equal(h.updates.length, unlinkError ? 2 : 1);
      assert.equal(h.serviceCalls.filter(call => call === "token").length, 1);
      assert.equal(h.writes.at(-1).alertsEnabled, false);
      assert.equal(h.writes.at(-1).alertsUserId, undefined);
      h.unmount();
    }
  }
});

test("logout shares a pending permission cleanup and unlinks again after re-enabling", async () => {
  let finish;
  const pendingUnlink = new Promise(resolve => { finish = resolve; });
  const h = restoredSettings("ios", { pendingUnlink });
  const owner = { id: "one" };
  const settings = await h.render(owner);
  assert.equal(h.updates.length, 1);
  const logout = settings.disconnectAlerts();
  finish({});
  assert.equal(await logout, null);
  assert.equal(h.updates.length, 1);
  h.grantPermission();
  await (await h.render(owner)).enableAlerts("settings");
  const enabled = await h.render(owner);
  assert.equal(enabled.alertsEnabled, true);
  assert.equal(await enabled.disconnectAlerts(), null);
  assert.equal(h.updates.length, 2);
  h.unmount();
});

test("logout without a matching opt-in never obtains a push token", async () => {
  for (const stored of [{ alertsEnabled: false }, { ...savedAlerts, alertsUserId: "another" }]) {
    const h = restoredSettings("ios", { stored });
    assert.equal(await (await h.render({ id: "one" })).disconnectAlerts(), null);
    assert.deepEqual(h.serviceCalls, []);
    h.unmount();
  }
});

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

test("blocked location opens device settings and foreground rechecks without advancing onboarding", async () => {
  let access = "prompt";
  const h = setup({
    locationCheck: async () => access,
    locationRequest: async () => ({ granted: false, blocked: true, message: "Use Settings" }),
  });
  await (await h.render(null)).shareLocation();
  const blocked = await h.render(null);
  assert.equal(blocked.locationBlocked, true);
  await blocked.shareLocation();
  assert.deepEqual(h.calls, ["location", "settings"]);
  assert.equal(h.writes.length, 0);
  access = "granted";
  h.appState("active");
  const returned = await h.render(null);
  assert.equal(returned.locationBlocked, false);
  assert.equal(returned.onboarding.step, "location");
  assert.equal(returned.onboarding.message, null);
  h.unmount();
});

test("saved location has a date and can be refreshed and removed after permission revocation", async () => {
  let access = "granted";
  const when = Date.UTC(2026, 11, 20, 16);
  const h = setup({
    stored: { locationMode: "share", locationLatitude: 49, locationLongitude: -123,
      locationCompleted: true, alertsCompleted: true },
    locationCheck: async () => access,
    locationRequest: async () => ({ granted: true, latitude: 48.2, longitude: -122, locatedAt: when }),
  });
  const initial = await h.render(null);
  assert.match(initial.locationSettingsLabel, /Date unknown/);
  await initial.shareLocation("settings");
  const saved = await h.render(null);
  assert.equal(h.writes[0].locationUpdatedAt, when);
  assert.match(saved.locationSettingsLabel, /Saved location.*2026/);
  assert.equal(saved.onboarding.mapState.locationLatitude, 48.2);
  access = "blocked";
  h.appState("active");
  const revoked = await h.render(null);
  assert.equal(revoked.onboarding.mapState.locationLatitude, null);
  assert.equal(revoked.onboarding.mapState.locationLongitude, null);
  assert.equal(revoked.hasSavedLocation, true);
  await revoked.clearLocation();
  assert.equal((await h.render(null)).locationSettingsLabel, "Not set");
  assert.equal(h.writes.at(-1).alertsCompleted, true);
  assert.equal(h.writes.at(-1).locationLatitude, null);
  assert.equal(h.writes.at(-1).locationUpdatedAt, undefined);
  h.unmount();
});

test("native location access checks never prompt and refresh uses a new fix", async () => {
  let requests = 0;
  const native = sourceModule("src/services/nativePermissions.ts", {
    "react-native": { Platform: { OS: "ios" } },
    "expo-location": {
      Accuracy: { Balanced: 3 },
      getForegroundPermissionsAsync: async () => ({ granted: false, canAskAgain: false }),
      requestForegroundPermissionsAsync: async () => (++requests === 1
        ? { status: "denied", canAskAgain: false } : { status: "granted" }),
      getCurrentPositionAsync: async () => ({ coords: { latitude: 49, longitude: -123 }, timestamp: 1234 }),
    },
  });
  assert.equal(await native.readLocationAccess(), "blocked");
  assert.equal(requests, 0);
  assert.equal((await native.requestLocationPermissionAndPosition()).blocked, true);
  assert.equal((await native.requestLocationPermissionAndPosition()).locatedAt, 1234);
});

test("a failed device write keeps the saved area available for a deletion retry", async () => {
  const h = setup({ stored: { locationMode: "postal", postalCode: "V6X 1A1", locationCompleted: true }, failSave: true });
  await (await h.render(null)).clearLocation();
  const result = await h.render(null);
  assert.equal(result.hasSavedLocation, true);
  assert.equal(result.locationSettingsLabel, "Postal code V6X 1A1");
  assert.match(h.messages.at(-1), /try again/);
  h.unmount();
});

test("returning from iOS Settings reflects push permission changes without another registration", async () => {
  const h = restoredSettings("ios");
  const owner = { id: "one" };
  h.grantPermission();
  assert.equal((await h.render(owner)).alertsEnabled, true);
  h.revokePermission();
  h.appState("active");
  assert.equal((await h.render(owner)).alertsEnabled, false);
  h.grantPermission();
  h.appState("active");
  assert.equal((await h.render(owner)).alertsEnabled, true);
  assert.equal(h.serviceCalls.filter(call => call === "token").length, 1);
  h.unmount();
});
