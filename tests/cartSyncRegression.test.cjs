const test = require('node:test');
const assert = require('node:assert/strict');
const { shoppingHookHarness } = require('./helpers/shoppingHookHarness.cjs');
const { hookHarness } = require('./helpers/hookHarness.cjs');
const { sourceModule } = require('./helpers/sourceModule.cjs');
const state = require('../.tmp-tests/utils/shoppingListState.js');

const milk = { productId: 'milk', name: 'Milk', unit: '1 L', quantity: 3 };
const bread = { productId: 'bread', name: 'Bread', unit: null, quantity: 1 };
const cartKey = 'pc-shopping-list-v2.user.u';
const guestKey = 'pc-shopping-list-v2.guest';

function disk(values = {}) {
  const data = new Map(Object.entries(values));
  return {
    data, getItem: async key => data.get(key) ?? null,
    setItem: async (key, text) => data.set(key, text),
    removeItem: async key => data.delete(key),
  };
}
function server(initial) {
  const rows = new Map(initial.map(item => [item.productId, { ...item, updatedAt: '1' }]));
  const writes = [];
  return {
    rows, writes,
    read: async () => ({ data: [...rows.values()], error: null }),
    write: async (user, { productId, before, after }) => {
      assert.equal(user, 'u');
      writes.push(productId);
      if (before?.updatedAt !== rows.get(productId)?.updatedAt) return { conflict: true };
      const updatedAt = String(writes.length + 1);
      if (after) rows.set(productId, { ...after, updatedAt });
      else rows.delete(productId);
      return { conflict: false, updatedAt };
    },
  };
}

test('opening an old personal cache respects a server deletion or reduction and does not write', async () => {
  for (const remote of [[], [{ ...milk, quantity: 1 }]]) {
    const db = server(remote);
    const storage = disk({ [cartKey]: JSON.stringify([milk, { ...bread, productId: 'custom:bread' }]) });
    const app = shoppingHookHarness(storage, db);
    const cart = await app.render('u');
    assert.equal(cart.items.find(row => row.productId === 'milk')?.quantity, remote[0]?.quantity);
    assert.equal(cart.items.some(row => row.productId === 'custom:bread'), true);
    assert.equal(db.writes.length, 0);
    app.unmount();
  }
});

test('editing another product while a second device is active never overwrites unrelated rows', async () => {
  const db = server([milk]);
  const app = shoppingHookHarness(disk(), db);
  const cart = await app.render('u');
  db.rows.set('bread', bread);
  cart.changeQuantity('milk', -1);
  await app.render('u');
  assert.deepEqual(db.writes, ['milk']);
  assert.equal(db.rows.get('milk').quantity, 2);
  assert.equal(db.rows.get('bread'), bread);
  db.rows.delete('milk');
  cart.changeQuantity('milk', 1);
  const stale = await app.render('u');
  assert.equal(db.rows.has('milk'), false);
  assert.match(stale.syncMessage, /another device/);
  await stale.reload();
  const fresh = await app.render('u');
  assert.equal(fresh.items.length, 1);
  assert.equal(fresh.items[0].productId, 'bread');
  app.unmount();
});

test('offline quantity edits and deletions survive a restart and only apply to unchanged versions', async () => {
  for (const concurrent of [false, true]) {
    const db = server([milk, bread]);
    const storage = disk();
    let app = shoppingHookHarness(storage, db);
    await app.render('u');
    app.unmount();
    app = shoppingHookHarness(storage, { read: async () => { throw Error('offline'); } });
    const offline = await app.render('u');
    offline.changeQuantity('milk', -1);
    offline.removeProduct('bread');
    await app.render('u');
    app.unmount();
    if (concurrent) db.rows.set('milk', { ...milk, quantity: 1, updatedAt: '9' });
    app = shoppingHookHarness(storage, db);
    const restored = await app.render('u');
    assert.equal(db.rows.has('bread'), false);
    assert.equal(db.rows.get('milk').quantity, concurrent ? 1 : 2);
    assert.equal(restored.items[0].quantity, concurrent ? 1 : 2);
    assert.equal(db.writes.length, concurrent ? 1 : 2);
    app.unmount();
  }
});

