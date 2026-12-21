import { getGeminiApiKey } from "@/lib/cloudflare/bindings";
import {
  extractJsonFromModelText,
  normalizeParsedIngestIdea,
  type ParsedIngestIdea,
} from "@/lib/ai/parsed-idea";
import type { SourceTag } from "@/lib/types";

const MODEL = "gemini-2.0-flash";
const API_BASE =
  "https://generativelanguage.googleapis.com/v1beta/models";

export type ShareIngestContext = {
  title?: string | null;
  text?: string | null;
  url?: string | null;
  image?: { mimeType: string; dataBase64: string } | null;
  detectedSource: SourceTag;
};

export async function parseShareWithGemini(
  context: ShareIngestContext,
  fallback: ParsedIngestIdea
): Promise<ParsedIngestIdea> {
  const apiKey = getGeminiApiKey();

  const system = `You turn shared social posts, URLs, text snippets, or screenshots into software project idea cards for a developer Kanban app.
Return ONLY valid JSON (no markdown) with this shape:
{
  "title": "short catchy project title",
  "descriptionHtml": "<p>...</p> with 1-3 short paragraphs or bullet list using <ul><li>",
  "source": "youtube|instagram|github|facebook|other",
  "techTags": ["tag1","tag2"],
  "sourceUrl": "original url string or null"
}
Rules:
- descriptionHtml is concise and actionable (what to build, why it is interesting).
- techTags: 0-6 lowercase tags without # (frameworks, APIs, domains).
- source must match where the content came from when obvious.
- If input is a screenshot with no URL, infer the idea from the image and set source to "other" unless branding is visible.`;

  const userLines = [
    `Detected source hint: ${context.detectedSource}`,
    context.url ? `Shared URL: ${context.url}` : null,
    context.title ? `Shared title: ${context.title}` : null,
    context.text ? `Shared text: ${context.text}` : null,
    context.image ? "An image/screenshot is attached." : null,
  ]
    .filter(Boolean)
    .join("\n");

  const parts: Array<Record<string, unknown>> = [
    { text: `${system}\n\n---\n${userLines}` },
  ];

  if (context.image) {
    parts.push({
      inlineData: {
        mimeType: context.image.mimeType,
        data: context.image.dataBase64,
      },
    });
  }

  const url = `${API_BASE}/${MODEL}:generateContent?key=${encodeURIComponent(apiKey)}`;
  const res = await fetch(url, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      contents: [{ role: "user", parts }],
      generationConfig: {
        temperature: 0.4,
        maxOutputTokens: 1024,
        responseMimeType: "application/json",
      },
    }),
  });

  if (!res.ok) {
    const errText = await res.text();
    throw new Error(`Gemini request failed: ${res.status} ${errText.slice(0, 200)}`);
  }

  const data = (await res.json()) as {
    candidates?: Array<{
      content?: { parts?: Array<{ text?: string }> };
    }>;
  };

  const text = data.candidates?.[0]?.content?.parts?.[0]?.text;
  if (!text) {
    throw new Error("Gemini returned no content");
  }

  try {
    const json = extractJsonFromModelText(text);
    return normalizeParsedIngestIdea(json, fallback);
  } catch {
    throw new Error("Gemini returned invalid JSON");
  }
}