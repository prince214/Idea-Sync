import type { IdeaTicket, SourceTag } from "@/lib/types";

export type SummaryBullet = { title: string; detail: string };

export { legacyTicketCodeFromId as formatIdeaCode } from "@/lib/ticket-code";

const SOURCE_PLACEHOLDER_URL: Record<SourceTag, string> = {
  youtube: "https://youtube.com/watch?v=ai-video-extractor",
  instagram: "https://instagram.com/reel/example",
  github: "https://github.com/example/repo",
  facebook: "https://facebook.com/reel/example",
  linkedin: "https://www.linkedin.com/posts/example",
  other: "https://example.com/capture",
};

export function getSourceUrl(ticket: IdeaTicket): string {
  return ticket.sourceUrl ?? SOURCE_PLACEHOLDER_URL[ticket.source];
}

export function getSourceHostname(ticket: IdeaTicket): string {
  try {
    return new URL(getSourceUrl(ticket)).host.replace(/^www\./, "");
  } catch {
    return "link";
  }
}

const RICH_SUMMARIES: Record<string, SummaryBullet[]> = {
  "new-1": [
    {
      title: "Audio Extraction & Speech-to-Text",
      detail:
        "Use Whisper to transcribe talking-head or voiceover segments from saved YouTube captures.",
    },
    {
      title: "Computer Vision & Heuristics",
      detail:
        "OpenCV-style scene cuts to propose clip boundaries before manual refine.",
    },
    {
      title: "FFmpeg Automated Splicing",
      detail:
        "Python worker pipeline exports shorts with burned-in subtitles.",
    },
    {
      title: "Next.js Preview UI",
      detail:
        "Dashboard tool to review clips, edit captions, and push to project backlog.",
    },
  ],
};

export function getSummaryBullets(ticket: IdeaTicket): SummaryBullet[] {
  if (ticket.summaryBullets?.length) {
    return ticket.summaryBullets;
  }
  if (RICH_SUMMARIES[ticket.id]) {
    return RICH_SUMMARIES[ticket.id];
  }
  return ticket.techTags.slice(0, 4).map((tag) => ({
    title: tag,
    detail: `Captured for implementation — tagged #${tag} from ${ticket.source}.`,
  }));
}

export function getIngestionLead(ticket: IdeaTicket): string {
  const from = ticket.source === "other" ? "a saved capture" : ticket.source;
  return `Auto-ingested from ${from} — ${ticket.description}`;
}