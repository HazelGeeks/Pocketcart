const test = require("node:test");
const assert = require("node:assert/strict");
const { sourceModule } = require("./helpers/sourceModule.cjs");
const id = "post-id";
const photo = { id: "photo-id", uri: "local.jpg", base64: "AQID" };
const draft = {
  id,
  saleId: null,
  caption: " Limes were half price today! ",
  photo: null,
};

function setup({ uploaded = false, insertError = null, committed = false } = {}) {
  const ops = [];
  const bucket = {
    async upload(path) {
      ops.push(["upload", path]);
      return { error: uploaded ? new Error("duplicate") : null };
    },
    async exists() {
      return { data: uploaded };
    },
    async remove(paths) {
      ops.push(["remove", ...paths]);
    },
  };
  const table = {
    async insert(row) {
      ops.push(["insert", row]);
      return { error: insertError };
    },
    select() {
      return this;
    },
    eq() {
      return this;
    },
    async maybeSingle() {
      return { data: committed ? { id } : null, error: null };
    },
  };
  const feed = sourceModule("src/services/communityFeed.ts", {
    "base64-js": require("base64-js"),
    "./supabaseClient": {
      supabase: { from: () => table, storage: { from: () => bucket } },
    },
  });
  return { feed, ops };
}

test("a freeform post accepts text, a photo, or both without classification or sale fields", async () => {
  const { feed, ops } = setup();
  for (const caption of ["   ", "\n", "🥕".repeat(256)])
    await assert.rejects(feed.publishPost("shopper", { ...draft, caption }));
  assert.equal(ops.length, 0);
  await feed.publishPost("shopper", draft);
  assert.deepEqual(Object.keys(ops[0][1]).sort(), [
    "author_id",
    "caption",
    "id",
    "is_anonymous",
    "photo_path",
    "sale_id",
  ]);
  assert.equal(ops[0][1].caption, "Limes were half price today!");
  await feed.publishPost("shopper", { ...draft, caption: "", photo });
  assert.equal(ops.at(-1)[1].photo_path, "shopper/photo-id.jpg");
});

test("255 Unicode code points fit in a post, including emoji", () => {
  const { feed } = setup();
  assert.equal(feed.validateDraft({ ...draft, caption: "🥕".repeat(255) }), null);
  assert.match(feed.validateDraft({ ...draft, caption: "🥕".repeat(255) + "!" }), /255/);
});

test("linked Gotcha uploads the selected photo and references the original sale", async () => {
  const { feed, ops } = setup();
  await feed.publishPost("shopper", {
    ...draft,
    saleId: "sale",
    photo,
  });
  assert.deepEqual(ops[0], ["upload", "shopper/photo-id.jpg"]);
  assert.equal(ops[1][1].sale_id, "sale");
  assert.equal(ops[1][1].photo_path, ops[0][1]);
});

test("a retry reuses a committed post and never removes its published photo", async () => {
  const { feed, ops } = setup({
    uploaded: true,
    insertError: { code: "23505" },
    committed: true,
  });
  await feed.publishPost("shopper", { ...draft, photo });
  assert.equal(ops[1][1].id, id);
  assert.equal(
    ops.some((op) => op[0] === "remove"),
    false,
  );
});

test("a sale removed before publication leaves no published purchase photo", async () => {
  const { feed, ops } = setup({ insertError: { code: "P0002" } });
  await assert.rejects(
    feed.publishPost("shopper", {
      ...draft,
      saleId: "gone",
      photo,
    }),
    /no longer available/,
  );
  assert.deepEqual(ops.at(-1), ["remove", "shopper/photo-id.jpg"]);
});

test("safety actions use content IDs and opaque block IDs without exposing authors", async () => {
  const calls = [];
  const feed = sourceModule("src/services/communityFeed.ts", {
    "base64-js": require("base64-js"),
    "./supabaseClient": {
      supabase: {
        rpc: async (name, args) => {
          calls.push([name, { ...args }]);
          return { error: null };
        },
      },
    },
  });
  const target = { kind: "comment", id: "c" };
  await assert.rejects(feed.takeSafetyAction(target, null, false), /reason/);
  await feed.takeSafetyAction(target, "abuse", true);
  await feed.takeSafetyAction({ kind: "post", id: "p" }, null, true);
  await feed.unblockFeedUser("block-id");
  await feed.reviewFeedItem(target, "remove");
  assert.deepEqual(calls, [
    ["feed_safety_action", { p_kind: "comment", p_id: "c", p_reason: "abuse", p_block: true }],
    ["feed_safety_action", { p_kind: "post", p_id: "p", p_reason: null, p_block: true }],
    ["feed_unblock", { p_id: "block-id" }],
    ["feed_review", { p_kind: "comment", p_id: "c", p_decision: "remove" }],
  ]);
});

test("filtered text and suspended accounts get actionable errors and discarded uploads", async () => {
  for (const [code, message] of [
    ["PC001", /offensive/],
    ["PC002", /suspended/],
    ["PC003", /no longer available/],
  ]) {
    const { feed, ops } = setup({ insertError: { code } });
    await assert.rejects(feed.publishPost("shopper", { ...draft, photo }), message);
    assert.equal(ops.at(-1)[0], "remove");
    await assert.rejects(feed.publishComment("post", "comment", "test"), message);
  }
});

test("normal users never request moderator photos and failed image signing does not expose a path URL", async () => {
  let queue = null;
  let requests = 0;
  const feed = sourceModule("src/services/communityFeed.ts", {
    "base64-js": require("base64-js"),
    "./supabaseClient": {
      supabase: {
        rpc: async () => ({ data: { blocks: [], pending: [], queue } }),
        storage: {
          from: () => ({
            createSignedUrls: async (paths, ttl) => {
              requests++;
              assert.equal(ttl, 600);
              return { data: [{ path: paths[0], signedUrl: "signed" }] };
            },
          }),
        },
      },
    },
  });
  assert.equal((await feed.getSafetyDashboard()).queue, null);
  assert.equal(requests, 0);
  queue = [{ photo: "review.jpg" }, { photo: "missing.jpg" }];
  const result = await feed.getSafetyDashboard();
  assert.equal(requests, 1);
  assert.equal(result.queue[0].url, "signed");
  assert.equal(result.queue[1].url, undefined);
});
