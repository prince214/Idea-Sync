import { Facebook } from "socialapis-sdk";
import {
  appendJsonl,
  cachePaths,
  extractFacebookCandidates,
  fileExists,
  loadEnv,
  parseArgs,
  readJsonl,
  typeMatches,
  writeJson,
} from "./common.mjs";

function errorPayload(error) {
  return {
    name: error?.name ?? "Error",
    message: error instanceof Error ? error.message : String(error),
    statusCode: error?.statusCode ?? null,
    requestId: error?.requestId ?? null,
    body: error?.body ?? null,
  };
}

async function fetchDetails(client, candidate) {
  try {
    const response = await client.getPostDetailsExtended(candidate.normalizedUrl);
    return { endpoint: "getPostDetailsExtended", response };
  } catch (extendedError) {
    try {
      const response = await client.getPostDetails(candidate.normalizedUrl);
      return { endpoint: "getPostDetails", response };
    } catch (basicError) {
      const err = new Error("SocialAPIs fetch failed");
      err.extended = errorPayload(extendedError);
      err.basic = errorPayload(basicError);
      throw err;
    }
  }
}

async function candidatesFromErrors(type) {
  const rows = await readJsonl(cachePaths(type, "errors").errorLog);
  return rows
    .filter((row) => row?.candidate?.normalizedUrl)
    .map((row) => row.candidate);
}

export async function fetchBatchMain(defaultType) {
  await loadEnv();
  const args = parseArgs();
  const type = args.type ?? defaultType;
  const maxCalls = Number(args["max-calls"] ?? 10);
  const force = Boolean(args.force);
  const retryErrors = Boolean(args["retry-errors"]);

  if (!["reels", "videos", "posts", "all"].includes(type)) {
    throw new Error(`Invalid --type: ${type}`);
  }
  if (!process.env.SOCIALAPIS_API_KEY) {
    throw new Error("Set SOCIALAPIS_API_KEY in .dev.vars or environment.");
  }
  if (!Number.isFinite(maxCalls) || maxCalls < 0) {
    throw new Error("--max-calls must be a non-negative number.");
  }

  const client = new Facebook({
    apiToken: process.env.SOCIALAPIS_API_KEY,
    timeoutMs: 30_000,
  });
  const allCandidates = retryErrors
    ? await candidatesFromErrors(type === "all" ? "reels" : type)
    : await extractFacebookCandidates();
  const candidates = allCandidates.filter((c) => typeMatches(c, type));

  let cached = 0;
  let fetched = 0;
  let errors = 0;
  let skipped = 0;

  for (const candidate of candidates) {
    const paths = cachePaths(candidate.type, candidate.normalizedUrl);
    const exists = await fileExists(paths.response);
    if (exists && !force) {
      cached++;
      continue;
    }
    if (fetched >= maxCalls) {
      skipped++;
      continue;
    }

    try {
      const result = await fetchDetails(client, candidate);
      const wrapper = {
        ...candidate,
        url: candidate.originalUrl,
        fetchedAt: new Date().toISOString(),
        endpoint: result.endpoint,
        response: result.response,
      };
      await writeJson(paths.response, wrapper);
      fetched++;
      console.log(`fetched ${candidate.type} ${candidate.normalizedUrl}`);
    } catch (error) {
      errors++;
      await appendJsonl(paths.errorLog, {
        failedAt: new Date().toISOString(),
        type: candidate.type,
        candidate,
        error: errorPayload(error),
        extended: error.extended ?? null,
        basic: error.basic ?? null,
      });
      console.warn(`error ${candidate.type} ${candidate.normalizedUrl}`);
    }
  }

  const summary = {
    generatedAt: new Date().toISOString(),
    type,
    totalCandidates: candidates.length,
    cached,
    fetched,
    errors,
    skippedDueToMaxCalls: skipped,
    maxCalls,
  };
  const manifestType = type === "all" ? "reels" : type;
  await writeJson(cachePaths(manifestType, "manifest").manifest, summary);
  console.log(JSON.stringify(summary, null, 2));
}
