#!/usr/bin/env node
import path from "node:path";
import {
  CACHE_ROOT,
  cachePaths,
  hasImportableTechTag,
  loadEnv,
  parseArgs,
  readJson,
  readJsonl,
  sanitizeForState,
  writeJson,
} from "./common.mjs";

async function fetchExistingIdeas(apiBase) {
  const response = await fetch(`${apiBase.replace(/\/$/, "")}/api/ideas`);
  if (!response.ok) {
    throw new Error(`Failed to fetch existing ideas: ${response.status}`);
  }
  const data = await response.json();
  const byUrl = new Map();
  for (const idea of data.ideas ?? []) {
    if (typeof idea.sourceUrl !== "string" || !idea.sourceUrl) continue;
    byUrl.set(idea.sourceUrl, idea);
  }
  return byUrl;
}

async function createIdea(apiBase, row) {
  const response = await fetch(`${apiBase.replace(/\/$/, "")}/api/ideas`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      title: row.title,
      description: row.descriptionHtml,
      source: "facebook",
      status: "new",
      techTags: row.techTags,
      sourceUrl: row.url,
    }),
  });
  if (!response.ok) {
    throw new Error(`Failed to import ${row.url}: ${response.status} ${await response.text()}`);
  }
  return response.json();
}

function photoFilename(url, contentType) {
  const extFromType =
    contentType === "image/png"
      ? "png"
      : contentType === "image/webp"
        ? "webp"
        : contentType === "image/gif"
          ? "gif"
          : "jpg";
  try {
    const name = path.basename(new URL(url).pathname);
    return /\.[a-z0-9]{2,5}$/i.test(name) ? name : `thumbnail.${extFromType}`;
  } catch {
    return `thumbnail.${extFromType}`;
  }
}

async function uploadIdeaPhoto(apiBase, ideaId, thumbnailUrl) {
  if (!thumbnailUrl) return { uploaded: false, reason: "missingThumbnail" };

  const imageResponse = await fetch(thumbnailUrl);
  if (!imageResponse.ok) {
    return { uploaded: false, reason: `thumbnailFetch:${imageResponse.status}` };
  }

  const contentType =
    imageResponse.headers.get("content-type")?.split(";")[0]?.trim() || "image/jpeg";
  if (!contentType.startsWith("image/")) {
    return { uploaded: false, reason: `notImage:${contentType}` };
  }

  const blob = await imageResponse.blob();
  const form = new FormData();
  form.set("file", new File([blob], photoFilename(thumbnailUrl, contentType), { type: contentType }));

  const uploadResponse = await fetch(
    `${apiBase.replace(/\/$/, "")}/api/ideas/${encodeURIComponent(ideaId)}/photos`,
    {
      method: "POST",
      body: form,
    }
  );
  if (!uploadResponse.ok) {
    return { uploaded: false, reason: `photoUpload:${uploadResponse.status}` };
  }

  return { uploaded: true };
}

async function thumbnailUrlFor(row) {
  try {
    const wrapper = await readJson(cachePaths(row.type, row.normalizedUrl).response);
    const thumbnail = sanitizeForState(wrapper).response.thumbnail;
    return typeof thumbnail === "string" && thumbnail.startsWith("http") ? thumbnail : null;
  } catch {
    return null;
  }
}

function hasPhotos(idea) {
  return Array.isArray(idea?.photos) && idea.photos.length > 0;
}

async function main() {
  await loadEnv();
  const args = parseArgs();
  const apply = Boolean(args.apply);
  const apiBase = args["api-base"] ?? "http://localhost:3000";
  const skipExistingCheck = Boolean(args["skip-existing-check"]);
  const minConfidence = Number(args["min-confidence"] ?? 0.75);
  const limit = Number(args.limit ?? Number.POSITIVE_INFINITY);
  const photos = args.photos !== "false";

  const classifications = await readJsonl(path.join(CACHE_ROOT, "classified.jsonl"));
  const drafts = await readJsonl(path.join(CACHE_ROOT, "drafts.jsonl"));
  const byUrl = new Map(classifications.map((row) => [row.normalizedUrl, row]));
  const existingIdeas = skipExistingCheck
    ? new Map()
    : await fetchExistingIdeas(apiBase);

  const candidates = [];
  const duplicatePhotoBackfills = [];
  const skipped = {
    duplicate: 0,
    notAccepted: 0,
    missingClassification: 0,
  };

  for (const draft of drafts) {
    const classification = byUrl.get(draft.normalizedUrl);
    if (!classification) {
      skipped.missingClassification++;
      continue;
    }
    const hasTechnicalTag = hasImportableTechTag([
      classification.category,
      ...(classification.tags ?? []),
      ...(draft.techTags ?? []),
    ]);
    const accepted =
      classification.verdict === "import" &&
      classification.confidence >= minConfidence &&
      draft.techTags.length > 0 &&
      (classification.isTechRelated === true || hasTechnicalTag);
    if (!accepted) {
      skipped.notAccepted++;
      continue;
    }
    const thumbnailUrl = photos ? await thumbnailUrlFor(draft) : null;
    const row = { ...draft, thumbnailUrl, classification };
    const existingIdea = existingIdeas.get(draft.url) ?? existingIdeas.get(draft.normalizedUrl);
    if (existingIdea) {
      skipped.duplicate++;
      if (photos && apply && !hasPhotos(existingIdea)) {
        duplicatePhotoBackfills.push({ row, idea: existingIdea });
      }
      continue;
    }
    candidates.push(row);
  }

  const selected = candidates.slice(0, limit);
  const thumbnailCount = selected.filter((row) => row.thumbnailUrl).length;
  const preview = {
    generatedAt: new Date().toISOString(),
    apiBase,
    apply,
    minConfidence,
    photos,
    counts: {
      drafts: drafts.length,
      candidates: candidates.length,
      selected: selected.length,
      selectedWithThumbnail: thumbnailCount,
      duplicatePhotoBackfills: duplicatePhotoBackfills.length,
      skipped,
    },
    rows: selected,
  };
  await writeJson(path.join(CACHE_ROOT, "import-preview.json"), preview);

  if (!apply) {
    console.log(JSON.stringify(preview.counts, null, 2));
    console.log("Dry run only. Wrote data/facebook-import-cache/import-preview.json");
    return;
  }

  let imported = 0;
  const photoCounts = {
    uploaded: 0,
    backfilled: 0,
    skippedNoThumbnail: 0,
    failed: 0,
  };

  for (const row of selected) {
    const result = await createIdea(apiBase, row);
    const idea = result.idea ?? result;
    imported++;
    if (photos) {
      try {
        const photo = await uploadIdeaPhoto(apiBase, idea.id, row.thumbnailUrl);
        if (photo.uploaded) photoCounts.uploaded++;
        else if (photo.reason === "missingThumbnail") photoCounts.skippedNoThumbnail++;
        else photoCounts.failed++;
      } catch {
        photoCounts.failed++;
      }
    }
    console.log(`imported ${row.url}`);
  }

  if (photos) {
    for (const { row, idea } of duplicatePhotoBackfills) {
      try {
        const photo = await uploadIdeaPhoto(apiBase, idea.id, row.thumbnailUrl);
        if (photo.uploaded) photoCounts.backfilled++;
        else if (photo.reason === "missingThumbnail") photoCounts.skippedNoThumbnail++;
        else photoCounts.failed++;
      } catch {
        photoCounts.failed++;
      }
    }
  }

  console.log(JSON.stringify({ imported, ...preview.counts, photos: photoCounts }, null, 2));
}

await main();
