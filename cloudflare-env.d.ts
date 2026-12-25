import type { D1Database, R2Bucket } from "@cloudflare/workers-types";

declare global {
  interface CloudflareEnv {
    IDEAS_DB: D1Database;
    IDEA_MEDIA: R2Bucket;
    GEMINI_API_KEY?: string;
    GITHUB_TOKEN?: string;
    SOCIALAPIS_API_KEY?: string;
  }
}

export {};