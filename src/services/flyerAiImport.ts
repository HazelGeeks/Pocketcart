import type { FlyerRow } from "../state/adminStore";
import { normalizeFlyerAiRows } from "../utils/flyerAiRows";
import { normalizeFlyerUsage, type FlyerAiUsage } from "../utils/flyerUsage";
import { supabase, supabaseAnonKey, supabaseUrl } from "./supabaseClient";

type FlyerAiResponse = {
  rows?: Array<Partial<FlyerRow> & Record<string, unknown>>;
  data?: {
    rows?: Array<Partial<FlyerRow> & Record<string, unknown>>;
    usage?: unknown;
  };
  error?: string;
  message?: string;
  code?: string;
  warning?: string;
  usage?: unknown;
};

type FlyerAiResult = {
  rows: FlyerRow[];
  warning?: string;
  usage?: FlyerAiUsage | null;
};

const FLYER_AI_ENDPOINT = (process.env.EXPO_PUBLIC_FLYER_AI_ENDPOINT ?? "").trim();

export const hasFlyerAiEndpoint = FLYER_AI_ENDPOINT.length > 0;

export async function extractFlyerRowsWithAi(file: File): Promise<FlyerAiResult> {
  if (!hasFlyerAiEndpoint) {
    return { rows: [], usage: null };
  }
  const endpoint = new URL(FLYER_AI_ENDPOINT);
  const project = new URL(supabaseUrl);
  const local = ["localhost", "127.0.0.1"].includes(project.hostname);
  if (
    (!local && project.protocol !== "https:") ||
    endpoint.href !== new URL("/functions/v1/back-office-flyer", project).href
  ) {
    throw new Error("Flyer import requires the configured project’s back-office function.");
  }
  const session = supabase ? (await supabase.auth.getSession()).data.session : null;
  if (!session?.access_token) throw new Error("Please sign in again to import flyers.");
  const formData = new FormData();
  formData.append("file", file, file.name);
  const headers = {
    "x-client-info": "pocketcart-backoffice",
    apikey: supabaseAnonKey,
    Authorization: `Bearer ${session.access_token}`,
  };

  let response: Response;
  try {
    response = await fetch(FLYER_AI_ENDPOINT, {
      method: "POST",
      redirect: "error",
      credentials: "omit",
      headers,
      body: formData,
    });
  } catch {
    throw new Error("Could not reach the flyer import service. Please try again.");
  }

  const payload = (await response.json().catch(() => ({}))) as FlyerAiResponse;

  if (!response.ok) {
    if (response.status === 401) {
      throw new Error(
        "Flyer AI function requires a signed-in Supabase session. Please sign in again.",
      );
    }
    throw Object.assign(new Error(
      payload.error || payload.message || payload.code || `AI flyer import failed with ${response.status}.`,
    ), { status: response.status, usage: normalizeFlyerUsage(payload.usage === undefined ? payload.data?.usage : payload.usage) });
  }

  const rows = payload.rows ?? payload.data?.rows ?? [];
  return {
    rows: normalizeFlyerAiRows(rows),
    warning: payload.warning,
    usage: normalizeFlyerUsage(payload.usage === undefined ? payload.data?.usage : payload.usage),
  };
}