test('a failed local read, including malformed data, never empties the old Cart', async () => {
  for (const failure of ['read', 'json']) {
    const original = JSON.stringify([milk]);
    const storage = disk({ [guestKey]: original });
    const get = storage.getItem;
    storage.getItem = async key => {
      if (key !== guestKey) return null;
      if (failure === 'json') return '{bad';
      throw Error('device locked');
    };
    const app = shoppingHookHarness(storage);
    const failed = await app.render();
    assert.equal(failed.loaded, false);
    assert.equal(await failed.addCustomItem('Accidental replacement'), false);
    assert.match(failed.syncMessage, /read/);
    assert.equal(storage.data.get(guestKey), original);
    storage.getItem = get;
    await failed.reload();
    assert.equal((await app.render()).items[0].name, 'Milk');
    app.unmount();
  }
});

test('a guest list moves into one account only, including after failed network hydration', async () => {
  const storage = disk({ [guestKey]: JSON.stringify([milk]) });
  const app = shoppingHookHarness(storage, { read: async () => { throw Error('offline'); } });
  assert.equal((await app.render('u')).items.length, 1);
  assert.equal(storage.data.has(guestKey), false);
  assert.equal((await app.render('other')).items.length, 0);
  assert.equal((await app.render()).items.length, 0);
  assert.equal((await app.render('u')).items[0].productId, 'milk');
  app.unmount();
});

function familyApp(db, user) {
  let uuid = 0;
  return hookHarness(react => {
    const useCart = sourceModule('src/hooks/useFamilyCart.ts', {
      react, 'react-native': { AppState: { addEventListener: () => ({ remove() {} }) } },
      'expo-crypto': { randomUUID: () => user + '-' + ++uuid },
      '../utils/shoppingListState': state,
      '../utils/shoppingFreezer': require('../.tmp-tests/utils/shoppingFreezer.js'),
      '../utils/familyCartSync': require('../.tmp-tests/utils/familyCartSync.js'),
      '../utils/productNames': {},
      '../services/family': {
        readFamilyCart: async () => structuredClone(db),
        writeFamilyCart: async (_, revision, rows) => {
          if (db.offline) throw Error('offline');
          if (db.revision !== revision) return false;
          db.revision++;
          db.items = structuredClone(rows);
          return true;
        },
      },
    }, { setInterval() {}, clearInterval() {} }).default;
    return () => useCart('family', user);
  });
}

test('clear confirmation preserves a new family product and a concurrently changed quantity', async () => {
  const db = { items: [milk, bread], revision: 1 };
  const app = familyApp(db, 'a');
  const confirmation = (await app.render()).clear;
  db.items = [milk, { ...bread, quantity: 2 }, { ...bread, productId: 'tea' }];
  db.revision++;
  await confirmation();
  assert.deepEqual(db.items.map(row => row.productId), ['bread','tea']);
  const after = await app.render();
  assert.equal(after.undoCount, 1);
  after.undoRemove();
  await app.render();
  assert.equal(db.items.length, 3);
  assert.equal(db.items[0].quantity, 2);
  app.unmount();
});

test('two simultaneous freezer transfers use one purchase ID and a later purchase uses a new ID', async () => {
  const db = { items: [{ ...milk, completed: true }], revision: 1 };
  const first = familyApp(db, 'a');
  const second = familyApp(db, 'b');
  const a = await first.render();
  const b = await second.render();
  const [x, y] = await Promise.all([a.reservePurchase(a.items[0]), b.reservePurchase(b.items[0])]);
  assert.ok(x);
  assert.equal(y, x);
  assert.equal(await a.markStored('milk', x), true);
  assert.equal(await b.reservePurchase(b.items[0]), null);
  (await first.render()).toggleCompleted('milk');
  (await first.render()).toggleCompleted('milk');
  const next = await first.render();
  assert.notEqual(next.items[0].purchaseId, x);
  assert.equal(next.items[0].freezerItemId, undefined);
  assert.equal(await b.markStored('milk', x), false);
  first.unmount(); second.unmount();
});

