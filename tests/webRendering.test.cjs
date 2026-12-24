const test = require("node:test");
const assert = require("node:assert/strict");
const { readFileSync } = require("node:fs");
const React = require("react");
const { renderToReadableStream, renderToStaticMarkup } = require("react-dom/server");
const { sourceModule } = require("./helpers/sourceModule.cjs");
const content = sourceModule("src/utils/blogContent.ts", {}, { URL });
const editor = sourceModule("src/utils/blogEditor.ts", {
  "./blogContent": content,
  "./businessDateTime": sourceModule("src/utils/businessDateTime.ts", {}),
});
const rows = sourceModule("src/utils/blogRows.ts", {});
const copy = {
  SITE_COPY: {
    en: sourceModule("src/i18n/siteCopy.en.ts", {}).enSiteCopy,
    fr: sourceModule("src/i18n/siteCopy.fr.ts", {}).frSiteCopy,
  },
};
const seo = sourceModule("src/web/seo.ts", {}, { URL });
const Body = sourceModule("src/components/blog/BlogArticleBody.tsx", {
  react: React,
  "../../utils/blogContent": content,
});
const BlogContent = sourceModule("src/components/blog/BlogContent.tsx", {
  react: React,
  "../../i18n/siteCopy": copy,
  "../../utils/blogContent": content,
  "./BlogArticleBody": Body,
});
const document = sourceModule(
  "src/web/BlogDocument.tsx",
  {
    react: React,
    "../components/blog/BlogContent": BlogContent,
    "../i18n/siteCopy": copy,
    "./seo": seo,
  },
  { URL, __PUBLIC_ANALYTICS_ID__: "" },
);
const sitemap = sourceModule("src/web/sitemap.ts", { "./seo": seo });

test("home screen icons launch the localized public homepage in a standalone window", () => {
  function checkIcon(src, size) {
    const png = readFileSync(`public${src}`);
    assert.equal(png.toString("hex", 0, 8), "89504e470d0a1a0a");
    assert.deepEqual([png.readUInt32BE(16), png.readUInt32BE(20)], [size, size]);
  }
  for (const locale of ["en", "fr"]) {
    const head = renderToStaticMarkup(
      React.createElement(document.DocumentHead, {
        seo: seo.getSEOConfig("home", locale),
        locale,
        cssPath: "/test.css",
      }),
    );
    assert.match(head, /name="apple-mobile-web-app-title" content="PocketCart"/);
    assert.match(head, /name="apple-mobile-web-app-capable" content="yes"/);
    checkIcon(head.match(/rel="apple-touch-icon"[^>]*href="([^"]+)"/)[1], 180);
    const href = head.match(/rel="manifest" href="([^"]+)"/)[1];
    const manifest = JSON.parse(readFileSync(`public${href}`, "utf8"));
    assert.equal(manifest.lang, locale);
    assert.equal(manifest.name, "PocketCart");
    assert.equal(manifest.id, "/");
    assert.equal(manifest.start_url, seo.localizedPath("/", locale));
    assert.equal(manifest.display, "standalone");
    for (const size of [192, 512]) {
      const icon = manifest.icons.find((item) => item.sizes === `${size}x${size}`);
      assert.equal(icon.type, "image/png");
      checkIcon(icon.src, size);
    }
  }
});

const row = (locale = "en", overrides = {}) => ({
  id: locale,
  slug: "shopping-plan",
  locale,
  status: "published",
  title: locale === "fr" ? "Plan de courses" : "Shopping plan",
  description: "Description </script><script>unsafe()</script>",
  excerpt: "Excerpt",
  published_on: "2026-10-07",
  read_minutes: 3,
  updated_at: "2026-10-07T12:00:00Z",
  author_name: "Pocketcart",
  sections: [],
  content: {
    type: "doc",
    content: [
      { type: "heading", attrs: { level: 2 }, content: [{ type: "text", text: "A real heading" }] },
      { type: "paragraph", content: [{ type: "text", text: "Body available without JavaScript" }] },
    ],
  },
  ...overrides,
});

