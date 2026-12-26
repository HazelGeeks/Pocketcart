import AsyncStorage from "@react-native-async-storage/async-storage";
import React from "react";
import { randomUUID } from "expo-crypto";
import type { MarketProduct } from "../services/marketData";
import { productDisplayName } from "../utils/productNames";
import { listSyncedShoppingListItems, saveShoppingListChange } from "../services/shoppingList";
import {
  addShoppingListProduct, canAddCartProduct, CART_LIMIT_MESSAGE, changeShoppingListQuantity,
  clearConfirmedItems, mergeShoppingListItems, removeShoppingListProduct, toggleShoppingListItem,
  restoreShoppingListItems, recordCartRemoval, cartUndoState, dismissCartRemoval, type CartUndo,
  CART_PRODUCT_LIMIT, type ShoppingListItem,
} from "../utils/shoppingListState";
import { markShoppingItemStored } from "../utils/shoppingFreezer";
import { cartChanges, readCartCache, reconcilePersonalCart, type CartCache } from "../utils/shoppingListStorage";

export type { ShoppingListItem } from "../utils/shoppingListState";

const LEGACY_KEY = "pc-shopping-list-v1";
const GUEST_KEY = "pc-shopping-list-v2.guest";
const OFFLINE = "Couldn't sync your Cart. Changes are saved on this device. Retry when you’re online.";
const CONFLICT = "Your Cart changed on another device. Check the latest items before trying again.";
type View = {
  key: string;
  items: ShoppingListItem[];
  loaded: boolean;
  cached: boolean;
  syncMessage: string | null;
  localMessage: string | null;
};
type Session = CartCache & View & {
  writable: boolean;
  online: boolean;
  syncing: boolean;
  save: () => Promise<boolean>;
  sync: (read: boolean) => Promise<void>;
  publish: () => void;
};

