import AsyncStorage from "@react-native-async-storage/async-storage";
import React from "react";
import {
  EMPTY_PROFILE_PREFERENCES,
  getProfilePreferences,
  saveProfilePreferences,
  type ProfilePreferences,
} from "../services/profilePreferences";
import { normalizeProfilePreferences } from "../utils/profilePreferenceNormalization";

const STORAGE_KEY = "pocketcart.profile-preferences.v1";

function pendingStorageKey(email: string) {
  return `${STORAGE_KEY}.pending.${encodeURIComponent(email.trim().toLowerCase())}`;
}

async function readSaved(key: string) {
  const raw = await AsyncStorage.getItem(key).catch(() => undefined);
  if (raw === undefined) return undefined;
  if (!raw) return null;
  try {
    const stored = JSON.parse(raw);
    const preferences = normalizeProfilePreferences(stored);
    // Never auto-upload a legacy draft or skip without the explicit submission marker.
    if (!preferences.completed) return null;
    return { preferences, pendingSync: stored.pendingSync === true };
  } catch {
    return null;
  }
}

async function cache(key: string, preferences: ProfilePreferences, pendingSync: boolean) {
  return AsyncStorage.setItem(key, JSON.stringify({ ...preferences, pendingSync }))
    .then(() => true, () => false);
}

async function markSynced(key: string, preferences: ProfilePreferences) {
  if (await cache(key, preferences, false)) return;
  // Storage may be full. Evict only the submission the server just accepted.
  const local = await readSaved(key);
  if (local?.pendingSync && JSON.stringify(local.preferences) === JSON.stringify(preferences)) {
    await AsyncStorage.removeItem(key).catch(() => undefined);
  }
}

type SavedState = { key: string; preferences: ProfilePreferences; pendingSync: boolean };
type SaveResult = "synced" | "pending" | "failed";

export default function useProfilePreferences(profileId: string | null, ownerEmail: string | null) {
  const [saved, setSaved] = React.useState<SavedState | null>(null);
  const emailKey = ownerEmail ? pendingStorageKey(ownerEmail) : null;
  const key = profileId ? `${STORAGE_KEY}.user.${profileId}` : emailKey;
  const [attempt, setAttempt] = React.useState(0);

  const submit = React.useCallback(async (next: ProfilePreferences): Promise<SavedState | null> => {
    if (!key || !next.completed) return null;
    const preferences = normalizeProfilePreferences(next);
    const persisted = await cache(key, preferences, true);
    if (!persisted) {
      // A server-only save is unsafe if an older entry could replay over it at startup.
      const local = await readSaved(key);
      if (local === undefined || local?.pendingSync) return null;
    }
    const synced = profileId && await saveProfilePreferences(preferences, profileId)
      .then(({ error }) => !error, () => false);
    if (!synced && !persisted) return null;
    if (synced) await markSynced(key, preferences);
    if (profileId && emailKey) await AsyncStorage.removeItem(emailKey).catch(() => undefined);
    return { key, preferences, pendingSync: !synced };
  }, [emailKey, key, profileId]);

  const owner = React.useRef(key);
  owner.current = key;
  const save = React.useCallback(async (next: ProfilePreferences): Promise<SaveResult> => {
    const result = await submit(next);
    if (!result) return "failed";
    if (result.key === owner.current) setSaved(result);
    return result.pendingSync ? "pending" : "synced";
  }, [submit]);

  // Finish reconciliation before mounting the editor so a late read cannot reset answers.
  // biome-ignore lint/correctness/useExhaustiveDependencies: retry explicitly reloads pending changes
  React.useEffect(() => {
    let active = true;
    setSaved(null);
    if (!key) return;
    const load = async () => {
      const local = await readSaved(key);
      if (!active) return;
      let preferences = local?.preferences ?? EMPTY_PROFILE_PREFERENCES;
      let pendingSync = local?.pendingSync ?? false;
      if (profileId) {
        if (pendingSync) {
          // A newer local submission takes precedence over an older completed server row.
          const synced = await saveProfilePreferences(preferences, profileId)
            .then(({ error }) => !error, () => false);
          if (!active) return;
          if (synced) {
            pendingSync = false;
            await markSynced(key, preferences);
          }
        } else {
          const pending = local === null && emailKey ? await readSaved(emailKey) : null;
          if (!active) return;
          const remote = await getProfilePreferences(profileId).catch(() => null);
          if (!active) return;
          if (remote?.data?.completed) {
            preferences = remote.data;
            // A failed read is not proof that no unsynced edit exists.
            if (local !== undefined) {
              await cache(key, preferences, false);
              if (emailKey) await AsyncStorage.removeItem(emailKey).catch(() => undefined);
            }
          } else if (pending?.pendingSync) {
            // Only migrate an explicitly saved, same-email survey into an empty account.
            const result = remote && !remote.error ? await submit(pending.preferences) : null;
            preferences = pending.preferences;
            pendingSync = result?.pendingSync ?? true;
          }
        }
      }
      if (active) setSaved({ key, preferences, pendingSync });
    };
    void load();
    return () => { active = false; };
  }, [attempt, emailKey, key, profileId, submit]);

  const current = saved?.key === key ? saved : null;
  return {
    loaded: !key || Boolean(current),
    preferences: current?.preferences ?? EMPTY_PROFILE_PREFERENCES,
    pendingSync: current?.pendingSync ?? false,
    retry: () => setAttempt((n) => n + 1),
    save,
  };
}
