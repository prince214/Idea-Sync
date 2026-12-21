import type { IdeaTicket } from "@/lib/types";

async function readIdea(res: Response) {
  const data = (await res.json()) as { idea?: IdeaTicket; error?: string };
  if (!res.ok || !data.idea) {
    throw new Error(data.error ?? "Request failed");
  }
  return data.idea;
}

export async function uploadIdeaPhoto(
  ideaId: string,
  file: File
): Promise<IdeaTicket> {
  const form = new FormData();
  form.set("file", file);
  const res = await fetch(`/api/ideas/${encodeURIComponent(ideaId)}/photos`, {
    method: "POST",
    body: form,
  });
  return readIdea(res);
}

export async function removeIdeaPhoto(
  ideaId: string,
  key: string
): Promise<IdeaTicket> {
  const res = await fetch(`/api/ideas/${encodeURIComponent(ideaId)}/photos`, {
    method: "DELETE",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ key }),
  });
  return readIdea(res);
}

export function photoKeyFromUrl(url: string): string | null {
  const prefix = "/api/media/";
  if (!url.startsWith(prefix)) return null;
  return url
    .slice(prefix.length)
    .split("/")
    .map((s) => decodeURIComponent(s))
    .join("/");
}