import type { cartChanges } from "../utils/shoppingListStorage";
import type { ShoppingListItem } from "../utils/shoppingListState";
import { hasSupabaseEnv, supabase } from "./supabaseClient";

type ServiceResult<T> = {
  data: T;
  error: string | null;
};

type ShoppingListRow = {
  user_id: string;
  product_id: string;
  name: string;
  unit: string | null;
  quantity: number;
  updated_at: string;
};

async function validateUser(userId: string): Promise<string | null> {
  if (!hasSupabaseEnv || !supabase) return "Supabase is not configured.";
  const { data, error } = await supabase.auth.getUser();
  if (error) return error.message;
  if (!data.user || data.user.id !== userId) return "Please sign in first.";
  return null;
}

export async function listSyncedShoppingListItems(
  userId: string,
): Promise<ServiceResult<ShoppingListItem[]>> {
  const authError = await validateUser(userId);
  if (authError || !supabase) return { data: [], error: authError };

  const { data, error } = await supabase
    .from("shopping_list_items")
    .select("user_id, product_id, name, unit, quantity, updated_at")
    .eq("user_id", userId)
    .order("updated_at", { ascending: true });

  const rows = (data ?? []) as ShoppingListRow[];
  return {
    data: rows.map((row) => ({
      productId: row.product_id,
      name: row.name,
      updatedAt: row.updated_at,
      unit: row.unit,
      quantity: Math.max(1, Math.min(99, Math.round(Number(row.quantity) || 1))),
    })),
    error: error?.message ?? null,
  };
}

// Restrict every write to the row and version the shopper actually saw.
// In particular an update must never insert a product another device removed.
export async function saveShoppingListChange(
  userId: string,
  { before, after, productId }: ReturnType<typeof cartChanges>[number],
) {
  const authError = await validateUser(userId);
  if (authError || !supabase) throw new Error(authError ?? "Please sign in first.");
  const table = supabase.from("shopping_list_items");
  const write = before
    ? (after
        ? table.update({ quantity: after.quantity, updated_at: new Date().toISOString() })
        : table.delete())
      .eq("user_id", userId).eq("product_id", productId)
      .eq("updated_at", before.updatedAt!).eq("quantity", before.quantity)
    : table.insert({ user_id: userId, product_id: productId, name: after!.name, unit: after!.unit, quantity: after!.quantity });
  const { data, error } = await write.select("updated_at").maybeSingle();
  if (error && error.code !== "23505") throw error;
  if (!data) return { conflict: true } as const;
  return { conflict: false, updatedAt: String(data.updated_at) } as const;
}
