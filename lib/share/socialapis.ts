import { Facebook, Instagram, SocialAPIsError } from "socialapis-sdk";

import { getSocialApisApiKey } from "@/lib/cloudflare/bindings";
import type { UrlMetadata } from "@/lib/share/url-metadata";

const REQUEST_TIMEOUT_MS = 12_000;

function createClients(): { facebook: Facebook; instagram: Instagram } | null {
  const apiToken = getSocialApisApiKey();
  if (!apiToken) return null;
  const options = { apiToken, timeoutMs: REQUEST_TIMEOUT_MS };
  return {
    facebook: new Facebook(options),
    instagram: new Instagram(options),
  };
}

async function safeSdkCall<T>(fn: () => Promise<T>): Promise<T | null> {
  try {
    return await fn();
  } catch (error) {
    if (error instanceof SocialAPIsError) return null;
    return null;
  }
}

function pickString(value: unknown, key: string): string | null {
  if (!value || typeof value !== "object") return null;
  const field = (value as Record<string, unknown>)[key];
  return typeof field === "string" && field.trim() ? field.trim() : null;
}

function pickFirstString(
  value: unknown,
  keys: readonly string[]
): string | null {
  for (const key of keys) {
    const direct = pickString(value, key);
    if (direct) return direct;
  }
  return null;
}

function asRecord(value: unknown): Record<string, unknown> | null {
  return value && typeof value === "object" && !Array.isArray(value)
    ? (value as Record<string, unknown>)
    : null;
}

function unwrapRecord(data: Record<string, unknown>): Record<string, unknown> {
  for (const key of ["data", "post", "media", "details", "0"]) {
    const nested = asRecord(data[key]);
    if (nested) return nested;
  }
  const items = data.items ?? data.posts;
  if (Array.isArray(items)) {
    const first = asRecord(items[0]);
    if (first) return first;
  }
  return data;
}

function instagramShortcodeFromUrl(url: string): string | null {
  try {
    const path = new URL(url).pathname;
    const match = path.match(/\/(?:p|reel|reels|tv)\/([A-Za-z0-9_-]+)/i);
    return match?.[1] ?? null;
  } catch {
    return null;
  }
}

function firstInstagramImageUrl(record: Record<string, unknown>): string | null {
  const direct =
    pickString(record, "display_url") ??
    pickString(record, "image_url") ??
    pickString(record, "media_url") ??
    pickString(record, "thumbnail_url") ??
    pickString(record, "thumbnail_src") ??
    pickString(record, "thumbnail");
  if (direct) return direct;

  for (const key of [
    "image_versions2",
    "image_versions",
    "display_resources",
    "thumbnail_resources",
  ]) {
    const nested = record[key];
    const candidates = asRecord(nested)?.candidates ?? nested;
    if (Array.isArray(candidates)) {
      for (const item of candidates) {
        const url =
          asRecord(item) &&
          (pickString(item, "url") ?? pickString(item, "src"));
        if (url) return url;
      }
    }
  }

  const carousel = record.carousel_media ?? record.children;
  if (!Array.isArray(carousel)) return null;
  for (const item of carousel) {
    if (item && typeof item === "object") {
      const url = firstInstagramImageUrl(item as Record<string, unknown>);
      if (url) return url;
    }
  }
  return null;
}

function instagramCaption(record: Record<string, unknown>): string | null {
  const direct =
    pickString(record, "caption") ??
    pickString(record, "caption_text") ??
    pickString(record, "text") ??
    pickString(record, "message");
  if (direct) return direct;

  const captionObject = asRecord(record.caption);
  const captionText = captionObject && pickString(captionObject, "text");
  if (captionText) return captionText;

  const edgeCaption = asRecord(record.edge_media_to_caption);
  const edges = edgeCaption?.edges;
  if (Array.isArray(edges)) {
    for (const edge of edges) {
      const text = pickString(asRecord(edge)?.node, "text");
      if (text) return text;
    }
  }

  return null;
}

