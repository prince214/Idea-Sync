import { parseShareWithGemini } from "@/lib/ai/gemini";
import { getIdeasDb, getIdeaMediaBucket } from "@/lib/cloudflare/bindings";
import { createIdea } from "@/lib/db/ideas";
import { uploadIdeaPhotoFile } from "@/lib/db/idea-media-server";
import { buildFallbackIngest } from "@/lib/share/ingest-fallback";
import {
  arrayBufferToBase64,
  parseShareTargetForm,
} from "@/lib/share/parse-share-form";
import { detectSourceFromUrl } from "@/lib/share/detect-source";
import type { IdeaTicket } from "@/lib/types";

export async function ingestAndroidShare(
  form: FormData
): Promise<{ idea: IdeaTicket; photoUploadFailed?: boolean }> {
  const parsed = parseShareTargetForm(form);
  const detectedSource = detectSourceFromUrl(parsed.url);
  const fallback = buildFallbackIngest({
    title: parsed.title,
    text: parsed.text,
    url: parsed.url,
    hasImage: Boolean(parsed.image),
    source: detectedSource,
  });

  let ingested = fallback;
  try {
    let imagePart: { mimeType: string; dataBase64: string } | null = null;
    if (parsed.image) {
      const mimeType = parsed.image.type || "image/jpeg";
      const buffer = await parsed.image.arrayBuffer();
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
        image: imagePart,
        detectedSource,
      },
      fallback
    );
  } catch {
    ingested = fallback;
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
  if (parsed.image) {
    try {
      const bucket = getIdeaMediaBucket();
      idea = await uploadIdeaPhotoFile(db, bucket, idea.id, parsed.image);
    } catch {
      photoUploadFailed = true;
    }
  }

  return { idea, photoUploadFailed };
}