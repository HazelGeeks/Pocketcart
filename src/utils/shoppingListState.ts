export const CART_PRODUCT_LIMIT = 10;
export const CART_LIMIT_MESSAGE = "Cart holds up to 10 products. Remove an item before adding another.";

export function canAddCartProduct(items: ShoppingListItem[], productId: string): boolean {
  return items.some(item => item.productId === productId) || items.length < CART_PRODUCT_LIMIT;
}

export type ShoppingListItem = {
  productId: string;
  name: string;
  unit: string | null;
  quantity: number;
  category?: string;
  thumbnailUrl?: string | null;
  completed?: boolean;
  freezerItemId?: string;
  purchaseId?: string;
  updatedAt?: string;
};

type ShoppingListProduct = Pick<ShoppingListItem, "name" | "unit" | "category"> & { id: string };

export function normalizeShoppingListItems(value: unknown): ShoppingListItem[] {
  if (!Array.isArray(value)) return [];

  return value.flatMap((item) => {
    if (typeof item !== "object" || item === null) return [];

    const candidate = item as Partial<ShoppingListItem>;
    if (typeof candidate.productId !== "string" || typeof candidate.name !== "string") {
      return [];
    }

    return [{
      productId: candidate.productId,
      name: candidate.name,
      unit: typeof candidate.unit === "string" ? candidate.unit : null,
      quantity: Math.max(1, Math.min(99, Math.round(Number(candidate.quantity) || 1))),
      ...(typeof candidate.category === "string" ? { category: candidate.category } : {}),
      ...(typeof candidate.freezerItemId === "string" ? { freezerItemId: candidate.freezerItemId } : {}),
      ...(typeof candidate.purchaseId === "string" ? { purchaseId: candidate.purchaseId } : {}),
      ...(typeof candidate.updatedAt === "string" ? { updatedAt: candidate.updatedAt } : {}),
      ...(typeof candidate.completed === "boolean" ? { completed: candidate.completed } : {}),
    }];
  });
}

export function addShoppingListProduct(
  items: ShoppingListItem[],
  product: ShoppingListProduct,
): ShoppingListItem[] {
  const existing = items.find((item) => item.productId === product.id);
  if (existing) {
    return items.map((item) =>
      item.productId === product.id
        ? { ...item, ...(item.completed ? { completed: false, freezerItemId: undefined, purchaseId: undefined } : {}), quantity: item.completed ? item.quantity : Math.min(99, item.quantity + 1) }
        : item,
    );
  }

  if (!canAddCartProduct(items, product.id)) return items;
  return [...items, {
    productId: product.id,
    name: product.name,
    unit: product.unit,
    quantity: 1,
    ...(product.category ? { category: product.category } : {}),
  }];
}

export function changeShoppingListQuantity(
  items: ShoppingListItem[],
  productId: string,
  delta: number,
): ShoppingListItem[] {
  return items.flatMap((item) => {
    if (item.productId !== productId) return [item];
    const quantity = item.quantity + delta;
    return quantity <= 0 ? [] : [{ ...item, quantity: Math.min(99, quantity) }];
  });
}

export function removeShoppingListProduct(
  items: ShoppingListItem[],
  productId: string,
): ShoppingListItem[] {
  return items.filter((item) => item.productId !== productId);
}

export function mergeShoppingListItems(
  localItems: ShoppingListItem[],
  remoteItems: ShoppingListItem[],
): ShoppingListItem[] {
  const merged = new Map<string, ShoppingListItem>();

  for (const item of [...remoteItems, ...localItems]) {
    const current = merged.get(item.productId);
    if (!current) {
      merged.set(item.productId, item);
      continue;
    }

    merged.set(item.productId, {
      ...current,
      ...item,
      productId: item.productId,
      name: item.name || current.name,
      unit: item.unit ?? current.unit,
      quantity: Math.max(current.quantity, item.quantity),
    });
  }

  return [...merged.values()];
}

export function mergeShoppingListItemSources(
  ...sources: ShoppingListItem[][]
): ShoppingListItem[] {
  return sources.reduce(
    (merged, source) => mergeShoppingListItems(merged, source),
    [],
  );
}

export function isCustomShoppingItem(item: Pick<ShoppingListItem, "productId">): boolean {
  return item.productId.startsWith("custom:");
}

export function toggleShoppingListItem(items: ShoppingListItem[], productId: string, purchaseId?: string): ShoppingListItem[] {
  return items.map(item => item.productId === productId
    ? { ...item, completed: !item.completed, ...(item.completed ? { freezerItemId: undefined, purchaseId: undefined } : purchaseId ? { purchaseId } : {}) }
    : item);
}

export function clearConfirmedItems(current: ShoppingListItem[], confirmed: ShoppingListItem[]) {
  return current.filter(item => !confirmed.some(old =>
    old.productId === item.productId && old.quantity === item.quantity &&
    old.completed === item.completed && old.freezerItemId === item.freezerItemId &&
    old.purchaseId === item.purchaseId && old.updatedAt === item.updatedAt));
}

export function restoreShoppingListItems(items: ShoppingListItem[], removed: ShoppingListItem[]): ShoppingListItem[] {
  // Restore only deleted entries; preserve quantity changes and new additions made since deletion.
  return [...items, ...removed.filter((item) => !items.some((current) => current.productId === item.productId))];
}

export type CartUndo = { scope: string; batches: ShoppingListItem[][] };

export function recordCartRemoval(previous: CartUndo | null, scope: string, removed: ShoppingListItem[]) {
  if (!removed.length) return previous;
  const batches = previous?.scope === scope ? previous.batches : [];
  return { scope, batches: [removed, ...batches].slice(0, CART_PRODUCT_LIMIT) };
}

export function cartUndoState(undo: CartUndo | null, scope: string | null, items: ShoppingListItem[]) {
  const batch = undo?.scope === scope ? undo.batches[0] : undefined;
  return {
    batch,
    undoCount: batch?.length ?? 0,
    undoBlocked: Boolean(batch && restoreShoppingListItems(items, batch).length > CART_PRODUCT_LIMIT),
  };
}

export function dismissCartRemoval(previous: CartUndo | null, scope: string | null, batch?: ShoppingListItem[]) {
  if (!batch || previous?.scope !== scope || previous.batches[0] !== batch) return previous;
  return previous.batches.length > 1 ? { scope: previous.scope, batches: previous.batches.slice(1) } : null;
}
