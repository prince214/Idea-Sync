import { getGitHubToken } from "@/lib/cloudflare/bindings";
import {
  fetchFacebookViaSocialApis,
  fetchInstagramViaSocialApis,
} from "@/lib/share/socialapis";
import type { UrlMetadata } from "@/lib/share/url-metadata";
import type { SourceTag } from "@/lib/types";

export type { UrlMetadata } from "@/lib/share/url-metadata";

const EMPTY: UrlMetadata = {
  title: null,
  description: null,
  author: null,
  tags: [],
};

async function fetchWithTimeout(
  url: string,
  init?: RequestInit
): Promise<Response> {
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 6_000);
  try {
    return await fetch(url, {
      ...init,
      signal: controller.signal,
    });
  } finally {
    clearTimeout(timeout);
  }
}

function parseGitHubRepo(url: string): { owner: string; repo: string } | null {
  try {
    const parsed = new URL(url);
    const host = parsed.hostname.toLowerCase();
    if (host !== "github.com" && host !== "www.github.com") return null;
    const [owner, repoWithSuffix] = parsed.pathname.split("/").filter(Boolean);
    if (!owner || !repoWithSuffix) return null;
    const repo = repoWithSuffix.replace(/\.git$/i, "");
    if (!/^[\w.-]+$/.test(owner) || !/^[\w.-]+$/.test(repo)) return null;
    return { owner, repo };
  } catch {
    return null;
  }
}