function mapInstagramDetails(data: Record<string, unknown>): UrlMetadata {
  const record = unwrapRecord(data);
  const caption = instagramCaption(record);
  const owner = record.owner ?? record.user;
  const author =
    pickString(owner, "username") ?? pickString(owner, "full_name");
  const imageUrl = firstInstagramImageUrl(record);

  return {
    title: author ? `Instagram post by @${author}` : "Instagram post",
    description: caption,
    author,
    tags: ["instagram"],
    imageUrl,
  };
}

function mapFacebookExtended(data: Record<string, unknown>): UrlMetadata {
  const record = unwrapRecord(data);
  const message = pickString(record, "message");
  const author = pickString(record.author, "name");
  const imageUrl =
    pickString(record, "thumbnail") ??
    pickString(record.video, "thumbnail") ??
    null;

  return {
    title: author ? `Facebook post by ${author}` : "Facebook post",
    description: message,
    author,
    tags: ["facebook"],
    imageUrl,
  };
}

function mapFacebookBasic(data: Record<string, unknown>): UrlMetadata {
  const record = unwrapRecord(data);
  const values = record.values;
  const description =
    pickString(values, "text") ?? pickString(record, "message");
  const author = pickString(record.user_details, "name");
  const imageUrl =
    pickString(values, "image") ??
    pickString(values, "photo_image") ??
    pickString(record, "thumbnail");

  return {
    title: author ? `Facebook post by ${author}` : "Facebook post",
    description,
    author,
    tags: ["facebook"],
    imageUrl,
  };
}

function hasUsefulMetadata(meta: UrlMetadata): boolean {
  return Boolean(meta.description?.trim() || meta.imageUrl);
}

async function resolveInstagramShortcodeViaSdk(
  instagram: Instagram,
  url: string
): Promise<string | null> {
  const idPayload = await safeSdkCall(() => instagram.getPostId(url));
  if (!idPayload) return null;
  const record = unwrapRecord(idPayload);
  return (
    pickFirstString(record, [
      "shortcode",
      "short_code",
      "shortCode",
      "code",
      "media_code",
      "post_shortcode",
    ]) ??
    pickFirstString(idPayload, [
      "shortcode",
      "short_code",
      "shortCode",
      "code",
      "media_code",
      "post_shortcode",
    ])
  );
}

export async function fetchInstagramViaSocialApis(
  url: string
): Promise<UrlMetadata | null> {
  const clients = createClients();
  if (!clients) return null;

  const tried = new Set<string>();
  const fromUrl = instagramShortcodeFromUrl(url);
  if (fromUrl) {
    tried.add(fromUrl);
    const details = await safeSdkCall(() =>
      clients.instagram.getPostDetails(fromUrl)
    );
    if (details) {
      const mapped = mapInstagramDetails(details);
      if (hasUsefulMetadata(mapped)) return mapped;
    }
  }

  const resolved = await resolveInstagramShortcodeViaSdk(
    clients.instagram,
    url
  );
  const shortcodes = resolved && !tried.has(resolved) ? [resolved] : [];

  for (const shortcode of shortcodes) {
    const details = await safeSdkCall(() =>
      clients.instagram.getPostDetails(shortcode)
    );
    if (!details) continue;

    const mapped = mapInstagramDetails(details);
    if (hasUsefulMetadata(mapped)) return mapped;
  }

  return null;
}

export async function fetchFacebookViaSocialApis(
  url: string
): Promise<UrlMetadata | null> {
  const clients = createClients();
  if (!clients) return null;

  const extended = await safeSdkCall(() =>
    clients.facebook.getPostDetailsExtended(url)
  );
  if (extended) {
    const mapped = mapFacebookExtended(extended);
    if (hasUsefulMetadata(mapped)) return mapped;
  }

  const basic = await safeSdkCall(() => clients.facebook.getPostDetails(url));
  if (!basic) return null;

  const mapped = mapFacebookBasic(basic);
  return hasUsefulMetadata(mapped) ? mapped : null;
}