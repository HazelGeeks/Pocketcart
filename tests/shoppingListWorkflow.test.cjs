const test = require('node:test');
const assert = require('node:assert/strict');
const { shoppingHookHarness } = require('./helpers/shoppingHookHarness.cjs');
const { hookHarness } = require('./helpers/hookHarness.cjs');
const { sourceModule } = require('./helpers/sourceModule.cjs');
const { normalizeShoppingListItems, addShoppingListProduct, toggleShoppingListItem, restoreShoppingListItems } = require('../.tmp-tests/utils/shoppingListState.js');
const { buildShoppingRecommendation } = require('../.tmp-tests/utils/shoppingOptimizer.js');
const milk = { productId: 'milk', name: 'Milk', unit: '1 L', quantity: 2, category: 'Dairy' };
function memoryStorage() {
  const data = new Map();
  return { data, getItem: async (key) => data.get(key) ?? null, setItem: async (key, value) => { data.set(key, value); }, removeItem: async (key) => { data.delete(key); } };
}

test('purchase checkmarks and custom items survive serialization and reopening', async () => {
  const storage = memoryStorage();
  const harness = shoppingHookHarness(storage);
  let list = await harness.render();
  list.addCustomItem('Kitchen towels');
  list = await harness.render();
  const id = list.items[0].productId;
  list.toggleCompleted(id);
  await harness.render();
  harness.unmount();
  const reopened = shoppingHookHarness(storage);
  const restored = await reopened.render();
  assert.equal(restored.items[0].name, 'Kitchen towels');
  assert.equal(restored.items[0].completed, true);
  assert.ok(restored.items[0].productId.startsWith('custom:'));
  assert.equal(normalizeShoppingListItems(JSON.parse(JSON.stringify(restored.items)))[0].completed, true);
  reopened.unmount();
});

test('undo restores removed items without overwriting subsequent quantities or additions', () => {
  const bread = { ...milk, productId: 'bread', name: 'Bread' };
  const result = restoreShoppingListItems([{ ...milk, quantity: 5 }], [milk, bread]);
  assert.equal(result[0].quantity, 5);
  assert.equal(result.length, 2);
  assert.equal(result[1].name, 'Bread');
});

test('completed items leave the remaining estimate and re-add reopens instead of doubling quantity', () => {
  const checked = toggleShoppingListItem([milk], 'milk');
  const recommendation = buildShoppingRecommendation(checked.filter((item) => !item.completed), [], []);
  assert.equal(recommendation.recommended, null);
  assert.equal(recommendation.unpricedProductIds.length, 0);
  const reopened = addShoppingListProduct(checked, { id: 'milk', name: 'Milk', unit: '1 L' });
  assert.equal(reopened[0].completed, false);
  assert.equal(reopened[0].quantity, 2);
});

test('hook undo and account changes do not restore one account items into another', async () => {
  const harness = shoppingHookHarness(memoryStorage());
  let list = await harness.render('user-a');
  list.addCustomItem('Milk'); list = await harness.render('user-a');
  list.removeProduct(list.items[0].productId); list = await harness.render('user-a');
  assert.equal(list.undoCount, 1);
  list.undoRemove(); list = await harness.render('user-a');
  assert.equal(list.items.length, 1);
  list.clear(); list = await harness.render('user-a');
  list = await harness.render('user-b');
  assert.equal(list.undoCount, 0);
  list.undoRemove(); list = await harness.render('user-b');
  assert.equal(list.items.length, 0);
  harness.unmount();
});

