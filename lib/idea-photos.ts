const ALLOWED_TYPES = new Set([
  "image/jpeg",
  "image/png",
  "image/webp",
  "image/gif",
]);

const MAX_BYTES = 8 * 1024 * 1024;
export const MAX_IDEA_PHOTOS = 12;

export function assertValidIdeaPhoto(file: File): void {
  if (!ALLOWED_TYPES.has(file.type)) {
    throw new Error("Only JPEG, PNG, WebP, and GIF images are allowed.");
  }
  if (file.size > MAX_BYTES) {
    throw new Error("Each image must be 8 MB or smaller.");
  }
}

export function photoObjectKey(ideaId: string, file: File): string {
  const ext = extensionForType(file.type);
  return `ideas/${ideaId}/${crypto.randomUUID()}.${ext}`;
}

export function assertPhotoKeyForIdea(ideaId: string, key: string): void {
  const prefix = `ideas/${ideaId}/`;
  if (!key.startsWith(prefix) || key.includes("..")) {
    throw new Error("Invalid photo key");
  }
}

function extensionForType(type: string): string {
  switch (type) {
    case "image/jpeg":
      return "jpg";
    case "image/png":
      return "png";
    case "image/webp":
      return "webp";
    case "image/gif":
      return "gif";
    default:
      return "bin";
  }
}

export function parsePhotoKeysJson(raw: string | null | undefined): string[] {
  if (!raw) return [];
  try {
    const parsed = JSON.parse(raw) as unknown;
    if (!Array.isArray(parsed)) return [];
    return parsed.filter((k): k is string => typeof k === "string" && k.length > 0);
  } catch {
    return [];
  }
}