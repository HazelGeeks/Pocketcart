import { CART_PRODUCT_LIMIT, CART_LIMIT_MESSAGE, type CartUndo, recordCartRemoval, cartUndoState, dismissCartRemoval } from "../utils/shoppingListState";
import React from "react";
import { AppState } from "react-native";
import { randomUUID } from "expo-crypto";
import type { MarketProduct } from "../services/marketData";
import { readFamilyCart, writeFamilyCart } from "../services/family";
import { mutateFamilyCart, setFamilyItemCompleted } from "../utils/familyCartSync";
import { productDisplayName } from "../utils/productNames";
import { clearConfirmedItems, addShoppingListProduct, changeShoppingListQuantity, removeShoppingListProduct, restoreShoppingListItems, type ShoppingListItem } from "../utils/shoppingListState";
import { markShoppingItemStored } from "../utils/shoppingFreezer";
export default function useFamilyCart(familyId: string | null, userId: string | null) {
  const scope = familyId && userId ? `${userId}/${familyId}` : null;
  const [snapshot, setSnapshot] = React.useState<{ scope: string | null; items: ShoppingListItem[]; loaded: boolean }>({ scope: null, items: [], loaded: false });
  const [readError, setReadError] = React.useState<string | null>(null);
  const [syncMessage, setSyncMessage] = React.useState<string | null>(null);
  const [undo, setUndo] = React.useState<CartUndo | null>(null);
  const [failedUndo, setFailedUndo] = React.useState<ShoppingListItem[] | null>(null);
  const [saving, setSaving] = React.useState(false);
  const current = React.useRef(scope);
  current.current = scope;
  const chain = React.useRef(Promise.resolve());
  const pending = React.useRef(0);
  const version = React.useRef(0);
  const reload = React.useCallback(async () => {
    if (!scope || pending.current) return;
    const request = ++version.current;
    try {
      const result = await readFamilyCart(scope.split("/")[1]);
      if (current.current === scope && request === version.current && !pending.current) {
        setSnapshot({ scope, items: result.items, loaded: true });
        setReadError(null);
      }
    } catch (error) {
      if (current.current === scope && request === version.current) { setReadError(error instanceof Error ? error.message : "Could not refresh the family Cart."); }
    }
  }, [scope]);
  React.useEffect(() => {
    setReadError(null); setSyncMessage(null); setUndo(null); setFailedUndo(null);
    void reload();
    const timer = setInterval(() => { if (AppState.currentState === "active") void reload(); }, 5000);
    const resume = AppState.addEventListener("change", next => { if (next === "active") void reload(); });
    return () => { version.current++; clearInterval(timer); resume.remove(); };
  }, [reload]);
  const mutate = React.useCallback((fn: (items: ShoppingListItem[]) => ShoppingListItem[], captureUndo = false, restored?: ShoppingListItem[]) => {
    if (!scope || current.current !== scope) return Promise.resolve(false);
    pending.current++; version.current++; setSaving(true);
    const save = chain.current.then(async () => {
      if (current.current !== scope) return false;
      let removed: ShoppingListItem[] = [];
      const items = await mutateFamilyCart(() => readFamilyCart(scope.split("/")[1]), (revision, next) => writeFamilyCart(scope.split("/")[1], revision, next), before => {
        const next = fn(before);
        if (next.length > CART_PRODUCT_LIMIT && next.length > before.length) throw new Error(CART_LIMIT_MESSAGE);
        removed = before.filter(item => !next.some(value => value.productId === item.productId));
        return next;
      }, () => current.current === scope);
      if (current.current === scope) {
        setSnapshot({ scope, items, loaded: true }); setSyncMessage(null); setReadError(null);
        if (captureUndo) setUndo(previous => recordCartRemoval(previous, scope, removed));
        if (restored) {
          setUndo(previous => dismissCartRemoval(previous, scope, restored));
          setFailedUndo(null);
        }
      }
      return current.current === scope;
    }).catch(error => {
      if (current.current === scope) {
        if (restored) setFailedUndo(restored);
        setSyncMessage(`${error instanceof Error ? error.message : "Could not confirm your change."} Refresh the Cart before trying again.`);
      }
      return false;
    }).finally(() => { pending.current--; if (!pending.current) { setSaving(false); void reload(); } });
    chain.current = save.then(() => undefined);
    return save;
  }, [scope, reload]);
  const items = snapshot.scope === scope ? snapshot.items : [];
  const { batch, undoCount, undoBlocked } = cartUndoState(undo, scope, items);
  return {
    items,
    loaded: snapshot.scope === scope && snapshot.loaded,
    syncMessage: saving ? "Saving to your family Cart…" : syncMessage ?? readError,
    reload: () => { setSyncMessage(null); return reload(); },
    importItems: (items: ShoppingListItem[]) => mutate(currentItems => restoreShoppingListItems(currentItems, items.map(({ freezerItemId: _stored, purchaseId: _purchase, updatedAt: _version, ...item }) =>
      item.completed ? { ...item, purchaseId: randomUUID() } : item))),
    addProduct: (product: MarketProduct) => mutate(items => {
      if (items.length >= CART_PRODUCT_LIMIT && !items.some(item => item.productId === product.id)) throw new Error(CART_LIMIT_MESSAGE);
      if (items.some(item => item.productId === product.id && !item.completed && item.quantity >= 99)) throw new Error("Quantity is already at the limit of 99.");
      return addShoppingListProduct(items, { id: product.id, name: productDisplayName(product), unit: product.unit, category: product.category }); }),
    addCustomItem: (name: string) => { const text = name.trim().slice(0,120); const id = `custom:${randomUUID()}`; if (!text) return Promise.resolve(false); return mutate(items => { if (items.length >= CART_PRODUCT_LIMIT) throw new Error(CART_LIMIT_MESSAGE); return addShoppingListProduct(items, { id, name: text, unit: null, category: "Other items" }); }); },
    changeQuantity: (id: string, delta: number) => mutate(items => changeShoppingListQuantity(items, id, delta)),
    toggleCompleted: (id: string) => { const completed = !snapshot.items.find(item => item.productId === id)?.completed; const purchaseId = randomUUID(); mutate(items => setFamilyItemCompleted(items, id, completed, purchaseId)); },
    reservePurchase: async (item: ShoppingListItem) => {
      let purchaseId: string | null = null;
      const saved = await mutate(rows => {
        const row = rows.find(entry => entry.productId === item.productId);
        if (!row?.completed || row.freezerItemId || row.quantity !== item.quantity ||
            (item.purchaseId && row.purchaseId !== item.purchaseId))
          throw new Error("This purchase has changed or was already added to My Freezer.");
        // Older app versions did not assign purchase IDs. Competing reservations
        // retry against the winning cart revision and reuse the same UUID.
        purchaseId = row.purchaseId ?? randomUUID();
        return row.purchaseId ? rows : rows.map(entry => entry === row ? { ...entry, purchaseId: purchaseId! } : entry);
      });
      return saved ? purchaseId : null;
    },
    markStored: (id: string, freezerId: string) => mutate(rows => {
      if (!rows.some(row => row.productId === id && row.completed && row.purchaseId === freezerId))
        throw new Error("This purchase changed while you were saving.");
      return markShoppingItemStored(rows, id, freezerId);
    }),
    removeProduct: (id: string) => mutate(items => removeShoppingListProduct(items, id), true),
    clear: () => mutate(rows => clearConfirmedItems(rows, items), true),
    dismissUndo: () => setUndo(previous => dismissCartRemoval(previous, scope, batch)),
    undoCount,
    undoBlocked,
    undoBusy: saving,
    undoFailed: failedUndo === batch,
    undoRemove: () => {
      if (batch && !undoBlocked && !pending.current) mutate(currentItems => restoreShoppingListItems(currentItems, batch), false, batch);
    },
  };
}
