import { NextResponse } from "next/server";
import { getIdeasDb, getIdeaMediaBucket } from "@/lib/cloudflare/bindings";
import { removeIdeaPhotoKey } from "@/lib/db/ideas";
import { uploadIdeaPhotoFile } from "@/lib/db/idea-media-server";
import { assertPhotoKeyForIdea } from "@/lib/idea-photos";

type RouteContext = {
  params: Promise<{ id: string }>;
};

export async function POST(request: Request, context: RouteContext) {
  try {
    const { id } = await context.params;
    const form = await request.formData();
    const file = form.get("file");

    if (!(file instanceof File)) {
      return NextResponse.json({ error: "Missing file" }, { status: 400 });
    }

    const db = getIdeasDb();
    const bucket = getIdeaMediaBucket();
    const idea = await uploadIdeaPhotoFile(db, bucket, id, file);

    return NextResponse.json({ idea });
  } catch (error) {
    const message =
      error instanceof Error ? error.message : "Failed to upload photo";
    const status = message.includes("allowed") || message.includes("MB") ? 400 : 503;
    return NextResponse.json({ error: message }, { status });
  }
}

export async function DELETE(request: Request, context: RouteContext) {
  try {
    const { id } = await context.params;
    const body = (await request.json()) as { key?: string };
    const key = typeof body.key === "string" ? body.key : "";
    if (!key) {
      return NextResponse.json({ error: "Missing photo key" }, { status: 400 });
    }

    assertPhotoKeyForIdea(id, key);

    const db = getIdeasDb();
    const bucket = getIdeaMediaBucket();
    const idea = await removeIdeaPhotoKey(db, id, key);
    if (!idea) {
      return NextResponse.json({ error: "Idea not found" }, { status: 404 });
    }

    await bucket.delete(key);

    return NextResponse.json({ idea });
  } catch (error) {
    const message =
      error instanceof Error ? error.message : "Failed to remove photo";
    const status = message.includes("Invalid") ? 400 : 503;
    return NextResponse.json({ error: message }, { status });
  }
}