test('full or failed family writes never confirm additions', async () => {
  const db = { items: Array.from({length:10}, (_,i) => ({ ...milk, productId:String(i) })), revision: 1 };
  const app = familyApp(db, 'a');
  const cart = await app.render();
  assert.equal(await cart.addCustomItem('Limes'), false);
  db.items = [];
  db.offline = true;
  assert.equal(await cart.addCustomItem('Limes'), false);
  assert.equal(db.items.length, 0);
  app.unmount();
});

test('legacy personal cache keeps a private original even when the server has no items', async () => {
  const raw = JSON.stringify([milk]);
  const storage = disk({[cartKey]: raw});
  const db = server([]);
  const app = shoppingHookHarness(storage, db);
  assert.equal((await app.render('u')).items.length, 0);
  assert.equal(storage.data.get(cartKey + '.pre-sync'), raw);
  assert.equal((await app.render('other')).items.length, 0);
  assert.equal(db.writes.length, 0);
  app.unmount();

  const locked = disk({[cartKey]: raw});
  const originalSet = locked.setItem;
  locked.setItem = async (key, value) => {
    if (key.endsWith('.pre-sync')) throw Error('storage full');
    return originalSet(key, value);
  };
  const recovered = shoppingHookHarness(locked, db);
  assert.equal((await recovered.render('u')).loaded, false);
  assert.equal(locked.data.get(cartKey), raw);
  recovered.unmount();
});

test('personal service scopes modifications to owner, product, quantity and version without an upsert', async () => {
  const log = [];
  const query = {
    eq(k,v) { log.push([k,v]); return this; },
    select() { return this; },
    async maybeSingle() { return {data:null,error:null}; },
  };
  const api = sourceModule('src/services/shoppingList.ts', {
    './supabaseClient': {hasSupabaseEnv:true, supabase:{
      auth:{getUser:async()=>({data:{user:{id:'u'}}})},
      from:()=>({
        update:() => { log.push('update'); return query; },
        delete:() => { log.push('delete'); return query; },
      }),
    }},
  });
  const before = {...milk, updatedAt:'2026-12-25T00:00:00Z'};
  for (const after of [undefined, {...milk,quantity:2}]) {
    log.length = 0;
    const result = await api.saveShoppingListChange('u',{productId:milk.productId,before,after});
    assert.equal(result.conflict,true);
    assert.deepEqual(log, [after?'update':'delete',['user_id','u'],['product_id','milk'],['updated_at',before.updatedAt],['quantity',3]]);
  }
  await assert.rejects(api.saveShoppingListChange('other',{productId:'milk',before}), /sign in/);
});

const native = { View:'View', Pressable:'Pressable', Text:'Text', TextInput:'TextInput',
  useWindowDimensions:()=>({width:375,fontScale:1}) };
const createElement = (type, props, ...children) => ({type,props,children});
const nodes = view => Array.isArray(view) ? view.flatMap(nodes) :
  view && typeof view === 'object' ? [view,...nodes(view.children)] : [];
const text = view => typeof view === 'string' ? view :
  Array.isArray(view) ? view.map(text).join('') : text(view?.children ?? []);
const ui = {
  'react-native':native, '../../screens/nativeAppStyles':{st:{}},
  '../../shared/design/palette':{marketingPalette:{}}, '../icons/AppIcon':{AppIcon:'Icon'},
};

