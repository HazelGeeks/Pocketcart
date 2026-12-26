const { hookHarness } = require("./helpers/hookHarness.cjs");
const { sourceModule } = require("./helpers/sourceModule.cjs");
const assert = require("node:assert/strict");
const test = require("node:test");

test("the sale alert tracks the branch shown in the detail, including an in-app-only notice", async () => {
  const saved = [], notices = [];
  const h = hookHarness(react => sourceModule("src/hooks/useNativeProductActions.ts", {
    react, "../utils/shoppingListState": {}, "../utils/productNames": { productDisplayName: p => p.name },
    "../utils/serviceErrors": {},
    "../services/watchlist": { addWatchlistItem: async item => { saved.push(item); return { error: null }; } },
  }).default);
  const product = { id: "milk", name: "Milk", best_store_id: "B", best_store_name: "Other",
    preferred_store_id: "A", preferred_store_name: "Selected", preferred_store_price: 4.25 };
  const options = {
    catalog: { selectedProduct: product, setActionMessage() {}, setAddSubmitting() {} },
    shell: { showToast: s => notices.push(s) },
    alerts: { loadWatchlist() {} }, account: { profile: { id: "user" } }, alertsEnabled: false,
  };
  await (await h.render(options)).addSelectedToWatchlist();
  assert.equal(saved[0].storeId, "A");
  assert.equal(saved[0].store, "Selected");
  const { selectSaleAlertPrices } = sourceModule("supabase/functions/_shared/saleAlertSelection.ts", {});
  const nextSale = selectSaleAlertPrices({
    explicitStoreId: saved[0].storeId, favoriteStoreIds: ["B"],
    rows: [{ store_id: "A", priceValue: 3.75, observed_at: new Date(0).toISOString(),
      valid_from: null, valid_to: null }],
  });
  assert.equal(nextSale.current.store_id, "A");
  assert.match(notices[0], /notifications are off/);
  product.preferred_store_price = null;
  await (await h.render({ ...options, alertsEnabled:true })).addSelectedToWatchlist();
  assert.equal(saved[1].storeId, "B");
  assert.equal(notices[1], "Sale alert enabled.");
  h.unmount();
});

test("temporary profile lookup failure retains only the current session's local identity", async () => {
  const noop = () => {};
  const h = hookHarness(react => sourceModule("src/hooks/useNativeAccount.ts", {
    react, "./useBilling": () => ({}), "./useNativeAccountLinks": noop,
    "./useNativeProfileActions": () => ({}), "./useProfilePreferences": () => ({}),
    "./useNativeAuthActions": () => ({}), "../services/supabaseClient": { hasSupabaseEnv: true },
    "../services/userProfile": { getCurrentUserProfile: async () => ({ data: null, error: "offline" }) },
  }).default);
  const options = { activeTab: "more", sessionProfile: { id:"alice", email:"a@example.invalid" } };
  assert.equal((await h.render(options)).profile.id, "alice");
  assert.equal((await h.render({ ...options, sessionProfile: { id: "bob" } })).profile.id, "bob");
  assert.equal((await h.render({ ...options, sessionProfile: null })).profile, null);
  h.unmount();
});

test("an expired session, a failed account switch and late responses never expose another inbox", async () => {
  let resolveOld;
  let mode = "ok";
  const h = hookHarness(react => sourceModule("src/hooks/useNativeSaleAlerts.ts", {
    react, "react-native": { Platform: { OS: "ios" } },
    "../services/supabaseClient": { hasSupabaseEnv: true },
    "../utils/serviceErrors": { isSignInRequiredMessage: () => false },
    "../services/pushNotifications": {},
    "../services/watchlist": {
      getWatchlistAccess: async () => {
        if (mode === "offline") throw new Error("offline");
        return { data: { items: [{ id: "milk", user_id: "A" }], activeIds: ["milk"] }, error: null };
      },
    },
    "../services/saleAlerts": {
      syncSaleAlertsForWatchlist: async () => {
        if (mode === "pending") await new Promise(resolve => { resolveOld = resolve; });
        return { data: { alerts: [{ user_id: "A", read_at: null }], created: [] }, error: null };
      },
    },
  }).default);
  const options = { activeTab: "alerts", userId: "A", showToast() {} };
  const first = await h.render(options);
  assert.equal(first.monitoredItems.length, 1);
  assert.equal(first.unreadAlertCount, 1);
  mode = "pending";
  const pending = first.loadWatchlist();
  await new Promise(resolve => setImmediate(resolve));
  mode = "offline";
  const other = { ...options, userId: "B" };
  const switched = await h.render(other);
  assert.equal(switched.monitoredItems.length, 0);
  assert.equal(switched.alertsLoading, false);
  assert.ok(switched.alertsMessage);
  resolveOld();
  await pending;
  assert.equal((await h.render(other)).unreadAlertCount, 0);
  mode = "ok";
  assert.equal((await h.render(options)).unreadAlertCount, 1);
  const guest = await h.render({ ...options, userId: null });
  assert.equal(guest.unreadAlertCount, 0);
  assert.equal(guest.monitoredItems.length, 0);
  h.unmount();
});
