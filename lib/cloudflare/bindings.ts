import { getCloudflareContext } from "@opennextjs/cloudflare";

export function getIdeasDb() {
  const { env } = getCloudflareContext();
  if (!env.IDEAS_DB) {
    throw new Error(
      "IDEAS_DB binding is missing. Run `npm run db:migrate:local` and start the app with `npm run dev`."
    );
  }
  return env.IDEAS_DB;
}

export function getIdeaMediaBucket() {
  const { env } = getCloudflareContext();
  if (!env.IDEA_MEDIA) {
    throw new Error("IDEA_MEDIA binding is missing.");
  }
  return env.IDEA_MEDIA;
}

export function getGeminiApiKey(): string {
  const { env } = getCloudflareContext();
  const key = env.GEMINI_API_KEY?.trim();
  if (!key) {
    throw new Error(
      "GEMINI_API_KEY is not set. Add it to .dev.vars for local dev or run `npx wrangler secret put GEMINI_API_KEY` for production."
    );
  }
  return key;
}