test('local persistence failures are visible instead of claiming the list was saved', async () => {
  const storage = memoryStorage();
  storage.setItem = async () => { throw Error('Disk full'); };
  const harness = shoppingHookHarness(storage);
  const first = await harness.render();
  assert.equal(await first.addCustomItem('Milk'), false);
  const list = await harness.render();
  assert.equal(list.items.length, 0);
  assert.match(list.syncMessage, /Couldn't save/);
  harness.unmount();
});

test('a removal made during remote hydration is not resurrected by the remote result', async () => {
  const storage = memoryStorage();
  storage.data.set('pc-shopping-list-v2.user.a', JSON.stringify([milk]));
  let resolveRead;
  const harness = shoppingHookHarness(storage, { read: () => new Promise((resolve) => { resolveRead = resolve; }) });
  let list = await harness.render('a');
  list.removeProduct('milk');
  resolveRead({ data: [milk], error: null });
  list = await harness.render('a');
  assert.equal(list.loaded, true);
  assert.equal(list.items.length, 0);
  harness.unmount();
});

test('failed remote hydration preserves local operation without overwriting unknown remote contents', async () => {
  let writes = 0;
  const harness = shoppingHookHarness(memoryStorage(), {
    read: async () => { throw Error('Offline'); },
    write: async () => { writes++; return null; },
  });
  let list = await harness.render('a');
  assert.equal(list.loaded, true);
  list.addCustomItem('Napkins'); list = await harness.render('a');
  assert.equal(list.items.length, 1);
  assert.equal(writes, 0);
  assert.match(list.syncMessage, /Couldn't sync/);
  harness.unmount();
});

test('Cart accepts ten products, preserves quantity changes and rejects an eleventh', () => {
  let items = [];
  for (let i = 0; i < 10; i++) items = addShoppingListProduct(items, { id: String(i), name: `Item ${i}`, unit: null });
  assert.equal(items.length, 10);
  assert.equal(addShoppingListProduct(items, { id: 'extra', name: 'Extra', unit: null }), items);
  const updated = addShoppingListProduct(items, { id: '0', name: 'Item 0', unit: null });
  assert.equal(updated.length, 10);
  assert.equal(updated[0].quantity, 2);
  // Reading an older list must never silently delete data above the new limit.
  assert.equal(normalizeShoppingListItems([...items, { ...items[0], productId: 'legacy' }]).length, 11);
});

test('consecutive removals undo in reverse order without losing other edits', async () => {
  const h = shoppingHookHarness(memoryStorage());
  let list = await h.render();
  list.addCustomItem('Tea');
  list.addCustomItem('Rice');
  list.addCustomItem('Milk');
  list = await h.render();
  const id = name => list.items.find(item => item.name === name).productId;
  list.removeProduct(id('Milk'));
  list.removeProduct(id('Rice'));
  list = await h.render();
  list.undoRemove();
  list = await h.render();
  assert.equal(list.items.length, 2);
  assert.ok(id('Rice'));
  assert.equal(list.undoCount, 1);
  list.changeQuantity(id('Tea'), 1);
  list.undoRemove();
  list = await h.render();
  assert.equal(list.items.length, 3);
  assert.equal(list.items.find(item => item.name === 'Tea').quantity, 2);
  assert.equal(list.undoCount, 0);
  list.clear();
  list = await h.render();
  assert.equal(list.undoCount, 3);
  list.dismissUndo();
  list = await h.render();
  assert.equal(list.undoCount, 0);
  h.unmount();
});

test('switching accounts clears guest undo history and does not replay queued edits for another owner', async () => {
  const h = shoppingHookHarness(memoryStorage(), {
    read: id => id === 'a' ? new Promise(() => {}) : Promise.resolve({ data: [], error: null }),
  });
  let list = await h.render();
  list.addCustomItem('Guest item');
  list = await h.render();
  list.clear();
  assert.equal((await h.render()).undoCount, 1);
  const loading = await h.render('a');
  loading.addCustomItem('Private');
  assert.equal((await h.render('a')).loaded, false);
  list = await h.render();
  assert.equal(list.undoCount, 0);
  assert.equal(list.items.length, 0);
  loading.addCustomItem('Expired callback');
  assert.equal((await h.render()).items.length, 0);
  h.unmount();
});

test('making space and dismissing just the latest deletion restores the previous item in a full Cart', async () => {
  const h = shoppingHookHarness(memoryStorage());
  let list = await h.render();
  for (let i = 0; i < 10; i++) list.addCustomItem('Item ' + i);
  list = await h.render();
  list.removeProduct(list.items[0].productId);
  list.addCustomItem('Replacement');
  list = await h.render();
  assert.equal(list.undoBlocked, true);
  list.undoRemove();
  list = await h.render();
  assert.equal(list.items.length, 10);
  list.removeProduct(list.items.find(item => item.name === 'Replacement').productId);
  list = await h.render();
  list.dismissUndo();
  list = await h.render();
  assert.equal(list.undoBlocked, false);
  assert.equal(list.undoCount, 1);
  list.undoRemove();
  list = await h.render();
  assert.equal(list.items.length, 10);
  assert.ok(list.items.some(item => item.name === 'Item 0'));
  assert.equal(list.undoCount, 0);
  h.unmount();
});

test('family undo reports in-flight and failed saves and can retry the same removal', async () => {
  let items = [milk], fail;
  const h = hookHarness(react => {
    const useFamilyCart = sourceModule('src/hooks/useFamilyCart.ts', {
      react,
      'react-native': { AppState: { addEventListener: () => ({ remove() {} }) } },
      'expo-crypto': {},
      '../utils/shoppingListState': require('../.tmp-tests/utils/shoppingListState.js'),
      '../utils/shoppingFreezer': require('../.tmp-tests/utils/shoppingFreezer.js'),
      '../utils/familyCartSync': require('../.tmp-tests/utils/familyCartSync.js'),
      '../utils/productNames': {},
      '../services/family': {
        readFamilyCart: async () => ({ items, revision: 1 }),
        writeFamilyCart: async (_, __, next) => {
          if (next.length && !fail) return new Promise((_, reject) => { fail = reject; });
          items = next;
          return true;
        },
      },
    }, { setInterval() {}, clearInterval() {} }).default;
    return () => useFamilyCart('family', 'user');
  });
  (await h.render()).removeProduct('milk');
  (await h.render()).undoRemove();
  assert.equal((await h.render()).undoBusy, true);
  fail(Error('offline'));
  const failed = await h.render();
  assert.equal(failed.undoBusy, false);
  assert.equal(failed.undoFailed, true);
  assert.equal(failed.undoCount, 1);
  failed.undoRemove();
  const retried = await h.render();
  assert.equal(retried.items.length, 1);
  assert.equal(retried.undoCount, 0);
  assert.equal(retried.undoFailed, false);
  h.unmount();
});

test('Home and product detail do not claim an addition while family membership is loading', async () => {
  const toasts = [];
  const h = hookHarness(react => sourceModule('src/hooks/useNativeProductActions.ts', {
    react, '../utils/shoppingListState': require('../.tmp-tests/utils/shoppingListState.js'),
    '../services/watchlist': {}, '../utils/serviceErrors': {}, '../utils/productNames': {},
  }).default);
  const product = { id: 'milk' };
  const actions = await h.render({
    catalog: { filteredProducts: [product] },
    shell: { showToast: text => toasts.push(text) },
    shopping: { listLoading: true, syncMessage: 'Loading your Cart…', addProduct: () => assert.fail('Cart not ready') },
  });
  actions.addProductToShoppingList(product);
  actions.addShoppingProductFromHome('milk');
  assert.deepEqual(toasts, ['Loading your Cart…', 'Loading your Cart…']);
  h.unmount();
});
