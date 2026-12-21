import type { SourceTag } from "@/lib/types";
import { isSourceTag } from "@/lib/db/ideas";

export type ParsedIngestIdea = {
  title: string;
  descriptionHtml: string;
  source: SourceTag;
  techTags: string[];
  sourceUrl: string | null;
};

export function normalizeParsedIngestIdea(
  raw: unknown,
  fallback: ParsedIngestIdea
): ParsedIngestIdea {
  if (!raw || typeof raw !== "object") return fallback;
  const o = raw as Record<string, unknown>;

  const title =
    typeof o.title === "string" && o.title.trim()
      ? o.title.trim().slice(0, 200)
      : fallback.title;

  const descriptionHtml =
    typeof o.descriptionHtml === "string" && o.descriptionHtml.trim()
      ? o.descriptionHtml.trim()
      : fallback.descriptionHtml;

  let source = fallback.source;
  if (typeof o.source === "string" && isSourceTag(o.source)) {
    source = o.source;
  }

  const techTags = parseTechTags(o.techTags, fallback.techTags);

  let sourceUrl = fallback.sourceUrl;
  if (o.sourceUrl === null) sourceUrl = null;
  else if (typeof o.sourceUrl === "string" && o.sourceUrl.trim()) {
    sourceUrl = o.sourceUrl.trim();
  }

  return { title, descriptionHtml, source, techTags, sourceUrl };
}

function parseTechTags(value: unknown, fallback: string[]): string[] {
  if (!Array.isArray(value)) return fallback;
  const tags = value
    .filter((t): t is string => typeof t === "string")
    .map((t) => t.trim().replace(/^#/, ""))
    .filter(Boolean)
    .slice(0, 10);
  return tags.length > 0 ? tags : fallback;
}

export function extractJsonFromModelText(text: string): unknown {
  const trimmed = text.trim();
  const fence = /^```(?:json)?\s*([\s\S]*?)```$/i.exec(trimmed);
  const body = fence ? fence[1].trim() : trimmed;
  return JSON.parse(body) as unknown;
}
