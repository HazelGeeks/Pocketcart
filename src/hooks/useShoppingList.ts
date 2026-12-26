import { useFamily } from "../contexts/FamilyContext";
import usePersonalShoppingList from "./usePersonalShoppingList";
import useFamilyCart from "./useFamilyCart";
import type { ShoppingListItem } from "../utils/shoppingListState";
export type { ShoppingListItem } from "../utils/shoppingListState";

export default function useShoppingList(profileId: string | null) {
  const family = useFamily();
  const sameAccount = family.sessionReady && family.userId === profileId;
  const personal = usePersonalShoppingList(profileId, sameAccount);
  const shared = useFamilyCart(family.ready && sameAccount ? family.family?.id ?? null : null, profileId);
  const noChange = async () => false;
  const privateOnly = { personalItems: [] as ShoppingListItem[], importPersonal: noChange, personalCount: 0 };
  if (!family.ready || !sameAccount) {
    const offline = Boolean(profileId && sameAccount && family.error);
    const visible = offline && !family.family && (family.lastConfirmed || personal.cached);
    const noop = () => {};
    return {
      ...personal, ...privateOnly, items: visible ? personal.items : [],
      loaded: Boolean(visible && (personal.loaded || personal.items.length)), readOnly: true, familyName: null,
      syncMessage: !family.sessionReady && family.error ? family.error : visible
        ? "Offline · Showing your personal Cart from this device. Reconnect to check family sharing and edit."
        : offline ? "Couldn’t verify family sharing. Reconnect and retry to open your Cart." : "Loading your Cart…",
      addProduct: noChange, addCustomItem: noChange, changeQuantity: noop, toggleCompleted: noop,
      markStored: noChange, reservePurchase: async () => null, removeProduct: noop,
      clear: noop, undoRemove: noop, undoCount: 0,
      reload: async () => { await family.refresh(); if (sameAccount) await personal.reload(); },
    };
  }
  if (!family.family) return { ...personal, ...privateOnly, familyName: null, readOnly: false };
  const personalItems = personal.loaded ? personal.items : [];
  return {
    ...shared, familyName: family.family.name, readOnly: false,
    personalItems, personalCount: personalItems.length,
    syncMessage: shared.syncMessage ?? (personal.syncMessage ? `Personal Cart · ${personal.syncMessage}` : null),
    reload: async () => { await Promise.all([shared.reload(), personal.reload()]); },
    importPersonal: (ids: string[]) => {
      const selected = personalItems.filter(item => ids.includes(item.productId));
      return selected.length ? shared.importItems(selected) : noChange();
    },
  };
}
