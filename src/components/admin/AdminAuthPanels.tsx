import ArrowLeft from "lucide-react-native/icons/arrow-left";
import ArrowRight from "lucide-react-native/icons/arrow-right";
import Eye from "lucide-react-native/icons/eye";
import EyeOff from "lucide-react-native/icons/eye-off";
import LockKeyhole from "lucide-react-native/icons/lock-keyhole";
import Mail from "lucide-react-native/icons/mail";
import { useState } from "react";
import type { AdminWorkspaceActions } from "../../hooks/useAdminWorkspaceActions";
import type { AdminWorkspaceData } from "../../hooks/useAdminWorkspaceData";
import { hasSupabaseEnv } from "../../services/supabaseClient";
import WebLink from "../WebLink";
import "./adminAuth.css";

const logo = require("../../../assets/web-logo.png");

type Props = {
  backend: AdminWorkspaceData["backend"];
  actions: Pick<AdminWorkspaceActions, "handleSignIn"> & { handleSignOut: () => void };
  onBack: () => void;
};

function SignInForm({ backend, actions }: Pick<Props, "backend" | "actions">) {
  const [visible, setVisible] = useState(false);
  const { signIn } = backend.mutations;
  const EyeIcon = visible ? EyeOff : Eye;
  return (
    <>
      <h1>Admin sign in</h1>
      <p>Use your PocketCart administrator account.</p>
      <form
        method="post"
        aria-busy={signIn.isPending}
        onChange={() => {
          if (signIn.isError) signIn.reset();
        }}
        onSubmit={(event) => {
          event.preventDefault();
          if (signIn.isPending) return;
          const fields = new FormData(event.currentTarget);
          setVisible(false);
          actions.handleSignIn(String(fields.get("email")).trim(), String(fields.get("password")));
        }}
      >
        <div>
          <label htmlFor="admin-email">Email address</label>
          <div className="pc-auth-field">
            <Mail size={18} aria-hidden />
            <input
              id="admin-email"
              name="email"
              type="email"
              placeholder="name@example.com"
              autoComplete="username"
              autoCapitalize="none"
              spellCheck={false}
              readOnly={signIn.isPending}
              required
            />
          </div>
        </div>
        <div>
          <label htmlFor="admin-password">Password</label>
          <div className="pc-auth-field">
            <LockKeyhole size={18} aria-hidden />
            <input
              id="admin-password"
              name="password"
              type={visible ? "text" : "password"}
              placeholder="Enter your password"
              autoComplete="current-password"
              autoCapitalize="none"
              spellCheck={false}
              readOnly={signIn.isPending}
              required
            />
            <button
              type="button"
              className="pc-auth-reveal"
              aria-label={visible ? "Hide password" : "Show password"}
              onClick={() => setVisible(!visible)}
              disabled={signIn.isPending}
            >
              <EyeIcon size={19} aria-hidden />
            </button>
          </div>
        </div>
        {signIn.isError && (
          <p role="alert">Couldn’t sign in. Check your email and password and try again.</p>
        )}
        <button type="submit" className="pc-auth-submit" disabled={signIn.isPending}>
          {signIn.isPending ? "Signing in…" : "Sign in"}
          <ArrowRight size={18} aria-hidden />
        </button>
      </form>
    </>
  );
}

function AccessPanel({ backend, actions }: Pick<Props, "backend" | "actions">) {
  const { signIn } = backend.mutations;
  if (!hasSupabaseEnv) {
    return (
      <>
        <h1>Sign in unavailable</h1>
        <p role="alert">Please try again later or contact your administrator.</p>
      </>
    );
  }
  if (backend.loading.auth && !signIn.isPending) {
    return <h1 role="status">Checking access…</h1>;
  }
  if (!backend.authUser) return <SignInForm backend={backend} actions={actions} />;
  return (
    <>
      <h1>{backend.errors.access ? "Couldn’t verify access" : "Admin access required"}</h1>
      <p>
        {backend.errors.access
          ? "We couldn’t check your admin permissions. Try again in a moment."
          : "This account doesn’t have admin access. Sign out to use a different account."}
      </p>
      {backend.errors.access && (
        <button type="button" className="pc-auth-submit" onClick={() => void backend.retryAccess()}>
          Try again
        </button>
      )}
      <button
        type="button"
        className={backend.errors.access ? "pc-auth-cancel" : "pc-auth-submit"}
        onClick={actions.handleSignOut}
      >
        Sign out
      </button>
    </>
  );
}

export default function AdminAuthPanels({ backend, actions, onBack }: Props) {
  return (
    <main className="pc-admin-auth">
      <div className="pc-auth-card">
        <div className="pc-auth-brand">
          <img
            src={typeof logo === "string" ? logo : (logo.uri ?? logo.default)}
            alt=""
            width="40"
            height="40"
          />
          PocketCart
        </div>
        <AccessPanel backend={backend} actions={actions} />
        <WebLink href="/" onPress={onBack}>
          <ArrowLeft size={16} aria-hidden />
          <span>Back to home</span>
        </WebLink>
      </div>
    </main>
  );
}
