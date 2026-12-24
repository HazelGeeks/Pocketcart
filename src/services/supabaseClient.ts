import AsyncStorage from "@react-native-async-storage/async-storage";
import { createClient } from "@supabase/supabase-js";

export const supabaseUrl = process.env.EXPO_PUBLIC_SUPABASE_URL ?? "";
export const supabaseAnonKey = process.env.EXPO_PUBLIC_SUPABASE_ANON_KEY ?? "";

export const hasSupabaseEnv =
  supabaseUrl.trim().length > 0 && supabaseAnonKey.trim().length > 0;

// Admin tokens live only in this document. Never restore the customer session,
// write admin credentials to AsyncStorage or broadcast them to other tabs.
const adminDocument =
  typeof window !== "undefined" && window.location?.pathname?.replace(/\/+$/, "") === "/admin";

export const supabase = hasSupabaseEnv
  ? createClient(supabaseUrl, supabaseAnonKey, {
      auth: {
        ...(adminDocument ? { storageKey: "pocketcart-admin" } : { storage: AsyncStorage }),
        autoRefreshToken: true,
        persistSession: !adminDocument,
        detectSessionInUrl: false,
      },
    })
  : null;
