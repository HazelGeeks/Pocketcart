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
  user.totpFactors = data.user.factors
    ?.filter((factor) => factor.factor_type === "totp" && factor.status === "verified")
    .map((factor, index) => ({
      id: factor.id,
      label: factor.friendly_name || `Authenticator ${index + 1}`,
    }));
  return { data: user, error: null };
}

export async function verifyAdminTotp(params: { factorId: string; code: string }) {
  if (!supabase || !/^\d{6}$/.test(params.code)) throw new Error("Invalid verification code.");
  const { error } = await supabase.auth.mfa.challengeAndVerify(params);
  if (error) throw new Error("Verification failed.");
  const result = await getAdminUser();
  if (!result.data || result.error) throw new Error("Could not verify the account.");
  return result.data;
}
