import { getGeminiApiKey } from "@/lib/cloudflare/bindings";
import {
  extractJsonFromModelText,
  normalizeParsedIngestIdea,
  type ParsedIngestIdea,
} from "@/lib/ai/parsed-idea";
import { buildGeminiShareParts } from "@/lib/ai/gemini-share-prompt";
import { isLikelyUrlOnlyHallucination } from "@/lib/ai/validate-ingest-response";
import {
  isRetryableStatus,
  sleep,
} from "@/lib/ai/gemini-request";
import type { UrlMetadata } from "@/lib/share/fetch-url-metadata";
import type { SourceTag } from "@/lib/types";

import { GEMINI_SHARE_MODELS } from "@/lib/ai/gemini-models";

const API_BASE =
  "https://generativelanguage.googleapis.com/v1beta/models";

const MAX_ATTEMPTS_PER_MODEL = 3;

export type ShareIngestContext = {
  title?: string | null;
  text?: string | null;
  url?: string | null;
  caption?: string | null;
  urlMetadata?: UrlMetadata | null;
  hasSubstantiveContent?: boolean;
  image?: { mimeType: string; dataBase64: string } | null;
  detectedSource: SourceTag;
};

async function generateOnce(
  apiKey: string,
  model: string,
  parts: Array<Record<string, unknown>>
): Promise<Response> {
  const url = `${API_BASE}/${model}:generateContent?key=${encodeURIComponent(apiKey)}`;
  return fetch(url, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      contents: [{ role: "user", parts }],
      generationConfig: {
        temperature: 0.2,
        maxOutputTokens: 1024,
        responseMimeType: "application/json",
      },
    }),
  });
}

export async function parseShareWithGemini(
  context: ShareIngestContext,
  fallback: ParsedIngestIdea
): Promise<ParsedIngestIdea> {
  const apiKey = getGeminiApiKey();

  const hasSubstantiveContent = context.hasSubstantiveContent ?? false;
  const parts = buildGeminiShareParts({
    ...context,
    caption: context.caption ?? null,
    hasSubstantiveContent,
  });

  let lastError = "Gemini request failed";
  for (const model of GEMINI_SHARE_MODELS) {
    for (let attempt = 1; attempt <= MAX_ATTEMPTS_PER_MODEL; attempt++) {
      const res = await generateOnce(apiKey, model, parts);

      if (!res.ok) {
        const errText = await res.text();
        lastError = `Gemini ${model}: ${res.status} ${errText.slice(0, 160)}`;
        const modelMissing =
          res.status === 404 ||
          (res.status === 400 && /not found|not supported/i.test(errText));
        if (modelMissing) break;
        if (isRetryableStatus(res.status) && attempt < MAX_ATTEMPTS_PER_MODEL) {
          await sleep(400 * attempt);
          continue;
        }
        throw new Error(lastError);
      }

      const data = (await res.json()) as {
        candidates?: Array<{
          content?: { parts?: Array<{ text?: string }> };
        }>;
      };

      const text = data.candidates?.[0]?.content?.parts?.[0]?.text;
      if (!text) {
        lastError = `Gemini ${model}: empty response`;
        break;
      }

      try {
        const json = extractJsonFromModelText(text);
        const normalized = normalizeParsedIngestIdea(json, fallback);
        if (
          isLikelyUrlOnlyHallucination(normalized, {
            hasSubstantiveContent,
            hasProviderMetadata: Boolean(context.urlMetadata?.description),
          })
        ) {
          throw new Error("Gemini returned generic content without caption evidence");
        }
        return normalized;
      } catch (error) {
        if (
          error instanceof Error &&
          error.message.includes("generic content")
        ) {
          throw error;
        }
        lastError = `Gemini ${model}: invalid JSON`;
        break;
      }
    }
  }

  throw new Error(lastError);
}