import type { ShareIngestContext } from "@/lib/ai/gemini";

export function buildGeminiShareParts(
  context: ShareIngestContext & {
    caption: string | null;
    hasSubstantiveContent: boolean;
  }
): Array<Record<string, unknown>> {
  const system = `You are the Idea Ingestion Engine for "IdeaSync", a software engineer's personal Kanban board. Your job is to analyze raw inputs shared from a phone—such as YouTube links, Instagram Reels, Facebook posts, LinkedIn posts, GitHub repositories, or mobile screenshots—and convert them into structured, actionable technical project tickets.

Return ONLY valid JSON (no markdown):
{
  "title": "string",
  "descriptionHtml": "<p>...</p> optional <ul><li>",
  "source": "youtube|instagram|github|facebook|linkedin|other",
  "techTags": ["tag1"],
  "sourceUrl": "url or null"
}

CRITICAL RULES:
1. Title and description must describe the ACTUAL product, repo, or project mentioned in the caption or visible in the screenshot (e.g. "Mazat", "LivLiv Player") — use their headline/tagline when present.
2. Do NOT invent a different product idea (no generic "AI short-form video editor", "reel clipping tool", or "build a competing social app") unless the post explicitly asks you to build that.
3. If a screenshot is attached, read ALL visible text (caption, username, hashtags, links) and base the card on that.
4. If shared text/caption is provided, summarize it faithfully in 2–4 sentences for descriptionHtml. Mention open-source repo links, tech stack, and use cases from the caption.
5. If verified provider metadata is supplied, treat it as trusted source material and summarize the named project/video rather than guessing from the URL.
6. techTags: 0–6 lowercase tags from the post (e.g. gamedev, unity, open-source, anime).
7. sourceUrl: the original shared link when provided.
8. If the ONLY input is a bare social URL with NO caption text, provider metadata, or screenshot, return:
   title: "Open link to add details"
   descriptionHtml: "<p>Only a link was shared; Instagram did not include the caption. Re-share with a screenshot of the post or paste the caption.</p>"
   Do NOT guess the content.`;

  const userLines = [
    `Platform hint: ${context.detectedSource}`,
    context.url ? `Link: ${context.url}` : null,
    context.caption
      ? `Post caption / shared text (primary source — use this):\n${context.caption}`
      : context.title || context.text
        ? `Shared title/text:\n${[context.title, context.text].filter(Boolean).join("\n")}`
        : "No caption text was included in the share payload.",
    context.urlMetadata
      ? `Verified provider metadata (trusted source):\n${JSON.stringify(context.urlMetadata)}`
      : null,
    context.image
      ? "A screenshot is attached below — OCR the caption and product name from it."
      : null,
    !context.hasSubstantiveContent
      ? "WARNING: No caption, provider metadata, or image — do not hallucinate; use rule 8."
      : null,
  ]
    .filter(Boolean)
    .join("\n\n");

  const parts: Array<Record<string, unknown>> = [
    { text: `${system}\n\n---\n${userLines}` },
  ];

  if (context.image) {
    parts.push({
      text: "Screenshot of the shared post (read caption, product name, and links from this image):",
    });
    parts.push({
      inlineData: {
        mimeType: context.image.mimeType,
        data: context.image.dataBase64,
      },
    });
  }

  return parts;
}