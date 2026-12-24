import { hasSupabaseEnv, supabase } from "../supabaseClient";
import { isSessionMissing, missingEnvResult, userFromAuth } from "./shared";
import type { AdminUser, ServiceResult } from "./types";

export async function getAdminUser(): Promise<ServiceResult<AdminUser | null>> {
  if (!hasSupabaseEnv || !supabase) return missingEnvResult(null);

  const {
    data: { user },
    error,
  } = await supabase.auth.getUser();

  if (error) {
    if (isSessionMissing(error.message)) return { data: null, error: null };
    return { data: null, error: error.message };
  }

  return { data: userFromAuth(user), error: null };
}

export async function getAdminAccess(): Promise<ServiceResult<boolean>> {
  if (!hasSupabaseEnv || !supabase) return missingEnvResult(false);

  if (!__DEV__) {
    const { data } = await supabase.auth.getSession();
    if (!data.session) return { data: false, error: null };
    const response = await fetch("/admin/access", {
      headers: { Authorization: `Bearer ${data.session.access_token}` },
      credentials: "omit",
      cache: "no-store",
      redirect: "error",
      signal: AbortSignal.timeout(10000),
    });
    if (response.status === 401 || response.status === 403) return { data: false, error: null };
    if (!response.ok) return { data: false, error: "Could not verify admin access." };
    return { data: (await response.json()) === true, error: null };
  }
  // The local Expo development server has no Cloudflare Worker.
  const { data, error } = await supabase.rpc("is_admin");
  if (error) return { data: false, error: error.message };
  return { data: data === true, error: null };
}

export async function signInAdmin(params: {
  email: string;
  password: string;
}): Promise<ServiceResult<AdminUser | null>> {
  if (!hasSupabaseEnv || !supabase) return missingEnvResult(null);

  const { data, error } = await supabase.auth.signInWithPassword({
    email: params.email.trim(),
    password: params.password,
  });

  if (error) return { data: null, error: error.message };
  const user = userFromAuth(data.user);
  if (!user || !data.session) return { data: null, error: "Sign in failed." };
  return { data: user, error: null };
}
