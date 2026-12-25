import type { ParsedShareForm } from "@/lib/share/parse-share-form";

export type EnrichedSharePayload = {
  caption: string | null;
  /** True when caption text or a screenshot gives the model something to read. */
  hasSubstantiveContent: boolean;
};

function stripUrls(s: string): string {
  return s
    .replace(/https?:\/\/\S+/gi, " ")
    .replace(/\s+/g, " ")
    .trim();
}

function isBareUrl(s: string): boolean {
  const t = s.trim();
  return /^https?:\/\/\S+$/i.test(t);
}

/** Pull post caption / description out of Android share title+text (not the link alone). */
export function enrichSharePayload(parsed: ParsedShareForm): EnrichedSharePayload {
  const chunks = new Set<string>();

  if (parsed.title && !isBareUrl(parsed.title)) {
    chunks.add(parsed.title.trim());
  }

  if (parsed.text) {
    if (!isBareUrl(parsed.text)) {
      const withoutUrls = stripUrls(parsed.text);
      if (withoutUrls.length > 0) {
        chunks.add(withoutUrls);
      } else if (!isBareUrl(parsed.text)) {
        chunks.add(parsed.text.trim());
      }
    } else {
      const withoutUrls = stripUrls(parsed.text);
      if (withoutUrls.length > 15) chunks.add(withoutUrls);
    }
  }

  const caption = chunks.size > 0 ? [...chunks].join("\n\n").trim() : null;
  const hasSubstantiveContent =
    Boolean(parsed.image) ||
    Boolean(caption && caption.length >= 20);

  return { caption, hasSubstantiveContent };
}