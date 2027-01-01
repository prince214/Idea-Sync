import crypto from "node:crypto";
import fs from "node:fs/promises";
import path from "node:path";

export const EXPORT_ROOT =
  "data/facebook-devprince214-2026-12-26-OdMJD4dm/your_facebook_activity/saved_items_and_collections";
export const COLLECTIONS_PATH = path.join(EXPORT_ROOT, "collections.json");
export const CACHE_ROOT = "data/facebook-import-cache";
export const TYPES = ["reels", "videos", "posts"];
export const IDEASYNC_IMPORT_GOAL =
  "IdeaSync turns saved reels, YouTube videos, GitHub repos, articles, and phone screenshots into an actionable Jira-style Kanban board with AI-generated titles, summaries, source links, and source tags.";
export const SEED_TAGS = [
  "content-creation",
  "ai",
  "travel",
  "game-build",
  "game",
  "website",
  "stock",
  "system-design",
  "interview",
  "job",
  "video-editing",
  "pc",
];

export const TECH_KEYWORD_TAGS = [
  "project",
  "automation",
  "build",
  "engineer",
  "developer-tools",
  "software-engineering",
  "github",
  "open-source",
  "api",
  "sdk",
  "cli",
  "backend",
  "frontend",
  "database",
  "cloud",
  "deployment",
  "architecture",
  "workflow",
  "productivity",
];

export const CLASSIFICATION_TAGS = [...SEED_TAGS, ...TECH_KEYWORD_TAGS];

const TECH_TAG_KEYWORDS = [
  ["project", /\b(project|side project|portfolio project)\b/i],
  ["automation", /\b(automation|automate|automated|workflow|bot|agent)\b/i],
  ["build", /\b(build|builder|building|built|ship|shipping|prototype|mvp)\b/i],
  ["engineer", /\b(engineer|engineering|developer|programmer|coding|codebase)\b/i],
  ["developer-tools", /\b(dev tool|developer tool|tooling|debug|debugging)\b/i],
  ["software-engineering", /\b(software|system design|architecture|scalability)\b/i],
  ["github", /\b(github|git repo|repository|repo)\b/i],
  ["open-source", /\b(open source|opensource)\b/i],
  ["api", /\b(api|endpoint|webhook|rest|graphql)\b/i],
  ["sdk", /\b(sdk|library|package|npm|pip)\b/i],
  ["cli", /\b(cli|command line|terminal)\b/i],
  ["backend", /\b(backend|server|database|auth|queue|worker)\b/i],
  ["frontend", /\b(frontend|react|next\.?js|vue|svelte|css|ui)\b/i],
  ["database", /\b(database|sql|postgres|mysql|sqlite|redis)\b/i],
  ["cloud", /\b(cloud|aws|gcp|azure|cloudflare|vercel|netlify)\b/i],
  ["deployment", /\b(deploy|deployment|ci\/cd|ci|cd|pipeline)\b/i],
  ["architecture", /\b(architecture|distributed system|microservice|scalable)\b/i],
  ["workflow", /\b(workflow|process|pipeline|template)\b/i],
  ["productivity", /\b(productivity|shortcut|notion|obsidian|calendar)\b/i],
];

const IMPORTABLE_TECH_TAGS = new Set([...SEED_TAGS, ...TECH_KEYWORD_TAGS]);

export function normalizeTag(tag) {
  return String(tag ?? "")
    .trim()
    .toLowerCase()
    .replace(/&/g, " and ")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "");
}

export function uniqueTags(tags) {
  return [...new Set(tags.map(normalizeTag).filter(Boolean))];
}

export function inferTechnicalTags(value) {
  const text = JSON.stringify(value ?? {});
  return TECH_TAG_KEYWORDS.filter(([, pattern]) => pattern.test(text)).map(([tag]) => tag);
}

export function hasImportableTechTag(tags) {
  return uniqueTags(tags).some((tag) => {
    if (IMPORTABLE_TECH_TAGS.has(tag)) return true;
    return TECH_TAG_KEYWORDS.some(([, pattern]) => pattern.test(tag.replace(/-/g, " ")));
  });
}

