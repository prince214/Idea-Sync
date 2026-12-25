import type { ParsedShareForm } from "@/lib/share/parse-share-form";

function trim(s: string | null): string | null {
  if (!s) return null;
  const t = s.trim();
  return t || null;
}

/** Collapse Android share payloads where the same URL appears in both text and url. */
export function normalizeShareFields(parsed: ParsedShareForm): ParsedShareForm {
  let title = trim(parsed.title);
  let text = trim(parsed.text);
  const url = trim(parsed.url);

  if (text && url) {
    const textLines = text
      .split(/\r?\n/)
      .map((l) => l.trim())
      .filter(Boolean);
    const uniqueLines = [...new Set(textLines)];

    if (uniqueLines.length === 1 && uniqueLines[0] === url) {
      text = null;
    } else if (text === url) {
      text = null;
    } else if (uniqueLines.length > 1 && uniqueLines.every((l) => l === url)) {
      text = null;
    }
  }

  if (title && url && title === url) {
    title = null;
  }

  return { ...parsed, title, text, url, image: parsed.image };
}