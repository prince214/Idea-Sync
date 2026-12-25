import { isGeminiConfigured } from "@/lib/cloudflare/bindings";
import { probeGeminiShareModel } from "@/lib/ai/gemini-probe";

/** Non-sensitive check: secret present + which Gemini model accepts requests. */
export async function GET(request: Request) {
  const configured = isGeminiConfigured();
  if (!configured) {
    return Response.json({ configured: false, ok: false });
  }

  const url = new URL(request.url);
  if (url.searchParams.get("probe") !== "1") {
    return Response.json({ configured: true });
  }

  const probe = await probeGeminiShareModel();
  return Response.json({
    configured: true,
    ok: probe.ok,
    model: probe.model,
    error: probe.error?.slice(0, 300),
  });
}