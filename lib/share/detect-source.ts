import type { SourceTag } from "@/lib/types";

export function detectSourceFromUrl(url: string | null | undefined): SourceTag {
  if (!url?.trim()) return "other";
  try {
    const host = new URL(url).hostname.toLowerCase();
    if (host.includes("youtube.com") || host === "youtu.be") return "youtube";
    if (host.includes("instagram.com")) return "instagram";
    if (host.includes("facebook.com") || host.includes("fb.watch"))
      return "facebook";
    if (host.includes("linkedin.com") || host === "lnkd.in") return "linkedin";
    if (host.includes("github.com")) return "github";
    return "other";
  } catch {
    return "other";
  }
}

export function sourceLabel(source: SourceTag): string {
  switch (source) {
    case "youtube":
      return "YouTube";
    case "instagram":
      return "Instagram";
    case "facebook":
      return "Facebook";
    case "linkedin":
      return "LinkedIn";
    case "github":
      return "GitHub";
    default:
      return "link";
  }
}