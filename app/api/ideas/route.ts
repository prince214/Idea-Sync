import { NextResponse } from "next/server";
import { getIdeasDb } from "@/lib/cloudflare/bindings";
import { parseCreateIdeaBody } from "@/lib/api/idea-payload";
import { createIdea, listIdeas } from "@/lib/db/ideas";

export async function GET() {
  try {
    const db = getIdeasDb();
    const ideas = await listIdeas(db);
    return NextResponse.json({ ideas });
  } catch (error) {
    const message =
      error instanceof Error ? error.message : "Failed to load ideas";
    return NextResponse.json({ error: message }, { status: 503 });
  }
}

export async function POST(request: Request) {
  try {
    const parsed = parseCreateIdeaBody(await request.json());
    if (!parsed.ok) {
      return NextResponse.json({ error: parsed.error }, { status: 400 });
    }

    const db = getIdeasDb();
    const idea = await createIdea(db, {
      title: parsed.data.title,
      description: parsed.data.description ?? "<p></p>",
      source: parsed.data.source,
      status: parsed.data.status ?? "new",
      techTags: parsed.data.techTags ?? [],
      sourceUrl: parsed.data.sourceUrl,
    });

    return NextResponse.json({ idea }, { status: 201 });
  } catch (error) {
    const message =
      error instanceof Error ? error.message : "Failed to create idea";
    return NextResponse.json({ error: message }, { status: 503 });
  }
}