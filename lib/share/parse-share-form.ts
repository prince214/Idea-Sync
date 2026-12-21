export type ParsedShareForm = {
  title: string | null;
  text: string | null;
  url: string | null;
  image: File | null;
};

function readField(form: FormData, name: string): string | null {
  const value = form.get(name);
  if (typeof value !== "string") return null;
  const trimmed = value.trim();
  return trimmed || null;
}

function extractUrlFromText(text: string | null): string | null {
  if (!text) return null;
  const match = text.match(/https?:\/\/[^\s]+/i);
  return match ? match[0].replace(/[)\],.;]+$/, "") : null;
}

export function parseShareTargetForm(form: FormData): ParsedShareForm {
  let title = readField(form, "title");
  let text = readField(form, "text");
  let url = readField(form, "url");

  if (!url && text) {
    url = extractUrlFromText(text);
  }

  if (!text && title && /^https?:\/\//i.test(title)) {
    url = url ?? title;
    title = null;
  }

  let image: File | null = null;
  const fileField = form.get("files");
  if (fileField instanceof File && fileField.size > 0) {
    image = fileField;
  } else {
    for (const [key, value] of form.entries()) {
      if (key.startsWith("files") && value instanceof File && value.size > 0) {
        image = value;
        break;
      }
    }
  }

  return { title, text, url, image };
}

export function arrayBufferToBase64(buffer: ArrayBuffer): string {
  const bytes = new Uint8Array(buffer);
  let binary = "";
  const chunk = 0x8000;
  for (let i = 0; i < bytes.length; i += chunk) {
    binary += String.fromCharCode(...bytes.subarray(i, i + chunk));
  }
  return btoa(binary);
}