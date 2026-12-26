import { parseShareWithGemini } from "@/lib/ai/gemini";
import { getIdeasDb, getIdeaMediaBucket } from "@/lib/cloudflare/bindings";
import { createIdea } from "@/lib/db/ideas";
import { uploadIdeaPhotoFile } from "@/lib/db/idea-media-server";
import { buildFallbackIngest } from "@/lib/share/ingest-fallback";
import {
  arrayBufferToBase64,
  parseShareTargetForm,
} from "@/lib/share/parse-share-form";
import { normalizeShareFields } from "@/lib/share/normalize-share-fields";
import { enrichSharePayload } from "@/lib/share/extract-share-caption";
import { downloadRemoteImageAsFile } from "@/lib/share/download-remote-image";
import { fetchUrlMetadata } from "@/lib/share/fetch-url-metadata";
import { detectSourceFromUrl } from "@/lib/share/detect-source";
import type { IdeaTicket } from "@/lib/types";

export type ShareIngestResult = {
  idea: IdeaTicket;
  photoUploadFailed?: boolean;
  aiDrafted?: boolean;
  aiError?: string;
};

export async function ingestAndroidShare(
  form: FormData
): Promise<ShareIngestResult> {
  const parsed = normalizeShareFields(parseShareTargetForm(form));
  const sharedContent = enrichSharePayload(parsed);
  const detectedSource = detectSourceFromUrl(parsed.url);
  const urlMetadata = await fetchUrlMetadata(parsed.url, detectedSource);
  let sharedImage = parsed.image;
  if (!sharedImage && urlMetadata?.imageUrl) {
    const remote = await downloadRemoteImageAsFile(urlMetadata.imageUrl);
    if (remote) sharedImage = remote;
  }
  const metadataText = urlMetadata?.description
    ? [
        urlMetadata.description,
        urlMetadata.author ? `Author: ${urlMetadata.author}` : null,
      ]
        .filter(Boolean)
        .join("\n")
    : null;
  const caption = sharedContent.caption ?? metadataText;
  const hasSubstantiveContent =
    sharedContent.hasSubstantiveContent ||
    Boolean(urlMetadata?.description || sharedImage);

  console.info("share-target ingest", {
    detectedSource,
    hasParsedUrl: Boolean(parsed.url),
    urlHost: safeUrlHost(parsed.url),
    hasSharedText: Boolean(parsed.text),
    hasSharedCaption: Boolean(sharedContent.caption),
    hasUploadedImage: Boolean(parsed.image),
    hasProviderMetadata: Boolean(urlMetadata),
    hasProviderDescription: Boolean(urlMetadata?.description),
    hasProviderImage: Boolean(urlMetadata?.imageUrl),
    downloadedProviderImage: Boolean(sharedImage && !parsed.image),
    hasSubstantiveContent,
  });

  const fallback = buildFallbackIngest({
    title: parsed.title ?? urlMetadata?.title,
    text: parsed.text ?? metadataText,
    url: parsed.url,
    hasImage: Boolean(sharedImage),
    source: detectedSource,
  });

  let ingested = fallback;
  let aiDrafted = false;
  let aiError: string | undefined;
  if (hasSubstantiveContent) {
    try {
      let imagePart: { mimeType: string; dataBase64: string } | null = null;
      if (sharedImage) {
        const mimeType = sharedImage.type || "image/jpeg";
        const buffer = await sharedImage.arrayBuffer();
        imagePart = {
          mimeType,
          dataBase64: arrayBufferToBase64(buffer),
        };
      }

      ingested = await parseShareWithGemini(
        {
          title: parsed.title,
          text: parsed.text,
          url: parsed.url,
          caption,
          urlMetadata,
          hasSubstantiveContent,
          image: imagePart,
          detectedSource,
        },
        fallback
      );
      aiDrafted =
        ingested.title !== fallback.title ||
        ingested.descriptionHtml !== fallback.descriptionHtml;
    } catch (error) {
      ingested = fallback;
      aiError =
        error instanceof Error ? error.message.slice(0, 120) : "Gemini failed";
    }
  }

  const db = getIdeasDb();
  let idea = await createIdea(db, {
    title: ingested.title,
    description: ingested.descriptionHtml,
    source: ingested.source,
    status: "new",
    techTags: ingested.techTags,
    sourceUrl: ingested.sourceUrl ?? parsed.url,
  });

  let photoUploadFailed = false;
  if (sharedImage) {
    try {
      const bucket = getIdeaMediaBucket();
      idea = await uploadIdeaPhotoFile(db, bucket, idea.id, sharedImage);
    } catch {
      photoUploadFailed = true;
    }
  }

  return { idea, photoUploadFailed, aiDrafted, aiError };
}

function safeUrlHost(url: string | null): string | null {
  if (!url) return null;
  try {
    return new URL(url).hostname.toLowerCase();
  } catch {
    return null;
  }
}