function setup(data, failure = false) {
  const calls = [];
  const backend = sourceModule(
    "src/web/publishedPosts.ts",
    {
      "../utils/blogRows": rows,
      "../utils/blogEditor": editor,
      "../utils/blogContent": content,
      "../utils/requestCache": sourceModule("src/utils/requestCache.ts", {}, { Date, Map }),
    },
    {
      URL,
      Response,
      AbortSignal,
      TextDecoder,
      fetch: async (url, options) => {
        calls.push({ url: String(url), options });
        if (failure) return new Response("unavailable", { status: 503 });
        let result = data;
        const parsed = new URL(url);
        if (parsed.pathname.includes('/storage/')) return Response.json(JSON.parse(options.body).paths.map(path => ({path,signedURL:`/object/sign/blog-images/${path}?token=public-test`} )));
        if (parsed.searchParams.has("slug"))
          result = result.filter((r) => `eq.${r.slug}` === parsed.searchParams.get("slug"));
        if (parsed.searchParams.get("locale") === "eq.en")
          result = result.filter((r) => r.locale === "en");
        return Response.json(result);
      },
    },
  );
  const worker = sourceModule(
    "src/web/worker.tsx",
    {
      react: React,
      "react-dom/server.browser": { renderToReadableStream },
      "./BlogDocument": document,
      "./adminAccess": sourceModule("src/web/adminAccess.ts", {}, { URL, Response, AbortSignal }),
      "./publishedPosts": backend,
      "./sharedFeedPost": sourceModule("src/web/sharedFeedPost.tsx", { react: React, "./seo": seo }, {
        URL, AbortSignal,
        fetch: async (url) => {
          if (failure) return new Response("unavailable", { status: 503 });
          const id = new URL(url).searchParams.get("id");
          return Response.json(data.filter(post => "eq." + post.id === id));
        },
      }),
      "./sitemap": sitemap,
    },
    {
      Request,
      Response,
      Headers,
      URL,
      __PUBLIC_BACKEND__: { url: "https://backend.example.invalid", key: "anonymous-only" },
      __PUBLIC_CSS_PATH__: "/public-blog-test.css",
      __ADMIN_SHELL__: "<div id='root'></div>",
      __ADMIN_EMAILS__: [],
      console: { error() {} },
    },
  ).default;
  const assets = [];
  const env = {
    ASSETS: {
      fetch: async (request) => {
        assets.push(new URL(request.url).pathname);
        return new URL(request.url).pathname.startsWith("/rendered/") ||
          request.url.endsWith("/index.html")
          ? new Response("Static page", { headers: { "Content-Type": "text/html" } })
          : new Response("Not found", { status: 404 });
      },
    },
  };
  const fetchPage = (url, options) =>
    worker.fetch(new Request(`https://pocketcart.app${url}`, options), env);
  return { calls, assets, fetchPage, backend, setData: (next) => { data = next; }, setFailure: (next) => { failure = next; } };
}

test('repeated article and sitemap reads reuse payloads but always check current publication state', async () => {
  const fixture = setup([row()]);
  await (await fixture.fetchPage('/blog/shopping-plan')).text();
  const fullReads = () => fixture.calls.filter(c => new URL(c.url).searchParams.get('select') !== 'id,updated_at').length;
  const before = fullReads();
  await (await fixture.fetchPage('/blog/shopping-plan')).text();
  assert.equal(fullReads(),before);
  fixture.setData([row('en',{updated_at:'2026-10-07T12:01:00Z',title:'Changed immediately'})]);
  assert.match(await (await fixture.fetchPage('/blog/shopping-plan')).text(),/Changed immediately/);
  fixture.setData([]);
  assert.equal((await fixture.fetchPage('/blog/shopping-plan')).status,404);
  assert.doesNotMatch(await (await fixture.fetchPage('/sitemap.xml')).text(),/shopping-plan/);
  fixture.setData([row()]);
  assert.equal((await fixture.fetchPage('/blog/shopping-plan')).status,200);
  fixture.setFailure(true);
  assert.equal((await fixture.fetchPage('/blog/shopping-plan')).status,503);
});

test('signed image URLs are reused only while their article revision remains public', async () => {
  const image = '00000000-0000-0000-0000-000000000001/00000000-0000-0000-0000-000000000002.webp';
  const fixture = setup([row('en',{cover_image_path:image})]);
  await (await fixture.fetchPage('/blog/shopping-plan')).text();
  await (await fixture.fetchPage('/blog/shopping-plan')).text();
  assert.equal(fixture.calls.filter(c => c.url.includes('/storage/')).length,1);
  fixture.setData([]);
  const hidden = await fixture.fetchPage('/blog/shopping-plan');
  assert.equal(hidden.status,404);
  assert.doesNotMatch(await hidden.text(),/token=public-test/);
});

test("server-rendered article contains body, localized SEO and escaped valid JSON-LD on the initial response", async () => {
  const { calls, fetchPage } = setup([row(), row("fr")]);
  const response = await fetchPage("/blog/shopping-plan?lang=fr", {
    headers: { Authorization: "Bearer administrator-token", Cookie: "private-session" },
  });
  assert.equal(response.status, 200);
  const html = await response.text();
  assert.match(html, /<html lang="fr"/);
  assert.match(html, /<h1>Plan de courses<\/h1>/);
  assert.match(html, /Body available without JavaScript/);
  assert.match(html, /href="https:\/\/pocketcart.app\/blog\/shopping-plan\?lang=fr"/);
  assert.match(html, /hrefLang="en"|hrefLang="en"|hreflang="en"/i);
  assert.match(html, /href="#main-content"/);
  assert.doesNotMatch(html, /AppEntry|Loading articles|<script>unsafe/);
  const json = html.match(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/)[1];
  assert.equal(JSON.parse(json).author.name, "Pocketcart");
  assert.equal(JSON.parse(json).inLanguage, "fr");
  for (const call of calls) {
    assert.equal(new URL(call.url).pathname, "/rest/v1/published_blog_posts");
    assert.equal(call.options.headers.Authorization, "Bearer anonymous-only");
    assert.equal(call.options.headers.Cookie, undefined);
  }
});

