import { getGeminiApiKey } from "@/lib/cloudflare/bindings";
import { GEMINI_SHARE_MODELS } from "@/lib/ai/gemini-models";

const API_BASE =
  "https://generativelanguage.googleapis.com/v1beta/models";

/** Smoke-test the key and discover which model ID works (for diagnostics). */
export async function probeGeminiShareModel(): Promise<{
  ok: boolean;
  model?: string;
  error?: string;
}> {
  let apiKey: string;
  try {
    apiKey = getGeminiApiKey();
  } catch {
    return { ok: false, error: "GEMINI_API_KEY not set" };
  }

  const body = JSON.stringify({
    contents: [{ role: "user", parts: [{ text: "Reply with JSON: {\"ok\":true}" }] }],
    generationConfig: {
      temperature: 0,
      maxOutputTokens: 32,
      responseMimeType: "application/json",
    },
  });

  let lastError = "No models responded";
  for (const model of GEMINI_SHARE_MODELS) {
    const res = await fetch(
      `${API_BASE}/${model}:generateContent?key=${encodeURIComponent(apiKey)}`,
      {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body,
      }
    );
    if (res.ok) {
      return { ok: true, model };
    }
    const errText = await res.text();
    lastError = `${model}: ${res.status} ${errText.slice(0, 200)}`;
    const modelMissing =
      res.status === 404 ||
      (res.status === 400 && /not found|not supported/i.test(errText));
    if (!modelMissing) {
      return { ok: false, error: lastError };
    }
  }

  return { ok: false, error: lastError };
}