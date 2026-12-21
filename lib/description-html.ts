import type { IdeaTicket } from "@/lib/types";
import { getIngestionLead, getSummaryBullets } from "@/lib/idea-display";

function escapeHtml(text: string): string {
  return text
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

export function stripHtml(html: string): string {
  return html
    .replace(/<[^>]+>/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

export function isHtmlDescription(description: string): boolean {
  return /<\s*[a-z][\s\S]*>/i.test(description);
}

/** Plain text for Kanban card previews. */
export function descriptionPreview(description: string, max = 120): string {
  const text = isHtmlDescription(description)
    ? stripHtml(description)
    : description;
  if (text.length <= max) return text;
  return `${text.slice(0, max)}…`;
}

/** Initial rich-text HTML for the detail modal editor. */
export function descriptionToHtml(ticket: IdeaTicket): string {
  if (isHtmlDescription(ticket.description)) {
    return ticket.description;
  }

  const bullets = getSummaryBullets(ticket);
  if (bullets.length > 0) {
    const lead = escapeHtml(getIngestionLead(ticket));
    const items = bullets
      .map(
        (b) =>
          `<li><p><strong>${escapeHtml(b.title)}</strong>: ${escapeHtml(b.detail)}</p></li>`
      )
      .join("");
    return `<p>${lead}</p><ul>${items}</ul>`;
  }

  return `<p>${escapeHtml(ticket.description)}</p>`;
}