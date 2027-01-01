import { sourceLabel } from "@/lib/share/detect-source";
import { buildShareDescriptionHtml } from "@/lib/share/build-description-html";
import type { ParsedIngestIdea } from "@/lib/ai/parsed-idea";
import type { SourceTag } from "@/lib/types";

export function buildFallbackIngest(input: {
  title?: string | null;
  text?: string | null;
  url?: string | null;
  hasImage: boolean;
  source: SourceTag;
}): ParsedIngestIdea {
  const label = sourceLabel(input.source);
  if (
    input.url &&
    !input.text &&
    !input.hasImage &&
    (input.source === "instagram" ||
      input.source === "facebook" ||
      input.source === "linkedin")
  ) {
    return {
      title: "Open link to add details",
      descriptionHtml: `<p>Only a link was shared; ${label} did not include the caption. Re-share with a screenshot of the post or paste the caption.</p>`,
      source: input.source,
      techTags: [],
      sourceUrl: input.url,
    };
  }

  const defaultTitle = input.hasImage
    ? "Shared screenshot idea"
    : input.url
      ? `Shared ${label} idea`
      : "Shared idea";

  const title =
    (input.title && !/^https?:\/\//i.test(input.title)
      ? input.title.trim()
      : null) ?? defaultTitle;

  return {
    title: title.slice(0, 200),
    descriptionHtml: buildShareDescriptionHtml({
      text: input.text,
      url: input.url,
    }),
    source: input.source,
    techTags: [],
    sourceUrl: input.url ?? null,
  };
}