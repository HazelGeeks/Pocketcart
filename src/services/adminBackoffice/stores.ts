import { hasSupabaseEnv, supabase } from "../supabaseClient";
import {
  coordinateError,
  isMissingStoreDetailsColumn,
  missingEnvResult,
  normalizeStoreRow,
  parseNumber,
} from "./shared";
import type { AdminStore, ServiceResult, StoreRow } from "./types";

const STORE_BASE_FIELDS = "id, name, area, latitude, longitude, price_note, created_at";
const STORE_LOCATION_FIELDS = `${STORE_BASE_FIELDS}, address, place_id`;
const STORE_EXTENDED_FIELDS = `${STORE_LOCATION_FIELDS}, brand, phone, website, hours, store_type, is_active`;

type StorePayloadParams = {
  brand?: string;
  name: string;
  area?: string;
  latitude: string;
  longitude: string;
  priceNote?: string;
  address?: string;
  placeId?: string;
  phone?: string;
  website?: string;
  hours?: string;
  storeType?: string;
  isActive?: boolean;
};

function buildStorePayload(params: StorePayloadParams) {
  const lat = parseNumber(params.latitude);
  const lng = parseNumber(params.longitude);
  if (lat === null || lng === null) {
    return { error: "Latitude and longitude must be valid numbers." as const };
  }
  const coordError = coordinateError(lat, lng);
  if (coordError) return { error: coordError };

  const basePayload = {
    name: params.name.trim(),
    area: params.area?.trim() || params.address?.trim() || params.name.trim(),
    latitude: lat,
    longitude: lng,
    price_note: params.priceNote?.trim() ? params.priceNote.trim() : null,
  };
  const locationPayload = {
    ...basePayload,
    ...(params.address !== undefined && { address: params.address.trim() || null }),
    ...(params.placeId !== undefined && { place_id: params.placeId.trim() || null }),
  };
  const extendedPayload = {
    ...locationPayload,
    brand: params.brand?.trim() ? params.brand.trim() : null,
    phone: params.phone?.trim() ? params.phone.trim() : null,
    website: params.website?.trim() ? params.website.trim() : null,
    hours: params.hours?.trim() ? params.hours.trim() : null,
    store_type: params.storeType?.trim() ? params.storeType.trim() : "grocery",
    is_active: params.isActive ?? true,
  };

  return { basePayload, locationPayload, extendedPayload };
}

export async function listAdminStores(): Promise<ServiceResult<AdminStore[]>> {
  if (!hasSupabaseEnv || !supabase) return missingEnvResult([]);

  const db = supabase;
  const read = (fields: string) =>
    db.from("stores")
      .select(fields)
      .order("created_at", { ascending: false })
      .overrideTypes<StoreRow[], { merge: false }>();

  let result = await read(STORE_EXTENDED_FIELDS);
  if (isMissingStoreDetailsColumn(result.error)) result = await read(STORE_LOCATION_FIELDS);
  if (isMissingStoreDetailsColumn(result.error)) result = await read(STORE_BASE_FIELDS);
  if (result.error) return { data: [], error: result.error.message };

  const stores = (result.data ?? [])
    .map((row) => normalizeStoreRow(row))
    .filter((row): row is AdminStore => row !== null);
  return { data: stores, error: null };
}

async function saveAdminStore(
  params: StorePayloadParams,
  id?: string,
): Promise<ServiceResult<AdminStore | null>> {
  if (!hasSupabaseEnv || !supabase) return missingEnvResult(null);
  if (id === "") return { data: null, error: "Store ID is required." };

  const payload = buildStorePayload(params);
  if ("error" in payload) return { data: null, error: payload.error ?? "Invalid store payload." };

  const db = supabase;
  const write = (values: typeof payload.basePayload, fields: string) => {
    const stores = db.from("stores");
    const query = id === undefined ? stores.insert(values) : stores.update(values).eq("id", id);
    return query.select(fields).single<StoreRow>();
  };

  // Some stores tables have address and place_id but predate the other details.
  let result = await write(payload.extendedPayload, STORE_EXTENDED_FIELDS);
  if (isMissingStoreDetailsColumn(result.error)) {
    result = await write(payload.locationPayload, STORE_LOCATION_FIELDS);
  }
  if (isMissingStoreDetailsColumn(result.error)) {
    if (payload.locationPayload.address || payload.locationPayload.place_id) {
      return {
        data: null,
        error: "This database cannot save the store address or Place ID. Update the stores schema first.",
      };
    }
    result = await write(payload.basePayload, STORE_BASE_FIELDS);
  }

  if (result.error) return { data: null, error: result.error.message };
  if (!result.data) return { data: null, error: "Store save returned no data." };
  return { data: normalizeStoreRow(result.data, payload.basePayload), error: null };
}

export function createAdminStore(params: StorePayloadParams) {
  return saveAdminStore(params);
}

export function updateAdminStore(params: StorePayloadParams & { id: string }) {
  return saveAdminStore(params, params.id.trim());
}

export async function deleteAdminStore(storeId: string): Promise<ServiceResult<null>> {
  if (!hasSupabaseEnv || !supabase) return missingEnvResult(null);

  const { error } = await supabase.from("stores").delete().eq("id", storeId);
  return { data: null, error: error ? error.message : null };
}
