#!/usr/bin/env node
import path from "node:path";
import {
  CACHE_ROOT,
  CLASSIFICATION_TAGS,
  IDEASYNC_IMPORT_GOAL,
  TYPES,
  appendJsonl,
  hasImportableTechTag,
  inferTechnicalTags,
  listJsonFiles,
  loadEnv,
  parseArgs,
  readJson,
  readJsonl,
  sanitizeForState,
  uniqueTags,
  writeJsonl,
} from "./common.mjs";

const TYPE_LABELS = {
  "content-creation": "creator workflow, content strategy, social media growth, creator tools",
  ai: "AI tools, models, agents, automation, machine learning",
  travel: "travel planning, travel content, places, itineraries",
  "game-build": "building games, game development, engines, assets, mechanics",
  game: "games or gaming content",
  website: "websites, web apps, landing pages, web design, SEO",
  stock: "stocks, investing, trading, finance market ideas",
  "system-design": "architecture, scalability, databases, distributed systems",
  interview: "interview prep, coding interviews, career screening",
  job: "job search, career, hiring, resume, freelancing",
  "video-editing": "editing, video tools, reels editing, motion graphics",
  pc: "PC hardware, building PCs, Windows/Linux desktop tooling",
};

const TAG_LABELS = {
  ...TYPE_LABELS,
  project: "software projects, side projects, starter ideas, or portfolio builds",
  automation: "automation, bots, agents, repeatable workflows, or scripting",
  build: "building, shipping, prototyping, implementation, or maker workflows",
  engineer: "software engineers, developers, programming, coding, or engineering work",
  "developer-tools": "developer tools, tooling, debugging, or productivity for builders",
  "software-engineering": "software engineering concepts, practices, or technical learning",
  github: "GitHub, git repositories, source code, or repo-based resources",
  "open-source": "open-source projects, libraries, repos, or reusable code",
  api: "APIs, endpoints, integrations, webhooks, REST, or GraphQL",
  sdk: "SDKs, packages, libraries, npm, pip, or reusable developer packages",
  cli: "command-line tools, terminal workflows, or scripts",
  backend: "backend systems, servers, auth, queues, workers, or services",
  frontend: "frontend apps, UI, React, Next.js, CSS, or client-side development",
  database: "databases, SQL, Postgres, Redis, or data storage",
  cloud: "cloud platforms, hosting, Cloudflare, Vercel, AWS, GCP, or Azure",
  deployment: "deployment, CI/CD, pipelines, releases, or production shipping",
  architecture: "software architecture, scalability, distributed systems, or system design",
  workflow: "technical workflows, pipelines, templates, or repeatable processes",
  productivity: "developer productivity, shortcuts, operating systems, or useful tools",
};

function questionPayload(state) {
  const tagQuestions = Object.fromEntries(
    CLASSIFICATION_TAGS.map((tag) => [
      `tag_${tag.replace(/-/g, "_")}`,
      {
        type: "noul",
        instructions: `This saved item fits the tag "${tag}" (${TAG_LABELS[tag]}).`,
      },
    ])
  );

  return {
    model: "jev-latest",
    state,
    questions: {
      verdict: {
        type: "choice",
        instructions:
          `${IDEASYNC_IMPORT_GOAL} Should this saved Facebook item be imported into IdeaSync?`,
        criteria: {
          import:
            "Can become an actionable idea, task, learning card, project card, automation idea, engineering reference, content idea, or career/improvement note for a software engineer.",
          review:
            "Ambiguous or possibly useful, but not enough evidence for automatic import.",
          skip: "Clearly unrelated to software engineering, AI, building products, career, systems, or useful technical ideas.",
        },
      },
      category: {
        type: "choice",
        instructions: "Choose the best high-level category for this saved item.",
        criteria: {
          ...TYPE_LABELS,
          "other-tech": "Tech-related but none of the listed categories fit well.",
          "non-tech": "Not meaningfully related to tech or IdeaSync.",
        },
      },
      isTechRelated: {
        type: "noul",
        instructions:
          "The item is meaningfully relevant to software engineering, AI, automation, projects, building products, developer productivity, technical learning, tech career, or system design.",
      },
      usefulness: {
        type: "score",
        instructions: `How useful is this item for this IdeaSync workflow? ${IDEASYNC_IMPORT_GOAL}`,
        criteria: [
          "not useful",
          "weakly useful",
          "ambiguous but could be useful",
          "useful",
          "very useful",
        ],
      },
      ...tagQuestions,
    },
  };
}

