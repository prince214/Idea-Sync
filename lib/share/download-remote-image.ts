import { assertValidIdeaPhoto } from "@/lib/idea-photos";

const MAX_BYTES = 8 * 1024 * 1024;

function mimeFromUrl(url: string): string | null {
  const path = (() => {
    try {
      return new URL(url).pathname.toLowerCase();
    } catch {
      return url.toLowerCase();
    }
  })();
  if (path.endsWith(".png")) return "image/png";
  if (path.endsWith(".webp")) return "image/webp";
  if (path.endsWith(".gif")) return "image/gif";
  if (path.endsWith(".jpg") || path.endsWith(".jpeg")) return "image/jpeg";
  return null;
}

function normalizeMime(contentType: string | null, url: string): string | null {
  if (contentType) {
    const base = contentType.split(";")[0]?.trim().toLowerCase();
    if (base?.startsWith("image/")) return base;
  }
  return mimeFromUrl(url);
}

/** Download a remote image as a `File` for R2 upload and Gemini (size/type validated). */
export async function downloadRemoteImageAsFile(
  imageUrl: string
): Promise<File | null> {
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 12_000);
  try {
    const response = await fetch(imageUrl, {
      signal: controller.signal,
      headers: { Accept: "image/*" },
    });
    if (!response.ok) return null;

    const mime =
      normalizeMime(response.headers.get("content-type"), imageUrl) ??
      "image/jpeg";
    if (!mime.startsWith("image/")) return null;

    const buffer = await response.arrayBuffer();
    if (buffer.byteLength > MAX_BYTES) return null;

    const file = new File([buffer], "social-preview.jpg", { type: mime });
    assertValidIdeaPhoto(file);
    return file;
  } catch {
    return null;
  } finally {
    clearTimeout(timeout);
  }
}