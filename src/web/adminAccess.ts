import type { PublicBackend } from "./publishedPosts";

const privateHeaders = {
  "Cache-Control": "private, no-store",
  "X-Content-Type-Options": "nosniff",
  "X-Robots-Tag": "noindex, nofollow",
  "Referrer-Policy": "no-referrer",
};

export function adminDocument(request: Request, html: string, backend: PublicBackend) {
  const policy = [
    "default-src 'none'",
    "script-src 'self'",
    "worker-src 'self'",
    "style-src 'self' 'unsafe-inline'",
    "font-src 'self' data:",
    "img-src 'self' data: blob: https:",
    "manifest-src 'self'",
    "frame-src 'self'",
    "frame-ancestors 'none'",
    "base-uri 'none'",
    "form-action 'none'",
    `connect-src 'self' ${new URL(backend.url).origin} blob: data:`,
  ].join("; ");
  return new Response(request.method === "HEAD" ? null : html, {
    headers: {
      ...privateHeaders,
      // Keep automatic edge analytics out of the isolated admin document.
      "Cache-Control": "private, no-store, no-transform",
      "Content-Type": "text/html; charset=utf-8",
      "Content-Security-Policy": policy,
      "X-Frame-Options": "DENY",
      "Cross-Origin-Opener-Policy": "same-origin",
      "Permissions-Policy": "camera=(), microphone=(), geolocation=(), payment=()",
    },
  });
}

// Keep the optional email list in the Worker. Database policies still enforce
// membership independently on each request, using the caller's own session.
export async function adminAccess(request: Request, backend: PublicBackend, emails: string[]) {
  const reply = (allowed: boolean, status = 200) =>
    new Response(request.method === "HEAD" ? null : JSON.stringify(allowed), {
      status,
      headers: { ...privateHeaders, "Content-Type": "application/json" },
    });
  const authorization = request.headers.get("Authorization");
  if (!authorization || !/^Bearer \S+$/i.test(authorization)) return reply(false, 401);
  const headers = { apikey: backend.key, Authorization: authorization };
  try {
    // Workers supports manual or follow. Reject redirects via the !ok checks
    // below so the caller's token never follows a Location header.
    const options = { headers, redirect: "manual" as const, signal: AbortSignal.timeout(8000) };
    const role = await fetch(new URL("/rest/v1/rpc/is_admin", backend.url), {
      ...options,
      method: "POST",
      headers: { ...headers, "Content-Type": "application/json" },
      body: "{}",
    });
    if (role.status === 401 || role.status === 403) return reply(false, role.status);
    if (!role.ok) return reply(false, 503);
    if ((await role.json()) !== true) return reply(false);
    if (!emails.length) return reply(true);

    const profile = await fetch(new URL("/auth/v1/user", backend.url), options);
    if (!profile.ok) return reply(false, profile.status === 401 ? 401 : 503);
    const user = (await profile.json()) as { email?: string; email_confirmed_at?: string };
    return reply(
      Boolean(
        user.email_confirmed_at && user.email && emails.includes(user.email.trim().toLowerCase()),
      ),
    );
  } catch {
    return reply(false, 503);
  }
}
