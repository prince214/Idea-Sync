/**
 * Probe which Gemini model IDs accept generateContent for your API key.
 *
 * Usage:
 *   node scripts/check-gemini-models.mjs
 *   node scripts/check-gemini-models.mjs --retries 3
 *   GEMINI_API_KEY=... node scripts/check-gemini-models.mjs
 *
 * Reads GEMINI_API_KEY from the environment or project root `.dev.vars`.
 */

import { existsSync, readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const __dirname = dirname(fileURLToPath(import.meta.url));
const ROOT = join(__dirname, "..");
const API_BASE =
  "https://generativelanguage.googleapis.com/v1beta/models";

/** Edit this list to add/remove candidates. */
const MODELS_TO_TRY = [
  "gemini-3.1-flash-lite",
  // "gemini-3.5-flash-lite",
  // "gemini-3.6-flash",
  // "gemini-3.8-flash",
  // "gemini-2.5-flash-lite",
  // "gemini-2.5-flash",
  // "gemini-2.0-flash",
  // "gemini-2.0-flash-lite",
  // "gemini-1.5-flash-8b",
  // "gemini-1.5-flash-latest",
];

function loadApiKey() {
  const fromEnv = process.env.GEMINI_API_KEY?.trim();
  if (fromEnv) return fromEnv;

  const devVars = join(ROOT, ".dev.vars");
  if (!existsSync(devVars)) {
    console.error(
      "Missing GEMINI_API_KEY. Set the env var or add it to .dev.vars (see .dev.vars.example)."
    );
    process.exit(1);
  }

  for (const line of readFileSync(devVars, "utf8").split(/\r?\n/)) {
    const trimmed = line.trim();
    if (!trimmed || trimmed.startsWith("#")) continue;
    const eq = trimmed.indexOf("=");
    if (eq === -1) continue;
    const key = trimmed.slice(0, eq).trim();
    const value = trimmed.slice(eq + 1).trim();
    if (key === "GEMINI_API_KEY" && value) return value;
  }

  console.error("GEMINI_API_KEY not found in .dev.vars");
  process.exit(1);
}

function parseArgs() {
  const retriesIdx = process.argv.indexOf("--retries");
  const retries =
    retriesIdx !== -1 ? Number.parseInt(process.argv[retriesIdx + 1], 10) : 1;
  return {
    retries: Number.isFinite(retries) && retries > 0 ? retries : 1,
  };
}

function sleep(ms) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

function shortErrorBody(text) {
  try {
    const j = JSON.parse(text);
    const msg = j.error?.message ?? text;
    return String(msg).replace(/\s+/g, " ").slice(0, 80);
  } catch {
    return text.replace(/\s+/g, " ").slice(0, 80);
  }
}

async function probeModel(apiKey, model, attempt) {
  const url = `${API_BASE}/${model}:generateContent?key=${encodeURIComponent(apiKey)}`;
  const body = JSON.stringify({
    contents: [
      {
        role: "user",
        parts: [{ text: 'Reply JSON only: {"ok":true}' }],
      },
    ],
    generationConfig: {
      temperature: 0,
      maxOutputTokens: 32,
      responseMimeType: "application/json",
    },
  });

  const started = Date.now();
  const res = await fetch(url, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body,
  });
  const ms = Date.now() - started;
  const text = await res.text();

  return {
    status: res.status,
    ms,
    attempt,
    message: res.ok ? "OK" : shortErrorBody(text),
  };
}

async function probeWithRetries(apiKey, model, retries) {
  let last;
  for (let attempt = 1; attempt <= retries; attempt++) {
    last = await probeModel(apiKey, model, attempt);
    if (last.status === 200) return last;
    const retryable = last.status === 503 || last.status === 429;
    if (!retryable || attempt === retries) return last;
    await sleep(400 * attempt);
  }
  return last;
}

async function main() {
  const { retries } = parseArgs();
  const apiKey = loadApiKey();
  const masked = `${apiKey.slice(0, 4)}…${apiKey.slice(-4)}`;

  console.log(`API key: ${masked}`);
  console.log(`Retries per model (503/429 only): ${retries}`);
  console.log("");

  const results = [];
  for (const model of MODELS_TO_TRY) {
    const r = await probeWithRetries(apiKey, model, retries);
    results.push({ model, ...r });
    const icon = r.status === 200 ? "✓" : "✗";
    const attemptNote =
      retries > 1 && r.attempt > 1 ? ` (attempt ${r.attempt})` : "";
    console.log(
      `${icon} ${model.padEnd(26)} ${String(r.status).padStart(3)}  ${r.ms}ms  ${r.message}${attemptNote}`
    );
    await sleep(200);
  }

  const working = results.filter((r) => r.status === 200).map((r) => r.model);
  console.log("");
  if (working.length) {
    console.log("Working models:", working.join(", "));
    console.log(`Suggested primary: ${working[0]}`);
  } else {
    console.log("No model returned 200. If many are 503, wait and re-run.");
  }
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});