test('custom entry keeps the query on failure, shows its sharing scope, and acknowledges success only after saving', async () => {
  const h = hookHarness(react => sourceModule('src/components/nativeApp/ShoppingListComposer.tsx',{
    ...ui, react:{...react, createElement},
    '../../utils/productNames':{}, '../../hooks/useShoppingProductSearch':{useShoppingProductSearch:()=>({products:[]})},
  }).ShoppingListComposer);
  let success = false;
  const render = () => h.render({shared:true,signedIn:true,onAddCustom:async()=>success});
  const input = view => nodes(view).find(item=>item.type==='TextInput').props;
  const add = view => nodes(view).find(item=>item.type==='Pressable' && text(item).includes('Add “')).props.onPress();
  input(await render()).onChangeText('Limes');
  let view = await render();
  assert.match(text(view),/shared with your family/);
  assert.doesNotMatch(text(view),/saved on this device/);
  add(view);
  view = await render();
  assert.equal(input(view).value,'Limes');
  assert.doesNotMatch(text(view), /Added Limes/);
  success=true;
  add(view);
  view = await render();
  assert.equal(input(view).value,'');
  assert.match(text(view),/Added Limes/);
  h.unmount();
});

test('offline Cart keeps a usable retry while hiding all modifying controls', () => {
  let retries = 0;
  const {ShoppingListPanel} = sourceModule('src/components/nativeApp/ShoppingListPanel.tsx',{
    ...ui,react:{createElement},
    '../../hooks/useScopedState':(_scope,initial)=>[initial],
    '../../contexts/FamilyContext':{useFamily:()=>({})},
    './ShoppingFreezerSheet':{}, './PersonalCartImport':{}, './CartSummary':{},
    './ShoppingListGroups':{ShoppingListGroups:'Groups'}, './ShoppingListComposer':{ShoppingListComposer:'Composer'},
  });
  for (const listLoading of [true,false]) {
    const view = ShoppingListPanel({userId:'u',personalItems:[],items:[milk],listLoading,readOnly:true,
      message:'Cannot verify family sharing',recommendation:{recommended:null,unpricedProductIds:[]},
      onRetry:()=>retries++,horizontalPad:16});
    const controls = nodes(view).filter(node=>node.type==='Pressable');
    assert.equal(controls.length,1);
    assert.equal(text(controls[0]),'Retry');
    controls[0].props.onPress();
    assert.ok(!nodes(view).some(node=>node.type==='Composer' || node.type==='Groups'));
    if(!listLoading) assert.match(text(view),/Milk/);
  }
  assert.equal(retries,2);
});

test('a restored purchase expands the collapsed Purchased group', async () => {
  const h = hookHarness(react => sourceModule('src/components/nativeApp/ShoppingListGroups.tsx',{
    ...ui,react:{...react,createElement},'./ShoppingBasketRow':{ShoppingBasketRow:'Row'},
  }).ShoppingListGroups);
  const completed = {...milk,completed:true};
  const render = items => h.render({items,horizontalPad:16});
  const toggle = view => nodes(view).find(node=>node.type==='Pressable').props;
  toggle(await render([completed])).onPress();
  assert.equal(toggle(await render([completed])).accessibilityState.expanded,false);
  const restored = await render([completed,{...bread,completed:true}]);
  assert.equal(toggle(restored).accessibilityState.expanded,true);
  assert.equal(nodes(restored).filter(node=>node.type==='Row').length,2);
  h.unmount();
});

test('an explicit guest addition survives an older cache for the same product without reviving the larger quantity', async () => {
  const db = server([]);
  const storage = disk({ [guestKey]: JSON.stringify([{ ...milk, quantity: 1 }]), [cartKey]: JSON.stringify([milk]) });
  const app = shoppingHookHarness(storage, db);
  const cart = await app.render('u');
  assert.equal(cart.items.length, 1);
  assert.equal(cart.items[0].quantity, 1);
  assert.equal(db.rows.get('milk').quantity, 1);
  assert.equal(storage.data.has(guestKey), false);
  app.unmount();
});
