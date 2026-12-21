import {
  appendIdeaPhotoKey,
} from "@/lib/db/ideas";
import {
  assertValidIdeaPhoto,
  MAX_IDEA_PHOTOS,
  parsePhotoKeysJson,
  photoObjectKey,
} from "@/lib/idea-photos";
import type { IdeaTicket } from "@/lib/types";
import type { R2Bucket } from "@cloudflare/workers-types";

type Db = { prepare: D1Database["prepare"] };

export async function uploadIdeaPhotoFile(
  db: Db,
  bucket: R2Bucket,
  ideaId: string,
  file: File
): Promise<IdeaTicket> {
  assertValidIdeaPhoto(file);

  const existing = await db
    .prepare("SELECT photo_keys FROM ideas WHERE id = ?")
    .bind(ideaId)
    .first<{ photo_keys: string }>();

  if (!existing) {
    throw new Error("Idea not found");
  }

  const count = parsePhotoKeysJson(existing.photo_keys).length;
  if (count >= MAX_IDEA_PHOTOS) {
    throw new Error(`Maximum ${MAX_IDEA_PHOTOS} photos per idea`);
  }

  const key = photoObjectKey(ideaId, file);
  await bucket.put(key, await file.arrayBuffer(), {
    customMetadata: { ideaId },
    httpMetadata: { contentType: file.type },
  });

  const idea = await appendIdeaPhotoKey(db, ideaId, key);
  if (!idea) {
    await bucket.delete(key);
    throw new Error("Idea not found");
  }

  return idea;
}