async function callJev(state) {
  const response = await fetch("https://api.typesafe.ai/v1/systemone", {
    method: "POST",
    headers: {
      Authorization: `Bearer ${process.env.TYPESAFE_API_KEY}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify(questionPayload(state)),
  });
  if (!response.ok) {
    throw new Error(`Jev ${response.status}: ${(await response.text()).slice(0, 300)}`);
  }
  return response.json();
}

function tagKey(tag) {
  return `tag_${tag.replace(/-/g, "_")}`;
}

function toClassification(wrapper, jev) {
  const answers = jev.answers ?? {};
  const verdict = answers.verdict?.choice ?? "review";
  const isTechScore = answers.isTechRelated?.noul ?? 0;
  const category = answers.category?.choice ?? "non-tech";
  const state = sanitizeForState(wrapper);
  const jevTags = CLASSIFICATION_TAGS.filter(
    (tag) => (answers[tagKey(tag)]?.noul ?? 0) >= 0.55
  );
  const tags = uniqueTags([...jevTags, ...inferTechnicalTags(state)]);
  const hasTechnicalTag = hasImportableTechTag(tags);
  const confidence =
    answers.verdict?.confidence ?? answers.category?.confidence ?? isTechScore;

  return {
    url: wrapper.url,
    normalizedUrl: wrapper.normalizedUrl,
    type: wrapper.type,
    verdict,
    isTechRelated: (isTechScore >= 0.65 || hasTechnicalTag) && category !== "non-tech",
    hasTechnicalTag,
    confidence,
    category,
    tags,
    evidence: [
      wrapper.exportedTitle ? `exported title: ${wrapper.exportedTitle}` : null,
      wrapper.exportedName ? `exported name: ${wrapper.exportedName}` : null,
      wrapper.response?.message ? "SocialAPIs returned post message" : null,
      wrapper.response?.values?.text ? "SocialAPIs returned post text" : null,
    ].filter(Boolean),
    reason: "Jev structured classification from cached SocialAPIs response.",
    jev,
    classifiedAt: new Date().toISOString(),
  };
}

async function main() {
  await loadEnv();
  const args = parseArgs();
  const requestedType = args.type ?? "all";
  const force = Boolean(args.force);
  const maxRows = Number(args.limit ?? Number.POSITIVE_INFINITY);

  if (!process.env.TYPESAFE_API_KEY) {
    throw new Error("Set TYPESAFE_API_KEY in .dev.vars or environment.");
  }
  if (![...TYPES, "all"].includes(requestedType)) {
    throw new Error(`Invalid --type: ${requestedType}`);
  }

  const outFile = path.join(CACHE_ROOT, "classified.jsonl");
  const types = requestedType === "all" ? TYPES : [requestedType];
  const existing = await readJsonl(outFile);
  const retained = force
    ? existing.filter((row) => !types.includes(row.type))
    : existing;
  const nextRows = [...retained];
  const seen = new Set(retained.map((row) => row.normalizedUrl));
  let classified = 0;
  let skipped = 0;

  for (const type of types) {
    const files = await listJsonFiles(path.join(CACHE_ROOT, type, "responses"));
    for (const file of files) {
      const wrapper = await readJson(file);
      if (seen.has(wrapper.normalizedUrl)) {
        skipped++;
        continue;
      }
      if (classified >= maxRows) break;
      const state = sanitizeForState(wrapper);
      const jev = await callJev(state);
      const row = toClassification(wrapper, jev);
      nextRows.push(row);
      if (!force) await appendJsonl(outFile, row);
      classified++;
      console.log(`${row.verdict} ${row.confidence.toFixed(2)} ${row.normalizedUrl}`);
    }
  }

  if (force) await writeJsonl(outFile, nextRows);

  console.log(JSON.stringify({ classified, skippedExisting: skipped }, null, 2));
}

await main();
