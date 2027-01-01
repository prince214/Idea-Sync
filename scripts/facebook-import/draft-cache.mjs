#!/usr/bin/env node
import path from "node:path";
import {
  CACHE_ROOT,
  IDEASYNC_IMPORT_GOAL,
  SEED_TAGS,
  TECH_KEYWORD_TAGS,
  cachePaths,
  loadEnv,
  normalizeTag,
  parseArgs,
  readJson,
  readJsonl,
  sanitizeForState,
  appendJsonl,
  writeJsonl,
} from "./common.mjs";

const MODEL = "gemini-3.1-flash-lite";

function extractJson(text) {
  const trimmed = text.trim();
  try {
    return JSON.parse(trimmed);
  } catch {
    const match = trimmed.match(/\{[\s\S]*\}/);
    if (!match) throw new Error("No JSON object in Gemini response");
    return JSON.parse(match[0]);
  }
}

async function callGemini(prompt) {
  const url = `https://generativelanguage.googleapis.com/v1beta/models/${MODEL}:generateContent?key=${encodeURIComponent(process.env.GEMINI_API_KEY)}`;
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 90_000);
  const response = await fetch(url, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    signal: controller.signal,
    body: JSON.stringify({
      contents: [{ role: "user", parts: [{ text: prompt }] }],
      generationConfig: {
        temperature: 0.2,
        maxOutputTokens: 1200,
        responseMimeType: "application/json",
      },
    }),
  }).finally(() => clearTimeout(timeout));
  if (!response.ok) {
    throw new Error(`Gemini ${response.status}: ${(await response.text()).slice(0, 300)}`);
  }
  const data = await response.json();
  const text = data.candidates?.[0]?.content?.parts?.[0]?.text;
  if (!text) throw new Error("Gemini returned empty response");
  return extractJson(text);
}

function promptFor(wrapper, classification) {
  return `You create IdeaSync kanban cards from saved Facebook content.

${IDEASYNC_IMPORT_GOAL}

Return ONLY valid JSON:
{
  "title": "short actionable title",
  "descriptionHtml": "<p>2-4 sentence summary for a software engineer's idea backlog</p>",
  "techTags": ["0-6 lowercase kebab-case tags"]
}

Preferred seed tags:
${SEED_TAGS.join(", ")}

Technical keyword tags to keep when relevant:
${TECH_KEYWORD_TAGS.join(", ")}

Rules:
- Preserve useful seed tags from Jev when relevant: ${classification.tags.join(", ") || "none"}.
- You may add new lowercase kebab-case tags if strongly justified.
- Keep tags to 0-6.
- Do not invent product details not supported by the cached response.
- If the content is about creator workflows, AI, web apps, dev tools, system design, jobs, interviews, games, PC, stocks, travel, or websites, make that clear.

Jev classification:
${JSON.stringify(
  {
    verdict: classification.verdict,
    confidence: classification.confidence,
    category: classification.category,
    tags: classification.tags,
    evidence: classification.evidence,
  },
  null,
  2
)}

Cached source:
${JSON.stringify(sanitizeForState(wrapper), null, 2)}`;
}

async function main() {
  await loadEnv();
  const args = parseArgs();
  const includeReview = Boolean(args["include-review"]);
  const force = Boolean(args.force);
  const minConfidence = Number(args["min-confidence"] ?? 0.75);
  const limit = Number(args.limit ?? Number.POSITIVE_INFINITY);

  if (!process.env.GEMINI_API_KEY) {
    throw new Error("Set GEMINI_API_KEY in .dev.vars or environment.");
  }

  const classifications = await readJsonl(path.join(CACHE_ROOT, "classified.jsonl"));
  const outFile = path.join(CACHE_ROOT, "drafts.jsonl");
  const existing = await readJsonl(outFile);
  const forceReplaceUrls = new Set(
    classifications
      .filter(
        (classification) =>
          classification.verdict === "import" ||
          (includeReview && classification.verdict === "review")
      )
      .map((classification) => classification.normalizedUrl)
  );
  const retained = force
    ? existing.filter((row) => !forceReplaceUrls.has(row.normalizedUrl))
    : existing;
  const nextRows = [...retained];
  const seen = new Set(retained.map((row) => row.normalizedUrl));
  let drafted = 0;
  let skipped = 0;

  for (const classification of classifications) {
    const eligible =
      (classification.verdict === "import" && classification.confidence >= minConfidence) ||
      (includeReview && classification.verdict === "review");
    if (!eligible) continue;
    if (seen.has(classification.normalizedUrl)) {
      skipped++;
      continue;
    }
    if (drafted >= limit) break;

    const wrapper = await readJson(
      cachePaths(classification.type, classification.normalizedUrl).response
    );
    const draft = await callGemini(promptFor(wrapper, classification));
    const row = {
      url: classification.url,
      normalizedUrl: classification.normalizedUrl,
      type: classification.type,
      title: String(draft.title ?? "Saved Facebook idea").slice(0, 200),
      descriptionHtml: String(draft.descriptionHtml ?? "<p></p>"),
      techTags: Array.isArray(draft.techTags)
        ? draft.techTags
            .filter((tag) => typeof tag === "string" && tag.trim())
            .map(normalizeTag)
            .filter(Boolean)
            .slice(0, 6)
        : classification.tags,
      draftedAt: new Date().toISOString(),
    };
    nextRows.push(row);
    if (!force) await appendJsonl(outFile, row);
    drafted++;
    console.log(`drafted ${row.normalizedUrl}`);
  }

  if (force) await writeJsonl(outFile, nextRows);

  console.log(JSON.stringify({ drafted, skippedExisting: skipped }, null, 2));
}

await main();