test("unpublished/missing URLs are 404, backend outages are 503, and neither restores bundled posts", async () => {
  for (const [fixture, path, status] of [
    [setup([]), "/blog/missing", 404],
    [setup([], true), "/blog/shopping-plan", 503],
  ]) {
    const response = await fixture.fetchPage(path);
    assert.equal(response.status, status);
    assert.equal(response.headers.get("X-Robots-Tag"), "noindex");
    assert.equal(response.headers.get("Cache-Control"), "no-store");
    assert.doesNotMatch(
      await response.text(),
      /Body available without JavaScript|smarter-grocery-watchlist/,
    );
  }
  const bad = await setup([]).fetchPage("/blog/%3Cscript%3E");
  assert.equal(bad.status, 404);
});

test("available translations have reciprocal alternates; absent French translates to an English redirect", async () => {
  const en = await setup([row(), row("fr")]).fetchPage("/blog/shopping-plan");
  assert.match(await en.text(), /hrefLang="fr"|hreflang="fr"/i);
  const fallback = await setup([row()]).fetchPage("/blog/shopping-plan?lang=fr");
  assert.equal(fallback.status, 302);
  assert.equal(
    fallback.headers.get("Location"),
    "https://pocketcart.app/blog/shopping-plan?lang=en",
  );
});

test("dynamic sitemap includes current localized public articles and excludes noindex pages", async () => {
  const response = await setup([row(), row("fr")]).fetchPage("/sitemap.xml");
  assert.equal(response.status, 200);
  const xml = await response.text();
  assert.match(xml, /shopping-plan\?lang=fr/);
  assert.match(xml, /<lastmod>2026-10-07T12:00:00.000Z<\/lastmod>/);
  assert.doesNotMatch(xml, /admin|delete-account|smarter-grocery-watchlist/);
});

test("static localized pages, private SPA routes, HEAD, missing assets and unknown routes have correct handling", async () => {
  const fixture = setup([]);
  assert.equal((await fixture.fetchPage("/support?lang=fr")).status, 200);
  assert.equal(fixture.assets[0], "/rendered/fr/support.html");
  const admin = await fixture.fetchPage("/admin");
  assert.equal(admin.headers.get("X-Robots-Tag"), "noindex, nofollow");
  assert.equal(fixture.assets.length, 1);
  assert.equal(admin.headers.get("Cache-Control"), "private, no-store, no-transform");
  assert.match(admin.headers.get("Content-Security-Policy"), /frame-ancestors 'none'/);
  assert.match(admin.headers.get("Content-Security-Policy"), /script-src 'self';/);
  assert.equal(admin.headers.get("X-Frame-Options"), "DENY");
  assert.equal((await fixture.fetchPage("/admin/access")).status, 401);
  assert.equal(await (await fixture.fetchPage("/admin/", { method: "HEAD" })).text(), "");
  assert.equal((await fixture.fetchPage("/unrecognized-page")).status, 404);
  const asset = await fixture.fetchPage("/missing.js");
  assert.equal(await asset.text(), "Not found");
  const head = await fixture.fetchPage("/blog", { method: "HEAD" });
  assert.equal(head.status, 200);
  assert.equal(await head.text(), "");
  assert.equal((await fixture.fetchPage("/blog", { method: "POST" })).status, 405);
  const redirected = await fixture.fetchPage("/rendered/fr/home.html");
  assert.equal(redirected.headers.get("Location"), "https://pocketcart.app/?lang=fr");
});

test("a shared anonymous post renders without an account and its link disappears after deletion", async () => {
  const id = "5a0911e5-1177-4263-84f4-ef6a94cad8d1";
  const fixture = setup([{ id, author_label: "Anonymous", caption: "Today's find", anonymous_photo: true }]);
  const page = await fixture.fetchPage("/feed/" + id);
  assert.equal(page.status, 200);
  const markup = await page.text();
  assert.match(markup, /Anonymous on PocketCart/);
  assert.ok(markup.includes("/functions/v1/feed-photo?id=" + id));
  fixture.setData([]);
  assert.equal((await fixture.fetchPage("/feed/" + id)).status, 404);
});