function decodeHtml(s: string): string {
  return s
    .replace(/&amp;/g, "&")
    .replace(/&quot;/g, "\"")
    .replace(/&#39;/g, "'")
    .replace(/&#x27;/g, "'")
    .replace(/&#x2F;/g, "/")
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">");
}

function metaContent(html: string, property: string): string | null {
  const escaped = property.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
  const patterns = [
    new RegExp(
      `<meta[^>]+property=["']${escaped}["'][^>]+content=["']([^"']*)["'][^>]*>`,
      "i"
    ),
    new RegExp(
      `<meta[^>]+content=["']([^"']*)["'][^>]+property=["']${escaped}["'][^>]*>`,
      "i"
    ),
    new RegExp(
      `<meta[^>]+name=["']${escaped}["'][^>]+content=["']([^"']*)["'][^>]*>`,
      "i"
    ),
  ];
  for (const pattern of patterns) {
    const match = pattern.exec(html);
    if (match?.[1]) return decodeHtml(match[1].trim());
  }
  return null;
}

async function fetchGitHubHtmlMetadata(
  url: string,
  repo: { owner: string; repo: string }
): Promise<UrlMetadata> {
  const response = await fetchWithTimeout(
    `https://github.com/${encodeURIComponent(repo.owner)}/${encodeURIComponent(repo.repo)}`,
    {
      headers: {
        Accept: "text/html",
        "User-Agent": "IdeaSync",
      },
    }
  );
  if (!response.ok) return EMPTY;

  const html = await response.text();
  const title = metaContent(html, "og:title") ?? `${repo.owner}/${repo.repo}`;
  const description =
    metaContent(html, "og:description") ??
    metaContent(html, "description");

  return {
    title: title.replace(/\s*·\s*GitHub\s*$/i, "").trim(),
    description,
    author: repo.owner,
    tags: ["github"],
  };
}

async function fetchGitHubMetadata(url: string): Promise<UrlMetadata> {
  const repo = parseGitHubRepo(url);
  if (!repo) return EMPTY;

  const token = getGitHubToken();
  const headers: Record<string, string> = {
    Accept: "application/vnd.github+json",
    "User-Agent": "IdeaSync",
    "X-GitHub-Api-Version": "2022-11-28",
  };
  if (token) headers.Authorization = `Bearer ${token}`;
  const apiUrl = `https://api.github.com/repos/${encodeURIComponent(repo.owner)}/${encodeURIComponent(repo.repo)}`;
  let response: Response;
  try {
    response = await fetchWithTimeout(apiUrl, { headers });
  } catch {
    return fetchGitHubHtmlMetadata(url, repo);
  }
  if (!response.ok) return fetchGitHubHtmlMetadata(url, repo);

  const data = (await response.json()) as {
    full_name?: string;
    description?: string | null;
    homepage?: string | null;
    language?: string | null;
    topics?: string[];
    owner?: { login?: string };
    default_branch?: string;
  };

  let readme = "";
  try {
    const readmeResponse = await fetchWithTimeout(`${apiUrl}/readme`, {
      headers: {
        ...headers,
        Accept: "application/vnd.github.raw+json",
      },
    });
    if (readmeResponse.ok) {
      readme = (await readmeResponse.text()).slice(0, 4_000);
    }
  } catch {
    // Repository metadata is still useful when README retrieval times out.
  }

  const details = [
    data.description,
    data.homepage ? `Homepage: ${data.homepage}` : null,
    data.language ? `Primary language: ${data.language}` : null,
    readme ? `README excerpt:\n${readme}` : null,
  ]
    .filter(Boolean)
    .join("\n\n");

  return {
    title: data.full_name ?? `${repo.owner}/${repo.repo}`,
    description: details || null,
    author: data.owner?.login ?? repo.owner,
    tags: [
      ...(data.topics ?? []),
      ...(data.language ? [data.language.toLowerCase()] : []),
    ].slice(0, 10),
  };
}

const BROWSER_HTML_HEADERS: Record<string, string> = {
  Accept: "text/html,application/xhtml+xml",
  "Accept-Language": "en-US,en;q=0.9",
  "User-Agent":
    "Mozilla/5.0 (compatible; IdeaSync/1.0; +https://github.com/)",
};

async function fetchOpenGraphFromHtml(url: string): Promise<UrlMetadata> {
  const response = await fetchWithTimeout(url, {
    headers: BROWSER_HTML_HEADERS,
    redirect: "follow",
  });
  if (!response.ok) return EMPTY;

  const html = await response.text();
  const title =
    metaContent(html, "og:title") ??
    metaContent(html, "twitter:title") ??
    metaContent(html, "title");
  const description =
    metaContent(html, "og:description") ??
    metaContent(html, "twitter:description") ??
    metaContent(html, "description");
  const imageUrl =
    metaContent(html, "og:image") ??
    metaContent(html, "twitter:image") ??
    null;

  if (!title?.trim() && !description?.trim() && !imageUrl) return EMPTY;

  return {
    title: title?.trim() || null,
    description: description?.trim() || null,
    author: null,
    tags: [],
    imageUrl: imageUrl?.trim() || null,
  };
}

async function fetchLinkedInMetadata(url: string): Promise<UrlMetadata> {
  const og = await fetchOpenGraphFromHtml(url);
  if (
    !og.title?.trim() &&
    !og.description?.trim() &&
    !og.imageUrl
  ) {
    return EMPTY;
  }

  return {
    title: og.title ?? "LinkedIn post",
    description: og.description,
    author: og.author,
    tags: ["linkedin"],
    imageUrl: og.imageUrl,
  };
}

async function fetchYouTubeMetadata(url: string): Promise<UrlMetadata> {
  const endpoint = new URL("https://www.youtube.com/oembed");
  endpoint.searchParams.set("url", url);
  endpoint.searchParams.set("format", "json");

  const response = await fetchWithTimeout(endpoint.toString());
  if (!response.ok) return EMPTY;

  const data = (await response.json()) as {
    title?: string;
    author_name?: string;
    provider_name?: string;
  };
  return {
    title: data.title?.trim() || null,
    description: data.title
      ? `YouTube video by ${data.author_name ?? "unknown creator"}: ${data.title}`
      : null,
    author: data.author_name?.trim() || null,
    tags: ["youtube"],
  };
}

/** URL metadata enrichment (GitHub, YouTube, LinkedIn OG, SocialAPIs for IG/FB). */
export async function fetchUrlMetadata(
  url: string | null,
  source: SourceTag
): Promise<UrlMetadata | null> {
  if (!url) return null;
  try {
    if (source === "github") return await fetchGitHubMetadata(url);
    if (source === "youtube") return await fetchYouTubeMetadata(url);
    if (source === "linkedin") return await fetchLinkedInMetadata(url);
    if (source === "instagram") return await fetchInstagramViaSocialApis(url);
    if (source === "facebook") return await fetchFacebookViaSocialApis(url);
  } catch {
    return null;
  }
  return null;
}
