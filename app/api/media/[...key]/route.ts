import { getIdeaMediaBucket } from "@/lib/cloudflare/bindings";

type RouteContext = {
  params: Promise<{ key: string[] }>;
};

export async function GET(_request: Request, context: RouteContext) {
  try {
    const { key: segments } = await context.params;
    const key = segments.map((s) => decodeURIComponent(s)).join("/");
    if (!key || key.includes("..")) {
      return new Response("Bad request", { status: 400 });
    }

    const bucket = getIdeaMediaBucket();
    const object = await bucket.get(key);
    if (!object) {
      return new Response("Not found", { status: 404 });
    }

    const headers = new Headers();
    const contentType = object.httpMetadata?.contentType ?? "application/octet-stream";
    headers.set("Content-Type", contentType);
    headers.set("Cache-Control", "public, max-age=31536000, immutable");

    const body = await object.arrayBuffer();
    return new Response(body, { headers });
  } catch {
    return new Response("Storage unavailable", { status: 503 });
  }
}