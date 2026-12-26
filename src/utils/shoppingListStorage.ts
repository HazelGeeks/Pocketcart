import { isCustomShoppingItem, normalizeShoppingListItems, type ShoppingListItem } from "./shoppingListState";

type ShoppingListStorage = {
  removeItem(key: string): Promise<void>;
  setItem(key: string, value: string): Promise<void>;
};

export async function persistShoppingListMigration(
  storage: ShoppingListStorage,
  destinationKey: string,
  legacyKey: string,
  items: ShoppingListItem[],
) {
  await storage.setItem(destinationKey, JSON.stringify(items));
  await storage.removeItem(legacyKey);
}

// Store the last acknowledged server rows with the local view. Their difference
// represents unsent changes, including deletions, across app restarts.
export type CartCache = { items: ShoppingListItem[]; baseline: ShoppingListItem[] };

function readItems(value: unknown) {
  const items = normalizeShoppingListItems(value);
  if (!Array.isArray(value) || items.length !== value.length) throw new Error("Invalid cart data");
  return items;
}

export function readCartCache(raw: string | null): CartCache {
  const value = raw === null ? [] : JSON.parse(raw);
  if (Array.isArray(value)) {
    const items = readItems(value);
    // Older caches had no pending-write information. A stale quantity or
    // missing server row must never be treated as a new local edit.
    return { items, baseline: items.filter(item => !isCustomShoppingItem(item)) };
  }
  return { items: readItems(value.items), baseline: readItems(value.baseline) };
}

export function cartChanges({ items, baseline }: CartCache) {
  const desired = new Map(items.filter(item => !isCustomShoppingItem(item)).map(item => [item.productId, item]));
  const acknowledged = new Map(baseline.map(item => [item.productId, item]));
  return [...new Set([...acknowledged.keys(), ...desired.keys()])].flatMap(productId => {
    const before = acknowledged.get(productId);
    const after = desired.get(productId);
    return before?.quantity === after?.quantity ? [] : [{ productId, before, after }];
  });
}

export function reconcilePersonalCart(cache: CartCache, server: ShoppingListItem[]) {
  const pending = new Map(cartChanges(cache).map(change => [change.productId, change]));
  const current = new Map(server.map(item => [item.productId, item]));
  let conflict = false;
  for (const { before, after, productId } of pending.values()) {
    const row = current.get(productId);
    if (before?.quantity === row?.quantity && (!before?.updatedAt || before.updatedAt === row?.updatedAt)) {
      if (after) current.set(productId, after);
      else current.delete(productId);
    } else if (after?.quantity !== row?.quantity) conflict = true;
  }

  const items = cache.items.flatMap(local => {
    if (isCustomShoppingItem(local)) return [local];
    const remote = current.get(local.productId);
    if (!remote) return [];
    current.delete(local.productId);
    return [{ ...local, ...remote }];
  });
  return { items: [...items, ...current.values()], baseline: server, conflict };
}
