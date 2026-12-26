const test = require("node:test");
const assert = require("node:assert/strict");
const { hookHarness } = require("./helpers/hookHarness.cjs");
const { sourceModule } = require("./helpers/sourceModule.cjs");

const offline = { data: { session: null }, error: Error("Token refresh offline") };
const guest = { data: { session: null }, error: null };
const signedIn = id => ({ data: { session: { user: { id, email: id + "@example.test" } } }, error: null });

function setup(firstLookup = async () => offline) {
  let lookup = firstLookup, authEvent, calls = 0, current;
  const reminders = [], listeners = new Set(), timers = new Set();
  const auth = {
    onAuthStateChange(callback) {
      authEvent = callback;
      callback("INITIAL_SESSION", null);
      return { data: { subscription: { unsubscribe() {} } } };
    },
    getSession: async () => { calls++; return lookup(); },
  };
  const native = {
    Platform: { os: "ios" },
    Linking: { getInitialURL: async () => null, addEventListener: () => ({ remove() {} }) },
    AppState: { currentState: "active", addEventListener(_, fn) {
      listeners.add(fn);
      return { remove: () => listeners.delete(fn) };
    } },
  };
  const harness = hookHarness(hooks => {
    const react = {
      ...hooks, createContext: () => ({ Provider: "Provider" }),
      createElement: (_, props) => props,
    };
    const { FamilyProvider } = sourceModule("src/contexts/FamilyContext.tsx", {
      react, "react-native": native,
      "@react-native-async-storage/async-storage": { getItem: async () => null },
      "../services/supabaseClient": { supabase: { auth } },
      "../services/family": { loadFamily: async () => null }, "../utils/familyInvite": {},
    }, {
      setInterval(fn) { timers.add(fn); return fn; },
      clearInterval(fn) { timers.delete(fn); },
    });
    const context = { useFamily: () => current };
    const cart = sourceModule("src/hooks/useShoppingList.ts", {
      "../contexts/FamilyContext": context,
      "./usePersonalShoppingList": id => ({
        cached: true, loaded: true, items: [{ productId: id ?? "private-guest-item" }],
        reload: async () => {},
      }),
      "./useFamilyCart": () => ({}),
    }).default;
    const useReminders = sourceModule("src/hooks/useFreezerReminders.ts", {
      react, "react-native": native, "../contexts/FamilyContext": context,
      "expo-notifications": {
        getLastNotificationResponseAsync: async () => null,
        addNotificationResponseReceivedListener: () => ({ remove() {} }),
      },
      "../services/freezerNotifications": {
        setFreezerReminderUser: id => reminders.push(id),
        refreshFreezerReminders: async () => null,
      },
    }).default;
    const openFreezer = () => {};
    return () => {
      current = FamilyProvider({ children: null }).value;
      useReminders(current.userId, openFreezer);
      return { family: current, cart: cart(current.userId) };
    };
  });
  return {
    ...harness, reminders,
    setLookup: fn => { lookup = fn; },
    emit: (event, session) => authEvent(event, session),
    calls: () => calls,
    foreground() { for (const fn of listeners) fn("active"); },
    tick() { for (const fn of timers) fn(); },
  };
}

test("failed refresh and INITIAL_SESSION(null) hide the guest Cart and preserve expiry reminders until Cart retry", async () => {
  const app = setup();
  const { family, cart } = await app.render();
  assert.equal(family.sessionReady, false);
  assert.equal(family.ready, false);
  assert.equal(cart.items.length, 0);
  assert.equal(cart.readOnly, true);
  assert.match(cart.syncMessage, /restore your session.*retry/i);
  assert.deepEqual(app.reminders, []);
  app.setLookup(async () => signedIn("alice"));
  await cart.reload();
  const restored = await app.render();
  assert.equal(restored.family.ready, true);
  assert.equal(restored.cart.items[0].productId, "alice");
  assert.equal(restored.cart.readOnly, false);
  assert.ok(app.reminders.length && app.reminders.every(id => id === "alice"));
  app.unmount();
});

test("foreground and periodic retries recover a rejected session lookup without duplicate requests", async () => {
  const app = setup(async () => { throw Error("storage unavailable"); });
  assert.equal((await app.render()).family.sessionReady, false);
  let done;
  app.setLookup(() => new Promise(resolve => { done = resolve; }));
  app.foreground();
  app.tick();
  assert.equal(app.calls(), 2);
  done(signedIn("bob"));
  const restored = await app.render();
  assert.equal(restored.family.userId, "bob");
  app.emit("INITIAL_SESSION", null);
  assert.equal((await app.render()).family.userId, "bob");
  app.emit("SIGNED_OUT", null);
  const loggedOut = await app.render();
  assert.equal(loggedOut.family.ready, true);
  assert.equal(loggedOut.cart.items[0].productId, "private-guest-item");
  assert.equal(app.reminders.at(-1), null);
  app.unmount();
});

test("a successful empty session response permits a real guest to use Cart", async () => {
  const app = setup(async () => guest);
  const { cart, family } = await app.render();
  assert.equal(family.sessionReady, true);
  assert.equal(cart.readOnly, false);
  assert.equal(cart.items[0].productId, "private-guest-item");
  app.unmount();
});

test("a delayed lookup cannot replace the account established by a newer auth event", async () => {
  let done;
  const app = setup(() => new Promise(resolve => { done = resolve; }));
  assert.equal((await app.render()).family.sessionReady, false);
  app.emit("SIGNED_IN", signedIn("new").data.session);
  done(signedIn("old"));
  app.emit("INITIAL_SESSION", signedIn("old").data.session);
  const { family, cart } = await app.render();
  assert.equal(family.userId, "new");
  assert.equal(cart.items[0].productId, "new");
  assert.ok(app.reminders.every(id => id === "new"));
  app.unmount();
});
