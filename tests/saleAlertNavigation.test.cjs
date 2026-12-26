const assert = require("node:assert/strict");
const test = require("node:test");
const { hookHarness } = require("./helpers/hookHarness.cjs");
const { sourceModule } = require("./helpers/sourceModule.cjs");

const settle = () => new Promise((resolve) => setImmediate(resolve));
function tap(identifier, alertId, extra = {}) {
  return {
    notification: {
      request: { identifier, content: { data: { route: "alerts", alertId, ...extra } } },
    },
  };
}

function setup(last = null) {
  let listener, resume;
  const opened = [],
    queries = [],
    products = [],
    stores = [];
  const notifications = {
    addNotificationResponseReceivedListener(callback) {
      listener = callback;
      return {
        remove() {
          listener = undefined;
        },
      };
    },
    getLastNotificationResponse: () => last,
    clearLastNotificationResponse() {
      last = null;
    },
  };
  const supabase = {
    from(table) {
      const filters = {};
      return {
        select(fields) {
          filters.fields = fields;
          return this;
        },
        eq(key, value) {
          filters[key] = value;
          return this;
        },
        single() {
          return new Promise((resolve) => queries.push({ table, filters, resolve }));
        },
      };
    },
    rpc(name, args) {
      stores.push([name, args.p_alert_id]);
      return { data: { storeIds: ["one"], retailer: "Grocer" } };
    },
  };
  const harness = hookHarness((react) => {
    const navigate = sourceModule("src/hooks/useSaleAlertNavigation.ts", {
      react,
      "react-native": { Platform: { OS: "ios" }, AppState: { addEventListener: (_,cb) => { resume = cb; return { remove() { resume = null; } }; } } },
      "expo-notifications": notifications,
      "../services/supabaseClient": { supabase },
    }).default;
    const product = sourceModule("src/hooks/useNativeAlertProduct.ts", {
      react,
      "../services/marketData": {
        listProducts: (options) =>
          new Promise((resolve) => products.push({ id: options.productIds[0], resolve })),
      },
    }).default;
    const toast = (text) => opened.push(text);
    return ({ user, tab = "home" }) =>
      navigate(
        user,
        (ids, name) => opened.push([ids, name]),
        product(tab, (row) => opened.push(row.id), toast),
        () => opened.push("inbox"),
        toast,
      );
  });
  return {
    ...harness,
    opened,
    queries,
    products,
    stores,
    send(response) {
      last = response;
      listener?.(response);
    },
    resume: () => resume?.("active"),
    last: () => last,
  };
}

test("a launch tap waits for login and opens the owned product once across tab changes", async () => {
  const push = tap("request", "sale", { product_id: "forged" });
  const app = setup(push);
  await app.render({ user: null });
  assert.equal(app.queries.length, 0);
  await app.render({ user: "alice" });
  app.send(push);
  await app.render({ user: "alice", tab: "more" });
  assert.equal(app.queries.length, 1);
  const [query] = app.queries;
  assert.equal(query.table, "sale_alerts");
  assert.deepEqual(query.filters, { fields: "alert_key,product_id,store_id", id: "sale", user_id: "alice" });
  query.resolve({ data: { alert_key: "apple|sale", product_id: "apple" } });
  await settle();
  assert.equal(app.products[0].id, "apple");
  app.products[0].resolve({ data: [{ id: "apple" }] });
  await settle();
  assert.deepEqual(app.opened, ["apple"]);
  assert.equal(app.last(), null);
  app.unmount();
});

test("live taps preserve flyer navigation, accept a new push for the same alert and handle removed products", async () => {
  const app = setup();
  await app.render({ user: "alice" });
  for (const id of ["first", "second"]) {
    app.send(tap(id, "weekly"));
    app.queries.shift().resolve({ data: { alert_key: "flyer|weekly", product_id: null } });
    await settle();
  }
  assert.deepEqual(app.stores, Array(2).fill(["flyer_notification_destination", "weekly"]));
  app.send(tap("third", "gone"));
  app.queries.shift().resolve({ data: { alert_key: "old", product_id: null } });
  await settle();
  assert.deepEqual(app.opened, [[["one"], "Grocer"], [["one"], "Grocer"], "inbox"]);
  app.unmount();
});

test("unrelated, malformed and inaccessible taps cannot navigate or clear another notification", async () => {
  const app = setup();
  await app.render({ user: "alice" });
  app.send(tap("other", "x", { route: "freezer" }));
  app.send(tap("missing", null));
  assert.equal(app.queries.length, 0);
  app.send(tap("foreign", "unowned"));
  app.queries.shift().resolve({ data: null, error: { code: "PGRST116", message: "no row" } });
  await settle();
  assert.deepEqual(app.opened, []);
  assert.equal(app.products.length, 0);
  app.send(tap("sale", "old"));
  const reminder = tap("reminder", "y", {
    route: "freezer",
    kind: "freezer-expiry",
    userId: "alice",
  });
  app.send(reminder);
  app.queries.shift().resolve({ data: { alert_key: "old", product_id: null } });
  await settle();
  assert.equal(app.last(), reminder);
  assert.deepEqual(app.opened, []);
  app.unmount();
});

test("a newer tap and signing out invalidate in-flight sale and product requests", async () => {
  const app = setup();
  await app.render({ user: "alice" });
  app.send(tap("one", "a"));
  app.send(tap("two", "b"));
  app.queries.shift().resolve({ data: { alert_key: "flyer|a", product_id: null } });
  app.queries.shift().resolve({ data: { alert_key: "b", product_id: "apple" } });
  await settle();
  assert.deepEqual(app.stores, []);
  await app.render({ user: null });
  app.products[0].resolve({ data: [{ id: "apple" }] });
  await settle();
  assert.deepEqual(app.opened, []);
  app.unmount();
});

test("a cold-start flyer waits through an inbox connection failure, retries, then opens only once", async () => {
  const tap1 = tap("launch", "flyer");
  const app = setup(tap1);
  await app.render({ user: "alice" });
  app.queries.shift().resolve({ data: null, error: { message: "offline" }, status: 0 });
  await settle();
  assert.equal(app.last(), tap1);
  assert.equal(app.opened[0], "inbox");
  assert.equal((await app.render({ user: "alice" })).canRetry, true);
  app.resume(); app.resume();
  assert.equal(app.queries.length, 1);
  app.queries.shift().resolve({ data: { alert_key: "flyer|id", product_id: null } });
  await settle();
  assert.deepEqual(app.opened.at(-1), [["one"], "Grocer"]);
  assert.equal(app.last(), null);
  assert.equal((await app.render({ user: "alice" })).canRetry, false);
  app.resume();
  assert.equal(app.queries.length, 0);
  app.unmount();
});

test("a downstream product failure preserves the push for a manual retry", async () => {
  const p = tap("tap1", "sale");
  const app = setup(p);
  const row = { data: { product_id: "milk", store_id: "branch", alert_key: "price" } };
  await app.render({ user: "alice" });
  app.queries.shift().resolve(row);
  await settle();
  app.products.shift().resolve({ data: [], error: "offline" });
  await settle();
  assert.equal(app.last(), p);
  const state = await app.render({ user: "alice" });
  state.retryPending();
  app.queries.shift().resolve(row);
  await settle();
  app.products.shift().resolve({ data: [{ id: "milk" }] });
  await settle();
  assert.equal(app.last(), null);
  assert.equal(app.opened.at(-1), "milk");
  app.unmount();
});
