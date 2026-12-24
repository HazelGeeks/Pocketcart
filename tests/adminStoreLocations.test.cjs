const test = require("node:test");
const assert = require("node:assert/strict");
const { sourceModule } = require("./helpers/sourceModule.cjs");

const shared = sourceModule("src/services/adminBackoffice/shared.ts", {
  "../../utils/productNames": require("../.tmp-tests/utils/productNames.js"),
}, { process: { env: {} } });

const basic = ["id", "name", "area", "latitude", "longitude", "price_note", "created_at"];
const location = [...basic, "address", "place_id"];
const store = { name: "Downtown", latitude: "49.28", longitude: "-123.12" };

function setup(columns, failure) {
  const writes = [];
  const attempts = [];
  let row = { id: "s1", ...store, address: "123 Main St", place_id: "ChIJ123" };
  const supabase = {
    from(table) {
      assert.equal(table, "stores");
      let payload;
      let fields;
      function run(single) {
        attempts.push(fields);
        if (failure) return { data: null, error: failure };
        const missing = [...fields, ...Object.keys(payload ?? {})].find(key => !columns.includes(key));
        if (missing) return { data: null, error: {
          code: payload ? "PGRST204" : "42703", message: `column stores.${missing} does not exist`,
        } };
        if (payload) {
          writes.push(payload);
          row = { ...row, ...payload };
        }
        const result = Object.fromEntries(fields.map(key => [key, row[key]]));
        return { data: single ? result : [result], error: null };
      }
      return {
        insert(values) { payload = values; return this; },
        update(values) { payload = values; return this; },
        eq(key, value) { assert.equal(key, "id"); assert.equal(value, row.id); return this; },
        select(value) { fields = value.split(/,\s*/); return this; },
        single() { return run(true); },
        order() { return this; },
        overrideTypes() { return run(false); },
      };
    },
  };
  const api = sourceModule("src/services/adminBackoffice/stores.ts", {
    "../supabaseClient": { hasSupabaseEnv: true, supabase },
    "./shared": shared,
  });
  return { api, writes, attempts };
}

test("admin listing keeps store locations when newer store columns are missing", async () => {
  const { api } = setup(location);
  const { data, error } = await api.listAdminStores();
  assert.equal(error, null);
  assert.equal(data[0].address, "123 Main St");
  assert.equal(data[0].place_id, "ChIJ123");
});

test("store creation and edits preserve address and Place ID on the location schema", async () => {
  const { api, writes } = setup(location);
  const created = await api.createAdminStore({ ...store, address: " New St ", placeId: " Place1 " });
  assert.equal(created.error, null);
  assert.equal(created.data.address, "New St");
  assert.equal(created.data.place_id, "Place1");
  const updated = await api.updateAdminStore({ ...store, id: "s1", address: "Main St", placeId: "" });
  assert.equal(updated.error, null);
  assert.equal(updated.data.address, "Main St");
  assert.equal(updated.data.place_id, null);
  assert.equal(writes.length, 2);
});

test("basic stores still work but saving unsupported location data cannot report success", async () => {
  const { api, writes } = setup(basic);
  assert.equal((await api.listAdminStores()).error, null);
  assert.equal((await api.createAdminStore(store)).error, null);
  assert.ok((await api.createAdminStore({ ...store, address: "New St" })).error);
  assert.ok((await api.updateAdminStore({ ...store, id: "s1", placeId: "Place1" })).error);
  assert.equal(writes.length, 1);
});

test("current stores keep all details and omitted location fields survive an edit", async () => {
  const columns = [...location, "brand", "phone", "website", "hours", "store_type", "is_active"];
  const { api, attempts } = setup(columns);
  const { data, error } = await api.updateAdminStore({ ...store, id: "s1", brand: "Market", phone: "555" });
  assert.equal(error, null);
  assert.equal(data.brand, "Market");
  assert.equal(data.phone, "555");
  assert.equal(data.address, "123 Main St");
  assert.equal(data.place_id, "ChIJ123");
  assert.equal(attempts.length, 1);
});

test("column permission errors do not trigger a reduced write", async () => {
  const failure = { code: "42501", message: "permission denied for column address" };
  const { api, attempts } = setup(location, failure);
  const { error } = await api.createAdminStore({ ...store, address: "New St" });
  assert.equal(error, failure.message);
  assert.equal(attempts.length, 1);
});
