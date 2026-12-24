import { hasSupabaseEnv, supabase } from "./supabaseClient";

export type WatchlistItem = {
  id: string;
  user_id: string;
  product_id: string | null;
  store_id: string | null;
  name: string;
  store: string;
  target_price: string | null;
  latest_price: string | null;
  created_at: string;
};

type ServiceResult<T> = {
  data: T;
  error: string | null;
};

function isAuthSessionMissing(message?: string | null): boolean {
  const normalized = message?.toLowerCase() ?? "";
  return (
    normalized.includes("auth session missing") ||
    normalized.includes("session not found")
  );
}

function missingEnvResult<T>(fallback: T): ServiceResult<T> {
  return {
    data: fallback,
    error: "Supabase is not configured. Set EXPO_PUBLIC_SUPABASE_URL and EXPO_PUBLIC_SUPABASE_ANON_KEY.",
  };
}

async function getAuthedUserId(): Promise<ServiceResult<string | null>> {
  if (!hasSupabaseEnv || !supabase) {
    return missingEnvResult(null);
  }

  const {
    data: { user },
    error,
  } = await supabase.auth.getUser();

  if (error) {
    if (isAuthSessionMissing(error.message)) {
      return { data: null, error: "Please sign in first." };
    }
    return { data: null, error: error.message };
  }

  if (!user) {
    return { data: null, error: "Please sign in first." };
  }

  return { data: user.id, error: null };
}

export async function addWatchlistItem(params: {
  name: string;
  store: string;
  targetPrice?: string;
  productId?: string;
  storeId?: string | null;
}): Promise<ServiceResult<WatchlistItem | null>> {
  if (!hasSupabaseEnv || !supabase) {
    return missingEnvResult(null);
  }

  const { data: userId, error: userError } = await getAuthedUserId();
  if (userError || !userId) {
    return { data: null, error: userError ?? "Please sign in first." };
  }

  const result = await watchlistRequest<{ data: WatchlistItem | WatchlistItem[] }>({ action: "add", item: params });
  const saved = result.data?.data;
  return { data: (Array.isArray(saved) ? saved[0] : saved) ?? null, error: result.error };
}

export async function removeWatchlistItem(
  itemId: string,
): Promise<ServiceResult<null>> {
  if (!hasSupabaseEnv || !supabase) {
    return missingEnvResult(null);
  }

  const { data: userId, error: userError } = await getAuthedUserId();
  if (userError || !userId) {
    return { data: null, error: userError ?? "Please sign in first." };
  }

  const { error } = await supabase
    .from("watchlist_items")
    .delete()
    .eq("id", itemId)
    .eq("user_id", userId);

  return {
    data: null,
    error: error ? error.message : null,
  };
}

async function watchlistRequest<T>(body: Record<string, unknown>): Promise<ServiceResult<T | null>> {
  if (!supabase) return missingEnvResult(null);
  try {
    const { data, error } = await supabase.functions.invoke<T & { error?: string }>("watchlist-access", { body });
    if (error) {
      const detail = await error.context?.json?.().catch(() => null);
      return { data: null, error: detail?.error ?? "Could not load product alerts. Please try again." };
    }
    return { data, error: data?.error ?? null };
  } catch { return { data: null, error: "Could not load product alerts. Please try again." }; }
}
export async function getWatchlistAccess(): Promise<ServiceResult<{ items: WatchlistItem[]; activeIds: string[]; unlimited: boolean; isPlus?: boolean } | null>> {
  const auth = await getAuthedUserId();
  if (auth.error) return { data: null, error: auth.error };
  return watchlistRequest({ action: "status" });
}
