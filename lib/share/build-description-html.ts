function escapeHtml(s: string): string {
  return s
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

/** Build fallback description without repeating the same URL in text and as a link. */
export function buildShareDescriptionHtml(input: {
  text?: string | null;
  url?: string | null;
}): string {
  const text = input.text?.trim() ?? "";
  const url = input.url?.trim() ?? "";

  const parts: string[] = [];

  if (text && text !== url) {
    parts.push(`<p>${escapeHtml(text)}</p>`);
  }

  if (url) {
    const href = escapeHtml(url);
    const label = escapeHtml(url);
    parts.push(`<p><a href="${href}">${label}</a></p>`);
  }

  if (parts.length === 0) {
    parts.push("<p>Captured from Android share.</p>");
  }

  return parts.join("");
}