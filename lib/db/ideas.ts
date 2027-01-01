import { parsePhotoKeysJson } from "@/lib/idea-photos";
import { mediaUrlFromKey } from "@/lib/media-url";
import { DEFAULT_THUMBNAIL } from "@/lib/source-styles";
import {
  allocateNextTicketCode,
  legacyTicketCodeFromId,
} from "@/lib/ticket-code";
import type { IdeaStatus, IdeaTicket, SourceTag } from "@/lib/types";

export type IdeaRow = {
  id: string;
  status: IdeaStatus;
  title: string;
  description: string;
  source: SourceTag;
  tech_tags: string;
  thumbnail_key: string | null;
  created_at: string;
  updated_at: string | null;
  progress_label: string | null;
  source_url: string | null;
  photo_keys: string;
  ticket_code: string | null;
};

const SOURCE_TAGS = new Set<SourceTag>([
  "youtube",
  "instagram",
  "github",
  "facebook",
  "linkedin",
  "other",
]);

const STATUSES = new Set<IdeaStatus>([
  "new",
  "refined",
  "in_progress",
  "done",
]);

const SELECT_FIELDS = `id, ticket_code, status, title, description, source, tech_tags, thumbnail_key, created_at, updated_at, progress_label, source_url, photo_keys`;

function nowIso(): string {
  return new Date().toISOString();
}

export function thumbnailPath(
  thumbnailKey: string | null,
  source: SourceTag
): string {
  if (thumbnailKey) {
    return mediaUrlFromKey(thumbnailKey);
  }
  return DEFAULT_THUMBNAIL[source];
}

function resolvePhotoKeys(row: IdeaRow): string[] {
  const fromColumn = parsePhotoKeysJson(row.photo_keys);
  if (fromColumn.length > 0) return fromColumn;
  if (row.thumbnail_key) return [row.thumbnail_key];
  return [];
}

export function mapRowToTicket(row: IdeaRow): IdeaTicket {
  let techTags: string[] = [];
  try {
    const parsed = JSON.parse(row.tech_tags) as unknown;
    if (Array.isArray(parsed)) {
      techTags = parsed.filter((t): t is string => typeof t === "string");
    }
  } catch {
    techTags = [];
  }

  const photoKeys = resolvePhotoKeys(row);
  const thumbKey = photoKeys[0] ?? row.thumbnail_key;

  return {
    id: row.id,
    ticketCode: row.ticket_code ?? legacyTicketCodeFromId(row.id),
    status: row.status,
    title: row.title,
    description: row.description,
    source: row.source,
    techTags,
    thumbnail: thumbnailPath(thumbKey, row.source),
    photos: photoKeys.map(mediaUrlFromKey),
    createdAt: row.created_at,
    updatedAt: row.updated_at ?? row.created_at,
    progressLabel: row.progress_label ?? undefined,
    sourceUrl: row.source_url ?? undefined,
  };
}

async function persistPhotoKeys(
  db: { prepare: D1Database["prepare"] },
  id: string,
  keys: string[]
): Promise<void> {
  const thumbnailKey = keys[0] ?? null;
  await db
    .prepare(
      `UPDATE ideas SET photo_keys = ?, thumbnail_key = ?, updated_at = ? WHERE id = ?`
    )
    .bind(JSON.stringify(keys), thumbnailKey, nowIso(), id)
    .run();
}

export async function appendIdeaPhotoKey(
  db: { prepare: D1Database["prepare"] },
  id: string,
  key: string
): Promise<IdeaTicket | null> {
  const row = await db
    .prepare(`SELECT ${SELECT_FIELDS} FROM ideas WHERE id = ?`)
    .bind(id)
    .first<IdeaRow>();
  if (!row) return null;

  const keys = [...resolvePhotoKeys(row), key];
  await persistPhotoKeys(db, id, keys);
  return fetchIdeaById(db, id);
}

export async function removeIdeaPhotoKey(
  db: { prepare: D1Database["prepare"] },
  id: string,
  key: string
): Promise<IdeaTicket | null> {
  const row = await db
    .prepare(`SELECT ${SELECT_FIELDS} FROM ideas WHERE id = ?`)
    .bind(id)
    .first<IdeaRow>();
  if (!row) return null;

  const keys = resolvePhotoKeys(row).filter((k) => k !== key);
  await persistPhotoKeys(db, id, keys);
  return fetchIdeaById(db, id);
}

