export type FreezerStorageArea = "fridge" | "freezer";

export type FreezerItemDraft = {
  name: string;
  storageArea: FreezerStorageArea;
  storageUnitId?: string | null;
  productId?: string | null;
  quantity: string;
  unit: string;
  expiresOn: string;
  note: string;
};

export type ValidFreezerItemInput = {
  name: string;
  storageArea: FreezerStorageArea;
  storageUnitId?: string | null;
  productId?: string | null;
  quantity: number;
  unit: string | null;
  expiresOn: string | null;
  note: string | null;
};

export type FreezerExpiryState = "expired" | "soon" | "later";

export function emptyFreezerItemDraft(): FreezerItemDraft {
  return {
    name: "",
    storageArea: "fridge",
    quantity: "1",
    unit: "",
    expiresOn: "",
    note: "",
  };
}

function validDateOnly(value: string): boolean {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const [year, month, day] = value.split("-").map(Number);
  const date = new Date(Date.UTC(year, month - 1, day));
  return (
    date.getUTCFullYear() === year &&
    date.getUTCMonth() === month - 1 &&
    date.getUTCDate() === day
  );
}

export function validateFreezerItemDraft(
  draft: FreezerItemDraft,
): { ok: true; value: ValidFreezerItemInput } | { ok: false; error: string; field?: "name" | "quantity" } {
  const name = draft.name.trim();
  if (!name) return { ok: false, field: "name", error: "Food name is required." };
  if (name.length > 100) return { ok: false, field: "name", error: "Food name must be 100 characters or fewer." };

  if (!["fridge", "freezer"].includes(draft.storageArea)) return { ok: false, error: "Choose a refrigerator or freezer." };
  if (draft.storageUnitId && !/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(draft.storageUnitId)) {
    return { ok: false, error: "Choose a valid storage location." };
  }

  if (draft.productId && !/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(draft.productId)) {
    return { ok: false, error: "Choose a valid catalog product." };
  }

  const text = draft.quantity.trim().replace(",", ".");
  const quantity = /^(?:\d+|\d*\.\d{1,2})$/.test(text) ? Number(text) : Number.NaN;
  if (!Number.isFinite(quantity) || quantity < 0.01 || quantity > 9999) {
    return { ok: false, field: "quantity", error: "Quantity must be 0.01 to 9,999." };
  }

  const unit = draft.unit.trim();
  if (unit.length > 30) return { ok: false, error: "Unit must be 30 characters or fewer." };

  const expiresOn = draft.expiresOn.trim();
  if (expiresOn && !validDateOnly(expiresOn)) {
    return { ok: false, error: "Best-before date must use YYYY-MM-DD." };
  }

  const note = draft.note.trim();
  if (note.length > 300) return { ok: false, error: "Note must be 300 characters or fewer." };

  return {
    ok: true,
    value: {
      name,
      storageArea: draft.storageArea,
      ...(draft.storageUnitId ? { storageUnitId: draft.storageUnitId } : {}),
      ...(draft.productId !== undefined ? { productId: draft.productId } : {}),
      quantity: Math.round(quantity * 100) / 100,
      unit: unit || null,
      expiresOn: expiresOn || null,
      note: note || null,
    },
  };
}

export function getFreezerExpiryState(
  expiresOn: string | null,
  today = new Date(),
): FreezerExpiryState | null {
  if (!expiresOn || !validDateOnly(expiresOn)) return null;
  const [year, month, day] = expiresOn.split("-").map(Number);
  const expiryTime = Date.UTC(year, month - 1, day);
  const todayTime = Date.UTC(today.getFullYear(), today.getMonth(), today.getDate());
  const days = Math.floor((expiryTime - todayTime) / 86_400_000);
  if (days < 0) return "expired";
  if (days <= 3) return "soon";
  return "later";
}
