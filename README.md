# IdeaSync

**Software Engineer's Idea Pipeline** — a Kanban dashboard that turns saved reels, screenshots, and bookmarks into actionable project tickets.

Capture ideas from YouTube, Instagram, GitHub, Facebook, and other sources, then move them through **New → Refined → In Progress → Done** with drag-and-drop.

## Features

- Jira-style column board with searchable header
- Drag-and-drop status updates (persisted in the database)
- Source tags: `youtube`, `instagram`, `github`, `facebook`, `other`
- Card metadata with original creation date
- Thumbnails from **Cloudflare R2** (with SVG fallbacks per source)
- **Android share target** (install as PWA) — share URLs or screenshots; **Gemini** drafts title, description, tags
- Dark UI built with **Next.js**, **Tailwind CSS**, and **shadcn/ui**

## Tech stack

| Layer | Technology |
| --- | --- |
| App | Next.js 16 (App Router), React 19 |
| UI | Tailwind CSS 4, shadcn/ui, Lucide |
| Database | Cloudflare D1 (SQLite) |
| Media | Cloudflare R2 |
| Local / deploy | Wrangler, `@opennextjs/cloudflare` |

## Prerequisites

- [Node.js](https://nodejs.org/) 20+
- npm (or pnpm / yarn)
- [Cloudflare account](https://dash.cloudflare.com/) (for remote D1/R2 and production deploy)

## Local development

### 1. Install dependencies

```bash
npm install
```

### 2. Set up the local D1 database

Apply migrations and load demo ideas:

```bash
npm run db:setup:local
```

Equivalent step-by-step:

```bash
npm run db:migrate:local
npm run db:seed:local
```

Local D1 state is stored under `.wrangler/` (gitignored).

> **Wrangler not found?** This project installs Wrangler locally (not globally). In PowerShell, use `npx wrangler …` or the `npm run db:*` scripts below — bare `wrangler` only works if you installed it globally (`npm i -g wrangler`).

### 3. Start the dev server

```bash
npm run dev
```

Open [http://localhost:3000](http://localhost:3000).

`next dev` uses [`initOpenNextCloudflareForDev`](https://opennext.js.org/cloudflare/get-started) so API routes can access **local** D1 and R2 bindings from [`wrangler.jsonc`](wrangler.jsonc). If you skip `db:setup:local`, the board shows an error until the database is initialized.

**Deploy is not required for local dev.** `npm run db:setup:remote` seeds Cloudflare; for `npm run dev` you still need **`npm run db:setup:local`** once so the local D1 copy has tables and data (unless you enable remote bindings in dev — see troubleshooting).

### 4. Build (optional)

```bash
npm run build
npm run start
```

## NPM scripts

| Script | Description |
| --- | --- |
| `npm run dev` | Next.js dev server with Cloudflare bindings |
| `npm run build` | Production build |
| `npm run start` | Run production build locally |
| `npm run lint` | ESLint |
| `npm run db:migrate:local` | Apply D1 migrations (local) |
| `npm run db:seed:local` | Seed ideas from `scripts/seed.sql` (local) |
| `npm run db:setup:local` | Migrate + seed (local) |
| `npm run db:migrate:remote` | Apply D1 migrations (Cloudflare) |
| `npm run db:seed:remote` | Seed `scripts/seed.sql` (Cloudflare) |
| `npm run db:setup:remote` | Migrate + seed (Cloudflare) |
| `npm run preview:cf` | OpenNext build + `wrangler dev` preview |

## Cloudflare setup (production)

Create remote resources once, then point [`wrangler.jsonc`](wrangler.jsonc) at them.

### Create D1 database

```bash
npx wrangler d1 create idea-sync-db
```

Copy the `database_id` from the command output into `wrangler.jsonc` under `d1_databases[0].database_id`.

### Create R2 bucket

```bash
npx wrangler r2 bucket create idea-sync-media
```

The bucket name must match `r2_buckets[0].bucket_name` in `wrangler.jsonc` (`idea-sync-media`).

### Migrate and seed (remote)

```bash
npm run db:setup:remote
```

Or step by step:

```bash
npm run db:migrate:remote
npm run db:seed:remote
```

### Deploy to Cloudflare Workers

```bash
npx opennextjs-cloudflare build
npx opennextjs-cloudflare deploy
```

Preview the Workers build locally:

```bash
npm run preview:cf
```

### Gemini API key (Android share ingest)

Share ingestion calls Google Gemini from the server. Set a secret:

**Production / remote Workers**

```bash
npx wrangler secret put GEMINI_API_KEY
```

**Local dev** (with OpenNext + Wrangler bindings): copy [`.dev.vars.example`](.dev.vars.example) to `.dev.vars` and paste your key from [Google AI Studio](https://aistudio.google.com/apikey).

## Android share (PWA)

IdeaSync registers as a **Web Share Target** via [`app/manifest.ts`](app/manifest.ts). After install, it appears in the Android share sheet for links, text, and images.

### Requirements

- **HTTPS** — use your deployed Workers URL (or an HTTPS tunnel). Plain `http://localhost` from a phone will not install as a share target reliably.
- **Remote D1 + R2** — sharing creates real ideas and uploads screenshots; use `remote: true` bindings or production deploy.
- **`GEMINI_API_KEY`** — see above. If Gemini fails, a fallback card is still created with the raw URL/text.

### Install on Android (Chrome)

1. Open your deployed IdeaSync URL in Chrome.
2. Menu → **Add to Home screen** / **Install app**.
3. From YouTube, Instagram, Facebook, or Gallery, use **Share** → **IdeaSync**.

Flow: Android POSTs to `POST /api/share-target` → Gemini parses → idea saved in D1 → screenshot stored in R2 as the first photo (card thumbnail) → redirect to the board.

## API routes

| Method | Path | Purpose |
| --- | --- | --- |
| `GET` | `/api/ideas` | List all idea cards |
| `POST` | `/api/ideas` | Create idea |
| `PATCH` | `/api/ideas/[id]` | Update idea fields / status |
| `DELETE` | `/api/ideas/[id]` | Delete idea |
| `POST` | `/api/ideas/[id]/photos` | Upload photo |
| `POST` | `/api/share-target` | Android PWA share ingest (redirects to `/`) |
| `GET` | `/api/media/[...key]` | Stream an image from R2 |

## Storing photos in R2

1. Upload an object to the `idea-sync-media` bucket (e.g. `ideas/new-1/cover.jpg`).
2. Set `thumbnail_key` on the row in D1 to that key (e.g. `ideas/new-1/cover.jpg`).
3. Cards resolve the image via `/api/media/ideas/new-1/cover.jpg`.

If `thumbnail_key` is `NULL`, cards use a default SVG under `public/ideas/` based on `source`.

## Project layout

```
app/                    # Next.js pages and API routes
components/dashboard/ # Kanban UI
lib/ai/                 # Gemini share parsing
lib/share/              # Share target ingest pipeline
lib/db/                 # D1 queries and row mapping
migrations/             # D1 SQL migrations
scripts/seed.sql        # Demo data
wrangler.jsonc          # D1 + R2 bindings
```

## Troubleshooting

### `GET /api/ideas` returns 503 during `npm run dev`

The API cannot reach D1. Common causes:

1. **Local DB not initialized** — run `npm run db:setup:local`, restart `npm run dev`.
2. **`remote: true` on bindings** — Wrangler tries to use Cloudflare over the network during dev and needs a [workers.dev subdomain](https://developers.cloudflare.com/workers/configuration/routing/workers-dev/). This repo defaults to **local** bindings for dev; remote seed (`db:setup:remote`) is for your Cloudflare account when you **deploy**.

### Step 5 (deploy) when do I need it?

Only when you want a **public URL** on Cloudflare Workers. It is not required to fix local development.

## Learn more

- [OpenNext — Cloudflare](https://opennext.js.org/cloudflare/get-started)
- [Cloudflare D1](https://developers.cloudflare.com/d1/)
- [Cloudflare R2](https://developers.cloudflare.com/r2/)