export async function listIdeaPhotoKeys(
  db: { prepare: D1Database["prepare"] },
  id: string
): Promise<string[]> {
  const row = await db
    .prepare(`SELECT photo_keys, thumbnail_key FROM ideas WHERE id = ?`)
    .bind(id)
    .first<{ photo_keys: string; thumbnail_key: string | null }>();
  if (!row) return [];
  return resolvePhotoKeys(row as IdeaRow);
}

async function fetchIdeaById(
  db: { prepare: D1Database["prepare"] },
  id: string
): Promise<IdeaTicket | null> {
  const row = await db
    .prepare(`SELECT ${SELECT_FIELDS} FROM ideas WHERE id = ?`)
    .bind(id)
    .first<IdeaRow>();
  return row ? mapRowToTicket(row) : null;
}

export async function listIdeas(db: {
  prepare: D1Database["prepare"];
}): Promise<IdeaTicket[]> {
  const result = await db
    .prepare(`SELECT ${SELECT_FIELDS} FROM ideas ORDER BY created_at DESC`)
    .all<IdeaRow>();

  return (result.results ?? []).map(mapRowToTicket);
}

export type CreateIdeaInput = {
  title: string;
  description: string;
  source: SourceTag;
  status: IdeaStatus;
  techTags: string[];
  sourceUrl?: string | null;
};

export async function createIdea(
  db: { prepare: D1Database["prepare"] },
  input: CreateIdeaInput
): Promise<IdeaTicket> {
  const id = `idea-${crypto.randomUUID().slice(0, 8)}`;
  const ticketCode = await allocateNextTicketCode(db);
  const createdAt = new Date().toISOString();

  await db
    .prepare(
      `INSERT INTO ideas (id, ticket_code, status, title, description, source, tech_tags, thumbnail_key, created_at, updated_at, progress_label, source_url)
       VALUES (?, ?, ?, ?, ?, ?, ?, NULL, ?, ?, NULL, ?)`
    )
    .bind(
      id,
      ticketCode,
      input.status,
      input.title,
      input.description,
      input.source,
      JSON.stringify(input.techTags),
      createdAt,
      createdAt,
      input.sourceUrl ?? null
    )
    .run();

  const ticket = await fetchIdeaById(db, id);
  if (!ticket) throw new Error("Failed to load created idea");
  return ticket;
}

export type UpdateIdeaInput = {
  title?: string;
  description?: string;
  source?: SourceTag;
  status?: IdeaStatus;
  techTags?: string[];
  sourceUrl?: string | null;
};

export async function updateIdea(
  db: { prepare: D1Database["prepare"] },
  id: string,
  input: UpdateIdeaInput
): Promise<IdeaTicket | null> {
  const existing = await fetchIdeaById(db, id);
  if (!existing) return null;

  const next = {
    title: input.title ?? existing.title,
    description: input.description ?? existing.description,
    source: input.source ?? existing.source,
    status: input.status ?? existing.status,
    techTags: input.techTags ?? existing.techTags,
    sourceUrl:
      input.sourceUrl !== undefined ? input.sourceUrl : existing.sourceUrl ?? null,
  };

  if (input.status && !STATUSES.has(input.status)) {
    throw new Error("Invalid status");
  }
  if (input.source && !SOURCE_TAGS.has(input.source)) {
    throw new Error("Invalid source");
  }

  const updatedAt = nowIso();
  await db
    .prepare(
      `UPDATE ideas SET status = ?, title = ?, description = ?, source = ?, tech_tags = ?, source_url = ?, updated_at = ? WHERE id = ?`
    )
    .bind(
      next.status,
      next.title,
      next.description,
      next.source,
      JSON.stringify(next.techTags),
      next.sourceUrl,
      updatedAt,
      id
    )
    .run();

  return fetchIdeaById(db, id);
}

export async function updateIdeaStatus(
  db: { prepare: D1Database["prepare"] },
  id: string,
  status: IdeaStatus
): Promise<IdeaTicket | null> {
  return updateIdea(db, id, { status });
}

export async function deleteIdea(
  db: { prepare: D1Database["prepare"] },
  id: string
): Promise<{ removed: boolean; photoKeys: string[] }> {
  const photoKeys = await listIdeaPhotoKeys(db, id);
  const result = await db
    .prepare("DELETE FROM ideas WHERE id = ?")
    .bind(id)
    .run();
  return {
    removed: (result.meta.changes ?? 0) > 0,
    photoKeys,
  };
}

export function isSourceTag(value: string): value is SourceTag {
  return SOURCE_TAGS.has(value as SourceTag);
}

export function isIdeaStatus(value: string): value is IdeaStatus {
  return STATUSES.has(value as IdeaStatus);
}