export function parseArgs(argv = process.argv.slice(2)) {
  const args = {};
  for (const arg of argv) {
    if (!arg.startsWith("--")) continue;
    const eq = arg.indexOf("=");
    if (eq === -1) {
      args[arg.slice(2)] = true;
    } else {
      args[arg.slice(2, eq)] = arg.slice(eq + 1);
    }
  }
  return args;
}

export async function loadEnv() {
  for (const file of [".env.local", ".env", ".dev.vars"]) {
    try {
      const raw = await fs.readFile(file, "utf8");
      for (const line of raw.split(/\r?\n/)) {
        const trimmed = line.trim();
        if (!trimmed || trimmed.startsWith("#")) continue;
        const eq = trimmed.indexOf("=");
        if (eq === -1) continue;
        const key = trimmed.slice(0, eq).trim();
        const value = trimmed.slice(eq + 1).trim().replace(/^["']|["']$/g, "");
        if (key && process.env[key] === undefined) process.env[key] = value;
      }
    } catch {
      // Optional env files.
    }
  }
}

export async function readJson(file) {
  return JSON.parse(await fs.readFile(file, "utf8"));
}

export async function writeJson(file, data) {
  await fs.mkdir(path.dirname(file), { recursive: true });
  await fs.writeFile(file, `${JSON.stringify(data, null, 2)}\n`);
}

export async function appendJsonl(file, data) {
  await fs.mkdir(path.dirname(file), { recursive: true });
  await fs.appendFile(file, `${JSON.stringify(data)}\n`);
}

export async function writeJsonl(file, rows) {
  await fs.mkdir(path.dirname(file), { recursive: true });
  await fs.writeFile(file, rows.map((row) => JSON.stringify(row)).join("\n") + (rows.length ? "\n" : ""));
}

export async function readJsonl(file) {
  try {
    const raw = await fs.readFile(file, "utf8");
    return raw
      .split(/\r?\n/)
      .filter(Boolean)
      .map((line) => JSON.parse(line));
  } catch {
    return [];
  }
}

export async function listJsonFiles(dir) {
  try {
    const entries = await fs.readdir(dir, { withFileTypes: true });
    return entries
      .filter((entry) => entry.isFile() && entry.name.endsWith(".json"))
      .map((entry) => path.join(dir, entry.name));
  } catch {
    return [];
  }
}

export function stableHash(value) {
  return crypto.createHash("sha256").update(value).digest("hex").slice(0, 16);
}

export function cachePaths(type, normalizedUrl) {
  const id = stableHash(normalizedUrl);
  const base = path.join(CACHE_ROOT, type);
  return {
    id,
    response: path.join(base, "responses", `${id}.json`),
    errorLog: path.join(base, "errors.jsonl"),
    manifest: path.join(base, "manifest.json"),
  };
}

export async function fileExists(file) {
  try {
    await fs.access(file);
    return true;
  } catch {
    return false;
  }
}

export function normalizeUrl(raw) {
  try {
    const url = new URL(raw);
    url.hash = "";
    if (url.hostname.endsWith("facebook.com")) {
      url.hostname = "www.facebook.com";
    }
    if (url.pathname !== "/" && url.pathname.endsWith("/")) {
      url.pathname = url.pathname.replace(/\/+$/, "/");
    }
    if (url.pathname === "/permalink.php") {
      const kept = new URLSearchParams();
      for (const key of ["story_fbid", "id"]) {
        const value = url.searchParams.get(key);
        if (value) kept.set(key, value);
      }
      url.search = kept.toString();
    } else {
      url.search = "";
    }
    return url.toString();
  } catch {
    return raw.trim();
  }
}

export function classifyFacebookUrl(raw) {
  try {
    const url = new URL(raw);
    const pathname = url.pathname.toLowerCase();
    if (!url.hostname.includes("facebook.com")) return null;
    if (pathname.includes("/reel/")) return "reels";
    if (pathname.includes("/videos/")) return "videos";
    if (pathname.includes("/posts/") || pathname === "/permalink.php") return "posts";
    return null;
  } catch {
    return null;
  }
}

function asArray(value) {
  return Array.isArray(value) ? value : [];
}

function labelValuesToMap(labelValues) {
  const out = {};
  for (const item of asArray(labelValues)) {
    if (item?.label && "value" in item) out[item.label] = item.value;
    if (item?.label && "timestamp_value" in item) out[item.label] = item.timestamp_value;
  }
  return out;
}

function recordFromDict(dict) {
  const record = {};
  for (const item of asArray(dict)) {
    if (item?.label && "value" in item) record[item.label] = item.value;
    if (item?.label === "URL" && item.href) record.href = item.href;
    if ("timestamp_value" in (item ?? {})) record.timestamp = item.timestamp_value;
  }
  return record.URL || record.href ? record : null;
}

function collectRecords(node, collection, records) {
  if (!node || typeof node !== "object") return;
  if (Array.isArray(node)) {
    for (const item of node) collectRecords(item, collection, records);
    return;
  }
  const record = recordFromDict(node.dict);
  if (record) records.push({ collection, record });
  for (const value of Object.values(node)) collectRecords(value, collection, records);
}

function mergeCandidate(existing, next) {
  return {
    ...existing,
    title: existing.title || next.title,
    name: existing.name || next.name,
    description: existing.description || next.description,
    seen: existing.seen || next.seen,
    timestamp: existing.timestamp || next.timestamp,
    collections: [...new Set([...(existing.collections ?? []), ...(next.collections ?? [])])],
    occurrences: (existing.occurrences ?? 1) + 1,
  };
}

export async function extractFacebookCandidates() {
  const collections = await readJson(COLLECTIONS_PATH);
  const byUrl = new Map();

  for (const collectionNode of collections) {
    const fields = labelValuesToMap(collectionNode.label_values);
    const collectionTitle = String(fields.Title ?? "Uncategorized");
    const records = [];
    collectRecords(collectionNode.label_values, collectionTitle, records);

    for (const { collection, record } of records) {
      const originalUrl = record.href || record.URL;
      const type = classifyFacebookUrl(originalUrl);
      if (!type) continue;
      const normalizedUrl = normalizeUrl(originalUrl);
      const candidate = {
        id: stableHash(normalizedUrl),
        type,
        originalUrl,
        normalizedUrl,
        title: record.Title || null,
        name: record.Name || null,
        description: record.Description || record.Message || null,
        seen: record.Seen || null,
        timestamp: record.timestamp ?? null,
        collections: [collection],
        occurrences: 1,
      };
      byUrl.set(
        normalizedUrl,
        byUrl.has(normalizedUrl)
          ? mergeCandidate(byUrl.get(normalizedUrl), candidate)
          : candidate
      );
    }
  }

  return [...byUrl.values()].sort((a, b) => {
    const typeOrder = TYPES.indexOf(a.type) - TYPES.indexOf(b.type);
    if (typeOrder !== 0) return typeOrder;
    return (b.timestamp ?? 0) - (a.timestamp ?? 0);
  });
}

export function groupCounts(candidates) {
  return candidates.reduce(
    (acc, item) => {
      acc[item.type] = (acc[item.type] ?? 0) + 1;
      acc.total += 1;
      return acc;
    },
    { total: 0, reels: 0, videos: 0, posts: 0 }
  );
}

export function typeMatches(candidate, requestedType) {
  return requestedType === "all" || candidate.type === requestedType;
}

export function sanitizeForState(wrapper) {
  const raw = wrapper.response ?? {};
  const r =
    raw.data ??
    raw.post ??
    raw.media ??
    raw.details ??
    raw["0"] ??
    raw;
  return {
    url: wrapper.url,
    normalizedUrl: wrapper.normalizedUrl,
    type: wrapper.type,
    collections: wrapper.collections,
    exportedTitle: wrapper.exportedTitle,
    exportedName: wrapper.exportedName,
    exportedDescription: wrapper.exportedDescription,
    endpoint: wrapper.endpoint,
    response: {
      message: r.message ?? r.values?.text ?? null,
      post_type: r.post_type ?? r.values?.is_media ?? null,
      author: r.author ?? r.user_details ?? null,
      values: r.values ?? null,
      video: r.video ? { id: r.video.id, length_in_second: r.video.length_in_second } : null,
      thumbnail: r.thumbnail ?? r.video?.thumbnail ?? null,
    },
  };
}
