import { toByteArray } from "base64-js";
import { supabase, supabaseUrl } from "./supabaseClient";

export const FEED_CAPTION_LIMIT = 255;

export type FeedCursor = { created_at: string; id: string };
export type FeedPost = FeedCursor & {
  sale_id: string | null;
  product: string | null;
  store: string | null;
  price: number | null;
  caption: string;
  photo_path: string | null;
  author_label: string;
  anonymous_photo: boolean;
  comment_count: number;
  like_count: number;
  liked_by_me: boolean;
  gotcha_count: number;
  photoUrl: string | null;
  isMine: boolean;
};
export type FeedPhoto = { id: string; uri: string; base64: string };
export type PostDraft = {
  id: string;
  saleId: string | null;
  anonymous: boolean;
  caption: string;
  photo: FeedPhoto | null;
};

function client() {
  if (!supabase) throw new Error("The feed is unavailable. Please try again later.");
  return supabase;
}

export async function loadFeed(
  saleId: string | null,
  cursor: FeedCursor | null,
  userId: string | null,
) {
  const db = client();
  const pageSize = 20;
  let query = db
    .from("community_feed")
    .select("*")
    .order("created_at", { ascending: false })
    .order("id", { ascending: false })
    .limit(pageSize + 1);
  if (saleId) query = query.eq("sale_id", saleId);
  if (cursor)
    query = query.or(
      `created_at.lt.${cursor.created_at},and(created_at.eq.${cursor.created_at},id.lt.${cursor.id})`,
    );
  const { data, error } = await query;
  if (error) throw new Error("Could not load the feed. Please try again.");
  const rows = (data ?? []).slice(0, pageSize) as Omit<FeedPost, "photoUrl" | "isMine">[];
  const paths = rows.flatMap((row) => (row.photo_path ? [row.photo_path] : []));
  const urls = new Map<string, string>();
  if (paths.length) {
    const signed = await db.storage.from("feed-photos").createSignedUrls(paths, 3600);
    if (signed.error) throw new Error("Could not load the photos. Please try again.");
    for (const item of signed.data) {
      if (item.path && item.signedUrl) urls.set(item.path, item.signedUrl);
    }
  }
  // The underlying table exposes only the caller’s rows, including their anonymous posts.
  const owned = new Set<string>();
  if (userId && rows.length) {
    const result = await db
      .from("feed_posts")
      .select("id")
      .eq("author_id", userId)
      .in(
        "id",
        rows.map((row) => row.id),
      );
    if (result.error) throw new Error("Could not load the feed. Please try again.");
    for (const row of result.data ?? []) owned.add(row.id);
  }
  const posts = rows.map((row) => ({
    ...row,
    isMine: owned.has(row.id),
    photoUrl: row.anonymous_photo
      ? `${supabaseUrl}/functions/v1/feed-photo?id=${encodeURIComponent(row.id)}`
      : (urls.get(row.photo_path ?? "") ?? null),
  }));
  const last = rows[rows.length - 1];
  const next: FeedCursor | null =
    data && data.length > pageSize ? { id: last.id, created_at: last.created_at } : null;
  return { posts, next };
}

export function validateDraft(draft: PostDraft) {
  const body = draft.caption.trim();
  if (!body && !draft.photo) return "Write something or add a photo.";
  if (Array.from(draft.caption).length > FEED_CAPTION_LIMIT)
    return `Keep your post to ${FEED_CAPTION_LIMIT} characters.`;
  return null;
}

function checkFeedRejection(code: string) {
  if (code === "PC001")
    throw new Error("Please remove offensive language, contact details or links before posting.");
  if (code === "PC002")
    throw new Error(
      "Your Feed posting access is suspended. Contact support at pocketcart.app/support.",
    );
  if (code === "PC003") throw new Error("This post is no longer available.");
}