export default function usePersonalShoppingList(profileId: string | null, enabled = true) {
  const key = !enabled ? "" : profileId ? `pc-shopping-list-v2.user.${profileId}` : GUEST_KEY;
  const [view, setView] = React.useState<View | null>(null);
  const [undo, setUndo] = React.useState<CartUndo | null>(null);
  const [retry, setRetry] = React.useState(0);
  const current = React.useRef<Session | null>(null);
  // Serialize storage independently of network latency, including guest migration.
  const storage = React.useRef(Promise.resolve());

  React.useEffect(() => {
    setUndo(null);
    setView(null);
    if (!key) return;
    const active = () => current.current === session;
    const session: Session = {
      key, items: [], baseline: [], loaded: false, writable: false, cached: false,
      localMessage: null, syncMessage: null, online: false, syncing: false,
      publish() {
        if (!active()) return;
        const { items, loaded, cached, syncMessage, localMessage } = session;
        setView({ key, items, loaded, cached, syncMessage, localMessage });
      },
      save() {
        if (!session.writable || !active()) return Promise.resolve(false);
        const { items, baseline } = session;
        const value = JSON.stringify(profileId ? { items, baseline } : items);
        const task = storage.current.then(async () => {
          await AsyncStorage.setItem(key, value);
          session.cached = true;
          return true;
        }).catch(() => {
          session.localMessage = "Couldn't save your list on this device. Check your storage and retry.";
          session.publish();
          return false;
        });
        storage.current = task.then(() => undefined);
        return task;
      },
      async sync(read) {
        if (!profileId || !active() || !session.writable || session.syncing) return;
        session.syncing = true;
        try {
          if (read) {
            const response = await listSyncedShoppingListItems(profileId);
            if (!active()) return;
            if (response.error) throw new Error(response.error);
            const next = reconcilePersonalCart(session, response.data);
            session.items = next.items;
            session.baseline = next.baseline;
            session.online = true;
            session.syncMessage = next.conflict ? CONFLICT : null;
            session.loaded = true;
            session.publish();
            if (!await session.save()) return;
          }
          while (active() && session.online) {
            const change = cartChanges(session)[0];
            if (!change) break;
            const result = await saveShoppingListChange(profileId, change);
            if (!active()) return;
            if (result.conflict) {
              session.online = false;
              session.syncMessage = CONFLICT;
              break;
            }
            // A newer local edit may have arrived during the request. Only
            // acknowledge the exact row that was sent, then recompute the diff.
            session.baseline = session.baseline.filter(row => row.productId !== change.productId);
            if (change.after) session.baseline.push({
              productId: change.productId, name: change.after.name, unit: change.after.unit,
              quantity: change.after.quantity, updatedAt: result.updatedAt,
            });
            if (!await session.save()) break;
          }
        } catch {
          session.online = false;
          session.syncMessage = OFFLINE;
        } finally {
          session.syncing = false;
          session.loaded = true;
          session.publish();
        }
      },
    };
    current.current = session;
    storage.current = storage.current.then(async () => {
      const [raw, guestRaw, legacyRaw] = await Promise.all([
        AsyncStorage.getItem(key), profileId ? AsyncStorage.getItem(GUEST_KEY) : null,
        AsyncStorage.getItem(LEGACY_KEY),
      ]);
      if (!active()) return;
      const primary = readCartCache(raw);
      // A v2 array cannot distinguish an offline addition from an item
      // removed elsewhere. Keep the original under its owner's key before
      // converting, without restoring it to the server automatically.
      if (profileId && raw && primary.items.length && Array.isArray(JSON.parse(raw))) {
        const recoveryKey = `${key}.pre-sync`;
        if (await AsyncStorage.getItem(recoveryKey) === null)
          await AsyncStorage.setItem(recoveryKey, raw);
        if (!active()) return;
      }
      const guest = mergeShoppingListItems(readCartCache(legacyRaw).items, readCartCache(guestRaw).items);
      // A newly added guest product is explicit intent, even if a stale
      // pre-login cache also contained the same product at a larger quantity.
      const guestIds = new Set(guest.map(item => item.productId));
      session.items = [...primary.items.filter(item => !guestIds.has(item.productId)), ...guest];
      session.baseline = primary.baseline.filter(item => !guestIds.has(item.productId));
      session.cached = raw !== null;
      if (legacyRaw || guestRaw) {
        const { items, baseline } = session;
        await AsyncStorage.setItem(key, JSON.stringify(profileId ? { items, baseline } : items));
        if (legacyRaw) await AsyncStorage.removeItem(LEGACY_KEY);
        if (guestRaw) await AsyncStorage.removeItem(GUEST_KEY);
      }
      if (!active()) return;
      session.writable = true;
      session.loaded = !profileId;
      session.publish();
      if (profileId) void session.sync(true);
    }).catch(() => {
      // A failed read is not an empty list. Never write until a retry succeeds.
      session.localMessage = "Couldn't read your saved Cart. Retry to load it safely.";
      session.publish();
    });
    return () => { current.current = null; };
  }, [key, retry, profileId]);

  const session = current.current;
  const owner = view?.key === key && session?.key === key ? session : null;
  const items = owner && view ? view.items : [];
  const active = () => owner !== null && owner === current.current && owner.writable;
  const fail = (message: string) => {
    if (owner && active()) { owner.localMessage = message; owner.publish(); }
    return Promise.resolve(false);
  };
  const mutate = async (next: ShoppingListItem[], captureUndo = false) => {
    if (!owner || !active()) return false;
    const before = owner.items;
    const removed = captureUndo ? before.filter(row => !next.some(item => item.productId === row.productId)) : [];
    owner.items = next;
    owner.localMessage = null;
    owner.publish();
    const saved = await owner.save();
    if (!active()) return false;
    if (!saved) {
      if (owner.items === next) owner.items = before;
      owner.publish();
      return false;
    }
    if (removed.length) setUndo(previous => recordCartRemoval(previous, key, removed));
    void owner.sync(false);
    return true;
  };
  const add = (product: Parameters<typeof addShoppingListProduct>[1]) => {
    if (!owner || !active()) return Promise.resolve(false);
    if (!canAddCartProduct(owner.items, product.id)) return fail(CART_LIMIT_MESSAGE);
    if (owner.items.some(item => item.productId === product.id && !item.completed && item.quantity >= 99))
      return fail("Quantity is already at the limit of 99.");
    return mutate(addShoppingListProduct(owner.items, product));
  };
  const { batch, undoCount, undoBlocked } = cartUndoState(undo, key, items);
  return {
    items, loaded: Boolean(owner && view?.loaded), cached: Boolean(owner && view?.cached),
    syncMessage: owner && view ? view.localMessage ?? view.syncMessage : null,
    reload: async () => {
      if (!owner) return;
      if (!owner.writable) setRetry(n => n + 1);
      else if (owner === current.current) {
        owner.localMessage = null;
        if (profileId) await owner.sync(true);
        else { await owner.save(); owner.publish(); }
      }
    },
    addProduct: (product: MarketProduct) => add({
      id: product.id, name: productDisplayName(product), unit: product.unit, category: product.category,
    }),
    addCustomItem: (name: string) => name.trim()
      ? add({ id: `custom:${randomUUID()}`, name: name.trim().slice(0, 120), unit: null, category: "Other items" })
      : Promise.resolve(false),
    changeQuantity: (id: string, delta: number) => owner && mutate(changeShoppingListQuantity(owner.items, id, delta)),
    toggleCompleted: (id: string) => owner && mutate(toggleShoppingListItem(owner.items, id, randomUUID())),
    removeProduct: (id: string) => owner && mutate(removeShoppingListProduct(owner.items, id), true),
    clear: () => owner && mutate(clearConfirmedItems(owner.items, items), true),
    reservePurchase: async (item: ShoppingListItem) => {
      if (!owner || !active()) return null;
      const row = owner.items.find(entry => entry.productId === item.productId);
      if (!row?.completed || row.freezerItemId || row.quantity !== item.quantity ||
          (item.purchaseId && item.purchaseId !== row.purchaseId)) return null;
      if (row.purchaseId) return row.purchaseId;
      const purchaseId = randomUUID();
      return await mutate(owner.items.map(entry => entry === row ? { ...entry, purchaseId } : entry)) ? purchaseId : null;
    },
    markStored: (id: string, freezerId: string) => owner
      ? mutate(markShoppingItemStored(owner.items, id, freezerId)) : Promise.resolve(false),
    undoCount, undoBlocked, undoBusy: false, undoFailed: false,
    dismissUndo: () => setUndo(previous => dismissCartRemoval(previous, key, batch)),
    undoRemove: async () => {
      if (!owner || !batch || !active()) return;
      const restored = restoreShoppingListItems(owner.items, batch);
      if (restored.length <= CART_PRODUCT_LIMIT && await mutate(restored))
        setUndo(previous => dismissCartRemoval(previous, key, batch));
    },
  };
}
