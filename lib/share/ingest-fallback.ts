import { sourceLabel } from "@/lib/share/detect-source";
import type { ParsedIngestIdea } from "@/lib/ai/parsed-idea";
import type { SourceTag } from "@/lib/types";

function escapeHtml(s: string): string {
  return s
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

export function buildFallbackIngest(input: {
  title?: string | null;
  text?: string | null;
  url?: string | null;
  hasImage: boolean;
  source: SourceTag;
}): ParsedIngestIdea {
  const label = sourceLabel(input.source);
  const defaultTitle = input.hasImage
    ? "Shared screenshot idea"
    : input.url
      ? `Shared ${label} idea`
      : "Shared idea";

  const title =
    (input.title && !/^https?:\/\//i.test(input.title)
      ? input.title.trim()
      : null) ?? defaultTitle;

  const parts: string[] = [];
  if (input.text) parts.push(`<p>${escapeHtml(input.text)}</p>`);
  if (input.url) {
    parts.push(
      `<p><a href="${escapeHtml(input.url)}">${escapeHtml(input.url)}</a></p>`
    );
  }
  if (parts.length === 0) {
    parts.push("<p>Captured from Android share.</p>");
  }

  return {
    title: title.slice(0, 200),
    descriptionHtml: parts.join(""),
    source: input.source,
    techTags: [],
    sourceUrl: input.url ?? null,
  };
}