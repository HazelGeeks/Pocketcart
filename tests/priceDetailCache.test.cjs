const test = require("node:test");
const assert = require("node:assert/strict");
const { sourceModule } = require("./helpers/sourceModule.cjs");

function setup() {
  let now = 0,
    calls = 0,
    error = null;
  const cache = sourceModule("src/utils/requestCache.ts", {}, { Date: { now: () => now } });
  const data = [
    {
      id: "price", store_id: "local",
      observed_at: new Date(0).toISOString(),
      valid_from: new Date(10).toISOString(),
      valid_to: new Date(20).toISOString(),
    },
  ];
  const service = sourceModule(
    "src/services/marketData/priceDetails.ts",
    {
      "../supabaseClient": { hasSupabaseEnv: true, supabase: {} },
      "../../utils/requestCache": cache,
      "./priceRowQueries": {
        fetchPriceRows: async () => {
          calls++;
          return { data, error };
        },
      },
      "./priceHistory": { productPriceHistoryFromRows: () => [{ price: now < 10 ? 5 : 3 }] },
      "./storePrices": { latestStorePricesFromRows: () => [{ price: now > 20 ? null : 3 }] },
    },
    { Date: { now: () => now, parse: Date.parse } },
  );
  return {
    service,
    setNow: (v) => {
      now = v;
    },
    setError: (v) => {
      error = v;
    },
    calls: () => calls,
  };
}

test("reopening/concurrent detail views share reads and sale start/end boundaries force refresh", async () => {
  const h = setup();
  await Promise.all([
    h.service.listProductPriceDetails("milk"),
    h.service.listProductPriceDetails(" milk "),
  ]);
  assert.equal(h.calls(), 1);
  h.setNow(9);
  await h.service.listProductPriceDetails("milk");
  assert.equal(h.calls(), 1);
  h.setNow(10);
  assert.equal((await h.service.listProductPriceDetails("milk")).data.history[0].price, 3);
  assert.equal(h.calls(), 2);
  h.setNow(20);
  await h.service.listProductPriceDetails("milk");
  assert.equal(h.calls(), 2);
  h.setNow(21);
  assert.equal((await h.service.listProductPriceDetails("milk")).data.storePrices[0].price, null);
  assert.equal(h.calls(), 3);
  h.setNow(60021);
  await h.service.listProductPriceDetails("milk");
  assert.equal(h.calls(), 4);
});

test("detail errors are not cached and distinct products have separate entries", async () => {
  const h = setup();
  h.setError({ message: "offline" });
  assert.equal((await h.service.listProductPriceDetails("milk")).error, "offline");
  h.setError(null);
  assert.equal((await h.service.listProductPriceDetails("milk")).error, null);
  await h.service.listProductPriceDetails("bread");
  assert.equal(h.calls(), 3);
});

test("a manual or foreground refresh replaces the still valid cached result", async () => {
  const h = setup();
  const original = await h.service.listProductPriceDetails("milk");
  h.setNow(5);
  const refreshed = await h.service.listProductPriceDetails("milk", true);
  assert.equal(original.checkedAt, 0);
  assert.equal(refreshed.checkedAt, 5);
  assert.equal((await h.service.listProductPriceDetails("milk")).checkedAt, 5);
  assert.equal(h.calls(), 2);
});

test("overlapping store flyers keep the selected store active until its own end date", () => {
  const base = {
    "../supabaseClient": {}, "./priceRowQueries": {}, "./fallbacks": {},
    "./priceDataHelpers": sourceModule("src/services/marketData/priceDataHelpers.ts", {
      "../../utils/businessDateTime": { BUSINESS_TIME_ZONE: "America/Vancouver" },
      "../../utils/saleSession": sourceModule("src/utils/saleSession.ts", {}),
      "./shared": { parseNumber: Number },
    }),
  };
  const service = sourceModule("src/services/marketData/storePrices.ts", base);
  const date = days => new Date(Date.now() + days * 86400000).toISOString();
  const sale = (store_id, price, from, to) => ({ id: store_id + price, product_id: "apple",
    store_id, price, observed_at: date(from), valid_from: date(from), valid_to: date(to) });
  const prices = service.latestStorePricesFromRows([
    sale("A", 9, -14, -6), sale("A", 6, -5, 1), sale("B", 7, -3, 3),
    sale("C", 1, -2, -1), sale("D", 3, 1, 7),
  ]);
  assert.deepEqual(Array.from(prices, row => [row.store_id, row.price, row.previous_price]),
    [["A", 6, 9], ["B", 7, null]]);
});
