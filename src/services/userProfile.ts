import type { User } from "@supabase/supabase-js";
import {
  hasSupabaseEnv,
  supabase,
  supabaseAnonKey,
  supabaseUrl,
} from "./supabaseClient";
import { parseAuthCallbackUrl } from "../utils/authCallback";

// Web email flows return to the web origin even when the shared build environment
// contains the native app's deep link. Native clients retain their app callback.
const authRedirectUrl = typeof window !== "undefined" && typeof document !== "undefined"
  ? `${window.location.origin}/`
  : process.env.EXPO_PUBLIC_AUTH_REDIRECT_URL?.trim() ?? "";

export type UserProfile = {
  id: string;
  email: string;
  full_name: string | null;
  created_at: string;
};

export type ServiceResult<T> = {
  data: T;
  error: string | null;
};

type AuthCallbackResult = {
  handled: boolean;
  profile: UserProfile | null;
  type: string | null;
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

function profileFromUser(user: User): UserProfile {
  return {
    id: user.id,
    email: user.email ?? "",
    full_name: (user.user_metadata?.full_name as string | undefined) ?? null,
    created_at: user.created_at,
  };
}

async function upsertProfileFromUser(user: User): Promise<string | null> {
  if (!supabase) return "Supabase client is not initialized.";

  const payload = {
    id: user.id,
    email: user.email ?? "",
    full_name: (user.user_metadata?.full_name as string | undefined) ?? null,
  };

  const { error } = await supabase
    .from("profiles")
    .upsert(payload, { onConflict: "id" });

  return error ? error.message : null;
}

export async function syncAuthenticatedUserProfile(
  user: User,
): Promise<ServiceResult<UserProfile>> {
  const profile = profileFromUser(user);
  const error = await upsertProfileFromUser(user);
  return { data: profile, error };
}

export async function signUpUser(params: {
  name: string;
  email: string;
  password: string;
}): Promise<ServiceResult<{ awaitingVerification: boolean }>> {
  if (!hasSupabaseEnv || !supabase) {
    return missingEnvResult({ awaitingVerification: false });
  }

  const { name, email, password } = params;

  const { data, error } = await supabase.auth.signUp({
    email,
    password,
    options: {
      ...(authRedirectUrl ? { emailRedirectTo: authRedirectUrl } : {}),
      data: {
        full_name: name,
      },
    },
  });

  if (error) {
    return {
      data: { awaitingVerification: false },
      error: error.message,
    };
  }

  return {
    data: { awaitingVerification: !data.session },
    error: null,
  };
}

export async function signInUser(params: {
  email: string;
  password: string;
}): Promise<ServiceResult<UserProfile | null>> {
  if (!hasSupabaseEnv || !supabase) {
    return missingEnvResult(null);
  }

  const { email, password } = params;
  const { data, error } = await supabase.auth.signInWithPassword({
    email,
    password,
  });

  if (error) {
    return {
      data: null,
      error: error.message,
    };
  }

  if (!data.user) {
    return {
      data: null,
      error: "Unable to read signed-in user.",
    };
  }

  return syncAuthenticatedUserProfile(data.user);
}

export async function resendSignUpVerification(email: string): Promise<ServiceResult<null>> {
  if (!hasSupabaseEnv || !supabase) return missingEnvResult(null);
  const { error } = await supabase.auth.resend({
    type: "signup",
    email: email.trim(),
    options: authRedirectUrl ? { emailRedirectTo: authRedirectUrl } : undefined,
  });
  return { data: null, error: error?.message ?? null };
}

export async function requestPasswordReset(email: string): Promise<ServiceResult<null>> {
  if (!hasSupabaseEnv || !supabase) return missingEnvResult(null);

  const { error } = await supabase.auth.resetPasswordForEmail(email.trim(), {
    ...(authRedirectUrl ? { redirectTo: authRedirectUrl } : {}),
  });
  return { data: null, error: error?.message ?? null };
}

export async function updatePassword(password: string): Promise<ServiceResult<null>> {
  if (!hasSupabaseEnv || !supabase) return missingEnvResult(null);
  const { error } = await supabase.auth.updateUser({ password });
  return { data: null, error: error?.message ?? null };
}

export async function updateUserProfile(params: {
  name: string;
  email: string;
}): Promise<ServiceResult<{ profile: UserProfile | null; emailChangeRequested: boolean }>> {
  if (!hasSupabaseEnv || !supabase) {
    return missingEnvResult({ profile: null, emailChangeRequested: false });
  }

  const { data: current, error: currentError } = await supabase.auth.getUser();
  if (currentError || !current.user) {
    return {
      data: { profile: null, emailChangeRequested: false },
      error: currentError?.message ?? "Please sign in first.",
    };
  }

  const nextEmail = params.email.trim();
  const emailChangeRequested = nextEmail.toLowerCase() !== (current.user.email ?? "").toLowerCase();
  const { data, error } = await supabase.auth.updateUser(
    {
      ...(emailChangeRequested ? { email: nextEmail } : {}),
      data: { full_name: params.name.trim() },
    },
    authRedirectUrl ? { emailRedirectTo: authRedirectUrl } : undefined,
  );

  if (error || !data.user) {
    return {
      data: { profile: profileFromUser(current.user), emailChangeRequested: false },
      error: error?.message ?? "Unable to update profile.",
    };
  }

  const profileError = await upsertProfileFromUser(data.user);
  return {
    data: { profile: profileFromUser(data.user), emailChangeRequested },
    error: profileError,
  };
}

export async function getCurrentUserProfile(): Promise<
  ServiceResult<UserProfile | null>
> {
  if (!hasSupabaseEnv || !supabase) {
    return missingEnvResult(null);
  }

  const {
    data: { user },
    error: userError,
  } = await supabase.auth.getUser();

  if (userError) {
    if (isAuthSessionMissing(userError.message)) {
      return {
        data: null,
        error: null,
      };
    }
    return {
      data: null,
      error: userError.message,
    };
  }

  if (!user) {
    return {
      data: null,
      error: null,
    };
  }

  const { data, error } = await supabase
    .from("profiles")
    .select("id, email, full_name, created_at")
    .eq("id", user.id)
    .maybeSingle();

  if (error) {
    return {
      data: profileFromUser(user),
      error: error.message,
    };
  }

  if (!data) {
    const upsertError = await upsertProfileFromUser(user);
    if (upsertError) {
      return {
        data: profileFromUser(user),
        error: upsertError,
      };
    }
    return {
      data: profileFromUser(user),
      error: null,
    };
  }

  return {
    data,
    error: null,
  };
}

export async function completeAuthSessionFromUrl(
  url: string,
): Promise<ServiceResult<AuthCallbackResult>> {
  const params = parseAuthCallbackUrl(url);
  if (!params.hasAuthParams) {
    return {
      data: { handled: false, profile: null, type: null },
      error: null,
    };
  }

  if (!hasSupabaseEnv || !supabase) {
    return missingEnvResult({ handled: true, profile: null, type: params.type });
  }

  if (params.error) {
    return {
      data: { handled: true, profile: null, type: params.type },
      error: params.errorDescription ?? params.error,
    };
  }

  if (params.accessToken && params.refreshToken) {
    const { error } = await supabase.auth.setSession({
      access_token: params.accessToken,
      refresh_token: params.refreshToken,
    });

    if (error) {
      return {
        data: { handled: true, profile: null, type: params.type },
        error: error.message,
      };
    }
  } else if (params.code) {
    const { error } = await supabase.auth.exchangeCodeForSession(params.code);

    if (error) {
      return {
        data: { handled: true, profile: null, type: params.type },
        error: error.message,
      };
    }
  } else {
    return {
      data: { handled: true, profile: null, type: params.type },
      error: "Email verification link did not include a usable auth session.",
    };
  }

  const profileResult = await getCurrentUserProfile();
  return {
    data: {
      handled: true,
      profile: profileResult.data,
      type: params.type,
    },
    error: profileResult.error,
  };
}

export async function signOutUser(): Promise<ServiceResult<null>> {
  if (!hasSupabaseEnv || !supabase) {
    return missingEnvResult(null);
  }

  const { error } = await supabase.auth.signOut();

  return {
    data: null,
    error: error ? error.message : null,
  };
}

export type AccountDeletionResult = ServiceResult<null> & { notice?: string };

export async function deleteCurrentUserAccount(
  appleAuthorizationCode?: string,
): Promise<AccountDeletionResult> {
  if (!hasSupabaseEnv || !supabase) {
    return missingEnvResult(null);
  }

  const {
    data: { session },
    error: sessionError,
  } = await supabase.auth.getSession();

  if (sessionError) {
    return { data: null, error: sessionError.message };
  }

  if (!session?.access_token) {
    return { data: null, error: "Please sign in first." };
  }

  const response = await fetch(`${supabaseUrl}/functions/v1/delete-account`, {
    method: "POST",
    headers: {
      Authorization: `Bearer ${session.access_token}`,
      apikey: supabaseAnonKey,
      "Content-Type": "application/json",
    },
    body: JSON.stringify({ appleAuthorizationCode }),
  });

  if (!response.ok) {
    const payload = await response.json().catch(() => null) as {
      error?: string;
    } | null;
    return {
      data: null,
      error: payload?.error ?? "Unable to delete account.",
    };
  }

  const result = await response.json().catch(() => null) as {
    appleAuthorizationRevoked?: boolean | null;
  } | null;
  await supabase.auth.signOut().catch(() => undefined);
  return {
    data: null,
    error: null,
    ...(result?.appleAuthorizationRevoked === false ? {
      notice: "Your PocketCart account was deleted. To also remove its Apple connection, open iPhone Settings > your name > Sign in with Apple > PocketCart, then stop using Sign in with Apple.",
    } : {}),
  };
}

export async function submitAccountDeletionRequest(params: {
  email: string;
  platform: string;
  details?: string;
}): Promise<ServiceResult<{ id: string | null }>> {
  if (!hasSupabaseEnv) {
    return missingEnvResult({ id: null });
  }

  const response = await fetch(`${supabaseUrl}/functions/v1/delete-account-request`, {
    method: "POST",
    signal: typeof AbortSignal !== "undefined" && typeof AbortSignal.timeout === "function"
      ? AbortSignal.timeout(20_000) : undefined,
    headers: {
      apikey: supabaseAnonKey,
      "Content-Type": "application/json",
    },
    body: JSON.stringify({
      email: params.email.trim(),
      platform: params.platform,
      details: params.details?.trim() || null,
    }),
  });

  const payload = await response.json().catch(() => null) as {
    id?: string;
    error?: string;
  } | null;

  if (!response.ok) {
    return {
      data: { id: null },
      error: payload?.error ?? "Unable to submit deletion request.",
    };
  }

  return {
    data: { id: payload?.id ?? null },
    error: null,
  };
}
