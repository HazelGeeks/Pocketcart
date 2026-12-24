import { useEffect, useState } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { supabase } from "../services/supabaseClient";
import { useAdminStore } from "../state/adminStore";

const IDLE_LIMIT = 30 * 60_000;
const WARNING = 2 * 60_000;

// Only the current document owns this session. Discard the entire workspace
// (including in-flight imports and edit forms) before accepting another login.
export default function useAdminSession() {
  const client = useQueryClient();
  const [signedIn, setSignedIn] = useState(false);
  const [expiring, setExpiring] = useState(false);
  const [locked, setLocked] = useState(false);

  useEffect(() => {
    if (!supabase) return;
    const auth = supabase.auth;
    const { data } = auth.onAuthStateChange((event, session) => {
      if (event === "SIGNED_OUT") setLocked(true);
      else setSignedIn(Boolean(session));
    });
    const hide = () => {
      document.documentElement.style.visibility = "hidden";
    };
    const restore = (event: PageTransitionEvent) => {
      if (event.persisted) window.location.reload();
    };
    window.addEventListener("pagehide", hide);
    window.addEventListener("pageshow", restore);
    return () => {
      data.subscription.unsubscribe();
      window.removeEventListener("pagehide", hide);
      window.removeEventListener("pageshow", restore);
    };
  }, []);

  useEffect(() => {
    if (!signedIn || locked) return;
    let deadline = Date.now() + IDLE_LIMIT;
    let timer: number;
    const check = (event?: Event) => {
      const now = Date.now();
      window.clearTimeout(timer);
      // Check the wall clock before renewing, including after device sleep.
      if (now >= deadline) {
        setLocked(true);
        return;
      }
      if (event && event.type !== "visibilitychange" && event.isTrusted) {
        deadline = now + IDLE_LIMIT;
      }
      const remaining = deadline - now;
      const warn = remaining <= WARNING;
      setExpiring(warn);
      timer = window.setTimeout(check, warn ? remaining : remaining - WARNING);
    };
    const events = ["keydown", "pointerdown", "wheel", "input", "visibilitychange"];
    for (const type of events) document.addEventListener(type, check, true);
    check();
    return () => {
      window.clearTimeout(timer);
      for (const type of events) document.removeEventListener(type, check, true);
    };
  }, [signedIn, locked]);

  useEffect(() => {
    if (!locked) return;
    client.clear();
    useAdminStore.getState().resetAdminUi();
    let restarting = false;
    const restart = () => {
      if (restarting) return;
      restarting = true;
      window.location.replace("/admin");
    };
    // A network outage must not leave an unlocked page on a shared device.
    const timer = window.setTimeout(restart, 3000);
    if (supabase) {
      void supabase.auth.signOut({ scope: "local" }).then(restart, restart);
    } else {
      restart();
    }
    return () => window.clearTimeout(timer);
  }, [locked, client]);

  return { expiring, locked, lock: () => setLocked(true) };
}
