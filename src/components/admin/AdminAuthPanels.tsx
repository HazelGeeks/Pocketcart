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
  const { signIn, totp } = backend.mutations;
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
  const factors = backend.authUser.totpFactors;
  if (factors?.length) {
    return (
      <>
        <h1>Verify your sign in</h1>
        <p>Enter the six-digit code from your authenticator app.</p>
        <form
          method="post"
          onSubmit={(event) => {
            event.preventDefault();
            if (totp.isPending) return;
            const fields = new FormData(event.currentTarget);
            const factorId = String(fields.get("factor") ?? factors[0].id);
            const code = String(fields.get("code"));
            const codeInput = event.currentTarget.elements.namedItem("code");
            if (codeInput instanceof HTMLInputElement) codeInput.value = "";
            totp.mutate({ factorId, code }, { onSuccess: () => totp.reset() });
          }}
        >
          {factors.length > 1 && (
            <label>
              Authenticator
              <select name="factor" disabled={totp.isPending}>
                {factors.map((factor) => (
                  <option key={factor.id} value={factor.id}>
                    {factor.label}
                  </option>
                ))}
              </select>
            </label>
          )}
          <div>
            <label htmlFor="admin-code">Verification code</label>
            <div className="pc-auth-field">
              <LockKeyhole size={18} aria-hidden />
              <input
                id="admin-code"
                name="code"
                autoComplete="one-time-code"
                inputMode="numeric"
                pattern="[0-9]{6}"
                maxLength={6}
                required
                readOnly={totp.isPending}
              />
            </div>
          </div>
          {totp.isError && <p role="alert">Couldn’t verify the code. Please try again.</p>}
          <button className="pc-auth-submit" type="submit" disabled={totp.isPending}>
            {totp.isPending ? "Verifying…" : "Verify"}
          </button>
          <button className="pc-auth-cancel" type="button" onClick={actions.handleSignOut}>
            Sign out
          </button>
        </form>
      </>
    );
  }
  return (
    <>
      <h1>{backend.errors.access ? "Couldn’t verify access" : "Admin access required"}</h1>
      <p>
        {backend.errors.access
          ? "Reload the page to try again, or sign out."
          : "This account doesn’t have admin access. Sign out to use a different account."}
      </p>
      <button type="button" className="pc-auth-submit" onClick={actions.handleSignOut}>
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
