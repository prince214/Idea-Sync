import { NextResponse } from "next/server";
import { getIdeasDb, getIdeaMediaBucket } from "@/lib/cloudflare/bindings";
import { parseUpdateIdeaBody } from "@/lib/api/idea-payload";
import { deleteIdea, updateIdea } from "@/lib/db/ideas";

type RouteContext = {
  params: Promise<{ id: string }>;
};

export async function PATCH(request: Request, context: RouteContext) {
  try {
    const { id } = await context.params;
    const parsed = parseUpdateIdeaBody(await request.json());
    if (!parsed.ok) {
      return NextResponse.json({ error: parsed.error }, { status: 400 });
    }

    const db = getIdeasDb();
    const idea = await updateIdea(db, id, parsed.data);
    if (!idea) {
      return NextResponse.json({ error: "Idea not found" }, { status: 404 });
    }

    return NextResponse.json({ idea });
  } catch (error) {
    const message =
      error instanceof Error ? error.message : "Failed to update idea";
    return NextResponse.json({ error: message }, { status: 503 });
  }
}

export async function DELETE(_request: Request, context: RouteContext) {
  try {
    const { id } = await context.params;
    const db = getIdeasDb();
    const { removed, photoKeys } = await deleteIdea(db, id);
    if (!removed) {
      return NextResponse.json({ error: "Idea not found" }, { status: 404 });
    }
    const bucket = getIdeaMediaBucket();
    await Promise.all(photoKeys.map((key) => bucket.delete(key)));
    return NextResponse.json({ ok: true });
  } catch (error) {
    const message =
      error instanceof Error ? error.message : "Failed to delete idea";
    return NextResponse.json({ error: message }, { status: 503 });
  }
}