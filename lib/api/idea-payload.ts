import type { IdeaStatus, SourceTag } from "@/lib/types";
import { isIdeaStatus, isSourceTag } from "@/lib/db/ideas";

export type CreateIdeaBody = {
  title: string;
  description?: string;
  source: SourceTag;
  status?: IdeaStatus;
  techTags?: string[];
  sourceUrl?: string | null;
};

export type UpdateIdeaBody = {
  title?: string;
  description?: string;
  source?: SourceTag;
  status?: IdeaStatus;
  techTags?: string[];
  sourceUrl?: string | null;
};

export function parseCreateIdeaBody(
  body: unknown
): { ok: true; data: CreateIdeaBody } | { ok: false; error: string } {
  if (!body || typeof body !== "object") {
    return { ok: false, error: "Invalid JSON body" };
  }
  const b = body as Record<string, unknown>;
  const title = typeof b.title === "string" ? b.title.trim() : "";
  if (!title) {
    return { ok: false, error: "Title is required" };
  }
  const source = typeof b.source === "string" ? b.source : "";
  if (!isSourceTag(source)) {
    return { ok: false, error: "Invalid source" };
  }
  const status =
    typeof b.status === "string" && isIdeaStatus(b.status) ? b.status : "new";
  const description =
    typeof b.description === "string" ? b.description : "<p></p>";
  const techTags = parseTechTags(b.techTags);
  const sourceUrl = parseOptionalUrl(b.sourceUrl);
  return {
    ok: true,
    data: { title, description, source, status, techTags, sourceUrl },
  };
}

export function parseUpdateIdeaBody(
  body: unknown
): { ok: true; data: UpdateIdeaBody } | { ok: false; error: string } {
  if (!body || typeof body !== "object") {
    return { ok: false, error: "Invalid JSON body" };
  }
  const b = body as Record<string, unknown>;
  const data: UpdateIdeaBody = {};

  if (b.title !== undefined) {
    if (typeof b.title !== "string" || !b.title.trim()) {
      return { ok: false, error: "Title cannot be empty" };
    }
    data.title = b.title.trim();
  }
  if (b.description !== undefined) {
    if (typeof b.description !== "string") {
      return { ok: false, error: "Invalid description" };
    }
    data.description = b.description;
  }
  if (b.source !== undefined) {
    if (typeof b.source !== "string" || !isSourceTag(b.source)) {
      return { ok: false, error: "Invalid source" };
    }
    data.source = b.source;
  }
  if (b.status !== undefined) {
    if (typeof b.status !== "string" || !isIdeaStatus(b.status)) {
      return { ok: false, error: "Invalid status" };
    }
    data.status = b.status;
  }
  if (b.techTags !== undefined) {
    data.techTags = parseTechTags(b.techTags);
  }
  if (b.sourceUrl !== undefined) {
    data.sourceUrl = parseOptionalUrl(b.sourceUrl);
  }

  if (Object.keys(data).length === 0) {
    return { ok: false, error: "No fields to update" };
  }

  return { ok: true, data };
}

function parseTechTags(value: unknown): string[] {
  if (!Array.isArray(value)) return [];
  return value
    .filter((t): t is string => typeof t === "string")
    .map((t) => t.trim().replace(/^#/, ""))
    .filter(Boolean)
    .slice(0, 20);
}

function parseOptionalUrl(value: unknown): string | null | undefined {
  if (value === null) return null;
  if (value === undefined) return undefined;
  if (typeof value !== "string") return undefined;
  const trimmed = value.trim();
  return trimmed || null;
}