export async function publishPost(userId: string, draft: PostDraft) {
  const validation = validateDraft(draft);
  if (validation) throw new Error(validation);
  const db = client();
  const bucket = db.storage.from("feed-photos");
  const photoPath = draft.photo ? `${userId}/${draft.photo.id}.jpg` : null;
  if (draft.photo && photoPath) {
    const bytes = toByteArray(draft.photo.base64);
    if (!bytes.length || bytes.length > 4194304)
      throw new Error("Choose a smaller photo (up to 4 MB).");
    const upload = await bucket.upload(photoPath, bytes.buffer as ArrayBuffer, {
      contentType: "image/jpeg",
    });
    // A lost response may leave this exact, immutable photo already uploaded.
    if (upload.error && !(await bucket.exists(photoPath)).data)
      throw new Error("Could not upload your photo. Please try again.");
  }
  const { error } = await db.from("feed_posts").insert({
    id: draft.id,
    author_id: userId,
    sale_id: draft.saleId,
    is_anonymous: draft.anonymous === true,
    caption: draft.caption.trim(),
    photo_path: photoPath,
  });
  if (!error) return;
  // Retry a committed post without publishing it twice or deleting its photo.
  const existing = await db
    .from("feed_posts")
    .select("id")
    .eq("id", draft.id)
    .eq("author_id", userId)
    .maybeSingle();
  if (existing.data) return;
  if (photoPath && !existing.error) await bucket.remove([photoPath]);
  checkFeedRejection(error.code);
  if (error.code === "P0002" || error.code === "23503")
    throw new Error("The original post is no longer available.");
  throw new Error("Could not publish your post. Please try again.");
}
export type FeedComment = FeedCursor & { body: string; author_label: string; is_mine: boolean };
export async function myFeedName(): Promise<string> {
  const { data, error } = await client().rpc("my_feed_name");
  if (error) throw new Error("Could not load your profile name.");
  return data ?? "";
}
export async function setFeedLike(postId: string, liked: boolean) {
  const { error } = await client().rpc("set_feed_like", { target: postId, liked });
  if (error) throw new Error("Could not update your reaction. Try again.");
}
export async function loadComments(postId: string, cursor: FeedCursor | null) {
  let q = client()
    .from("community_comments")
    .select("id,created_at,author_label,body,is_mine")
    .eq("post_id", postId)
    .order("created_at", { ascending: false })
    .order("id", { ascending: false })
    .limit(21);
  if (cursor)
    q = q.or(
      `created_at.lt.${cursor.created_at},and(created_at.eq.${cursor.created_at},id.lt.${cursor.id})`,
    );
  const { data, error } = await q;
  if (error) throw new Error("Could not load comments.");
  const rows = (data ?? []).slice(0, 20) as FeedComment[];
  const next: FeedCursor | null = (data?.length ?? 0) > 20 ? rows[19] : null;
  return { rows, next };
}
export async function publishComment(postId: string, id: string, body: string) {
  if (!body.trim() || Array.from(body).length > FEED_CAPTION_LIMIT)
    throw new Error("Use 1–255 characters.");
  const { error } = await client()
    .from("feed_comments")
    .insert({ id, post_id: postId, body: body.trim() });
  // An acknowledged duplicate of this draft UUID is an already-delivered retry.
  if (error) checkFeedRejection(error.code);
  if (error && error.code !== "23505") throw new Error("Could not post comment.");
}

export async function deleteFeedPost(id: string) {
  const { error } = await client().functions.invoke("delete-feed-post", { body: { id } });
  // A retry after a lost successful response sees an already absent post.
  if (error && error.context?.status !== 404)
    throw new Error("Could not delete the post. Please try again.");
}

export type SafetyTarget = { kind: "post" | "comment"; id: string };
export const reportReasons = {
  abuse: "Harassment or hate",
  explicit: "Sexual or violent content",
  spam: "Spam or scam",
  privacy: "Private information",
  other: "Other inappropriate content",
};
export type ReportReason = keyof typeof reportReasons;
export type ReviewDecision = "approve" | "remove" | "suspend";
type ReviewItem = SafetyTarget & {
  body: string;
  photo: string | null;
  reasons: ReportReason[];
  submitted: string;
};
type SafetyDashboard = {
  blocks: { id: string; label: string; created: string }[];
  pending: { id: string; caption: string; created: string }[];
  queue: ReviewItem[] | null;
};

export async function takeSafetyAction(
  target: SafetyTarget,
  reason: ReportReason | null,
  block: boolean,
) {
  if (!block && !reason) throw new Error("Choose a reason.");
  const { error } = await client().rpc("feed_safety_action", {
    p_kind: target.kind,
    p_id: target.id,
    p_reason: reason,
    p_block: block,
  });
  if (error) throw new Error("Could not save this action. Refresh the Feed and try again.");
}

export async function unblockFeedUser(blockId: string) {
  const { error } = await client().rpc("feed_unblock", { p_id: blockId });
  if (error) throw new Error("Could not unblock this user. Try again.");
}

export async function getSafetyDashboard() {
  const db = client();
  const { data, error } = await db.rpc("feed_safety_dashboard");
  if (error || !data) throw new Error("Could not load Feed safety settings.");
  const dashboard = data as SafetyDashboard;
  const paths = dashboard.queue?.flatMap((item) => (item.photo ? [item.photo] : [])) ?? [];
  const photos = new Map<string, string>();
  if (paths.length) {
    const result = await db.storage.from("feed-photos").createSignedUrls(paths, 600);
    for (const photo of result.data ?? []) {
      if (photo.path && photo.signedUrl) photos.set(photo.path, photo.signedUrl);
    }
  }
  return {
    ...dashboard,
    queue:
      dashboard.queue?.map((item) => ({
        ...item,
        url: item.photo ? photos.get(item.photo) : undefined,
      })) ?? null,
  };
}

export async function reviewFeedItem(target: SafetyTarget, decision: ReviewDecision) {
  const { error } = await client().rpc("feed_review", {
    p_kind: target.kind,
    p_id: target.id,
    p_decision: decision,
  });
  if (error) throw new Error("Review failed. Refresh the queue and try again.");
}
