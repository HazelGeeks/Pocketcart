import React from "react";
import AsyncStorage from "@react-native-async-storage/async-storage";
import { AppState, Linking } from "react-native";
import { supabase } from "../services/supabaseClient";
import type { User } from "@supabase/supabase-js";
import type { UserProfile } from "../services/userProfile";
import { loadFamily, type Family } from "../services/family";
import { parseFamilyInvite } from "../utils/familyInvite";
const KEY = "pc-pending-family-invite-v1";
function localProfile(user?: User): UserProfile | null {
  if (!user) return null;
  return { id: user.id, email: user.email ?? "", created_at: user.created_at,
    full_name: typeof user.user_metadata?.full_name === "string" ? user.user_metadata.full_name : null };
}

type State = { sessionReady: boolean; sessionProfile: UserProfile | null; lastConfirmed: boolean; userId: string | null; family: Family | null; ready: boolean; error: string | null; pendingInvite: string | null;
  refresh: () => Promise<void>; setInvite: (token: string | null) => Promise<void> };
const Context = React.createContext<State | null>(null);
export function FamilyProvider({ children }: { children: React.ReactNode }) {
  const [sessionProfile, setSessionProfile] = React.useState<UserProfile | null>(null);
  const userId = sessionProfile?.id ?? null;
  const [sessionReady, setSessionReady] = React.useState(false);
  const [sessionError, setSessionError] = React.useState<string | null>(null);
  const restoreSession = React.useRef<() => Promise<void>>(async () => {});
  const [state, setState] = React.useState<{ userId: string | null; family: Family | null; ready: boolean; lastConfirmed: boolean; error: string | null }>({ userId: null, family: null, ready: false, lastConfirmed: false, error: null });
  const [pendingInvite, setPendingInvite] = React.useState<string | null>(null);
  const generation = React.useRef(0);
  const inviteVersion = React.useRef(0);
  const inviteWrites = React.useRef(Promise.resolve());
  const setInvite = React.useCallback(async (token: string | null) => {
    inviteVersion.current++;
    setPendingInvite(token);
    inviteWrites.current = inviteWrites.current.catch(() => {}).then(() => token ? AsyncStorage.setItem(KEY, token) : AsyncStorage.removeItem(KEY));
    await inviteWrites.current;
  }, []);
  React.useEffect(() => {
    let live = true;
    const version = inviteVersion.current;
    void AsyncStorage.getItem(KEY).then(value => { if (live && inviteVersion.current === version && value) setPendingInvite(parseFamilyInvite(value)); }).catch(() => {});
    const handle = (url: string | null) => { const token = url && parseFamilyInvite(url); if (live && token) void setInvite(token).catch(() => {}); };
    void Linking.getInitialURL().then(url => { if (inviteVersion.current === version) handle(url); }).catch(() => {});
    const links = Linking.addEventListener("url", ({ url }) => handle(url));
    return () => { live = false; links.remove(); };
  }, [setInvite]);
  React.useEffect(() => {
    if (!supabase) { setSessionReady(true); return; }
    const auth = supabase.auth;
    let live = true;
    let resolved = false;
    let pending: Promise<void> | null = null;
    const confirm = (user?: User) => {
      if (!live) return;
      resolved = true;
      setSessionProfile(localProfile(user));
      setSessionError(null);
      setSessionReady(true);
    };
    const { data: { subscription } } = auth.onAuthStateChange((event, session) => {
      // Supabase also emits INITIAL_SESSION(null) after a failed token refresh.
      // Only an error-free session lookup or a real logout confirms guest mode.
      if (event === "INITIAL_SESSION" && (resolved || !session?.user)) return;
      if (event === "SIGNED_OUT") confirm();
      else if (session?.user) confirm(session.user);
    });
    restoreSession.current = async () => {
      if (!live || resolved) return;
      if (!pending) {
        pending = auth.getSession().then(({ data, error }) => {
          if (error) throw error;
          if (!resolved) confirm(data.session?.user);
        }).catch(() => {
          if (live && !resolved) setSessionError("Couldn’t restore your session. Check your connection and retry.");
        }).finally(() => { pending = null; });
      }
      await pending;
    };
    return () => { live = false; subscription.unsubscribe(); };
  }, []);
  const refresh = React.useCallback(async () => {
    if (!sessionReady) return restoreSession.current();
    const request = ++generation.current;
    if (!userId) { setState({ userId, family: null, ready: true, lastConfirmed: true, error: null }); return; }
    try {
      const family = await loadFamily();
      if (request === generation.current) setState({ userId, family, ready: true, lastConfirmed: true, error: null });
    } catch (error) {
      if (request === generation.current) setState(current => ({ userId, family: current.userId === userId ? current.family : null, lastConfirmed: current.userId === userId && current.lastConfirmed, ready: false, error: error instanceof Error ? error.message : "Could not load your family." }));
    }
  }, [userId, sessionReady]);
  React.useEffect(() => {
    void refresh();
    const resume = AppState.addEventListener("change", next => { if (next === "active") void refresh(); });
    const timer = setInterval(() => { if (AppState.currentState === "active") void refresh(); }, 15000);
    return () => { generation.current++; resume.remove(); clearInterval(timer); };
  }, [refresh]);
  const current = state.userId === userId;
  return <Context.Provider value={{ sessionReady, sessionProfile, lastConfirmed: sessionReady && current && state.lastConfirmed, userId, family: current ? state.family : null, ready: sessionReady && current && state.ready, error: !sessionReady ? sessionError : current ? state.error : null, pendingInvite, refresh, setInvite }}>{children}</Context.Provider>;
}
export function useFamily() {
  const value = React.useContext(Context);
  if (!value) throw new Error("FamilyProvider is missing");
  return value;
}
