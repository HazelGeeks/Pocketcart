const test = require('node:test');
const assert = require('node:assert/strict');
const { sourceModule } = require('./helpers/sourceModule.cjs');
const react = { createElement: (type, props, ...children) => ({ type, props, children }) };
const { CartSummary } = sourceModule('src/components/nativeApp/CartSummary.tsx', {
  react, 'react-native': { Text: 'Text', View: 'View', StyleSheet: { create: value => value } },
  '../../screens/nativeAppData': { money: new Intl.NumberFormat('en-CA', { style: 'currency', currency: 'CAD' }) },
  '../../screens/nativeAppStyles': { st: {} }, '../../shared/design/palette': { marketingPalette: {} },
});
const text = node => typeof node === 'string' ? node : (node?.children ?? []).map(text).join(' ');
const props = { stacked: false, familyName: null, itemCount: 2, pendingCount: 2, total: null, unpricedCount: 2, loading: false, listLoading: false };
test('Cart distinguishes unavailable prices, zero prices, partial estimates and loading', () => {
  assert.match(text(CartSummary(props)), /No current prices/);
  assert.doesNotMatch(text(CartSummary(props)), /\$0/);
  assert.match(text(CartSummary({ ...props, total: 0, unpricedCount: 0 })), /\$0\.00/);
  assert.match(text(CartSummary({ ...props, total: 4.49, unpricedCount: 1 })), /\$4\.49.*Subtotal · 1 unpriced/);
  assert.match(text(CartSummary({ ...props, loading: true })), /Updating/);
});

test('only a nonempty completed cart shows All set', () => {
  const empty = text(CartSummary({ ...props, itemCount: 0, pendingCount: 0 }));
  assert.match(empty, /No items yet/);
  assert.doesNotMatch(empty, /All set|No current prices/);
  assert.match(text(CartSummary({ ...props, pendingCount: 0 })), /All set/);
});

test('Cart stacks both summary and rows when large text needs more width', () => {
  const window = { width: 375, fontScale: 1 };
  const { ShoppingListPanel } = sourceModule('src/components/nativeApp/ShoppingListPanel.tsx', {
    react, 'react-native': { View: 'View', useWindowDimensions: () => window },
    '../../hooks/useScopedState': (_scope, value) => [value],
    '../../contexts/FamilyContext': { useFamily: () => ({}) },
    '../../screens/nativeAppStyles': { st: {} },
    './PersonalCartImport': {}, './ShoppingFreezerSheet': {}, './ShoppingListComposer': {},
    './CartSummary': { CartSummary }, './ShoppingListGroups': { ShoppingListGroups: 'Groups' },
  });
  const items = [{ name: 'Apples' }, { name: 'Bananas' }];
  const cart = () => ShoppingListPanel({
    ...props, items, horizontalPad: 16, recommendation: { recommended: null, unpricedProductIds: ['a', 'b'] },
  }).children;
  const layoutKeys = children => [CartSummary, 'Groups'].map(type => children.find(node => node?.type === type).props.key);
  const original = layoutKeys(cart());
  for (const [width, fontScale, stacked] of [[375, 1, false], [375, 2.1, true], [432, 1.7, true], [768, 1.7, false]]) {
    Object.assign(window, { width, fontScale });
    const children = cart();
    if (fontScale !== 1) {
      for (const [i, key] of layoutKeys(children).entries()) assert.notEqual(key, original[i]);
    }
    const summary = CartSummary(children.find(node => node?.type === CartSummary).props);
    assert.equal(children.find(node => node?.type === 'Groups').props.stacked, stacked);
    assert.equal(summary.props.style.flexDirection ?? 'column', stacked ? 'column' : 'row');
    assert.match(text(summary), /My Cart 2 to buy No current prices/);
    if (stacked) {
      const title = summary.children[0];
      assert.equal(title.props.style.flexWrap, 'wrap');
      assert.equal(title.children[0].props.numberOfLines, undefined);
    }
  }
});

test('Stacked cart rows give the product and its actions separate lines', () => {
  const deps = {
    react: { ...react, useState: value => [value] },
    'react-native': { View: 'View', Pressable: 'Pressable', Text: 'Text', StyleSheet: { create: value => value } },
    '../../shared/design/palette': { marketingPalette: {} }, './fonts': { F: {} },
  };
  const { shoppingListStyles: st } = sourceModule('src/screens/nativeAppStyles/shoppingListStyles.ts', deps);
  const { ShoppingBasketRow } = sourceModule('src/components/nativeApp/ShoppingBasketRow.tsx', {
    ...deps, './CartProductThumbnail': {}, './CartSwipeRow': {}, '../icons/AppIcon': {},
    '../../screens/nativeAppData': {}, '../../screens/nativeAppStyles': { st },
    '../../utils/shoppingListState': { isCustomShoppingItem: () => true },
  });
  const item = { productId: 'a', name: 'Apples', quantity: 1 };
  for (const stacked of [false, true]) {
    const row = ShoppingBasketRow({ stacked, horizontalPad: 16, item, plan: null, loading: false });
    const heading = row.children[0].children[0];
    const [, copy, actions] = heading.children;
    assert.equal(text(copy.children[0]), 'Apples');
    assert.equal(copy.children[0].props.numberOfLines, undefined);
    assert.equal(Object.assign({}, ...heading.props.style).flexWrap, stacked ? 'wrap' : undefined);
    assert.equal(actions.props.style.width, stacked ? '100%' : undefined);
    assert.equal(actions.props.accessibilityLabel, 'Actions for Apples');
    assert.match(text(actions), /Custom item/);
  }
});
