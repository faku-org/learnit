# LearnIt!

AI-powered learning for any field — mathematics, sciences, economics, humanities, computing/AI, practical skills, and languages — for learners aged 15 and up. Practice with LLM-generated exercises and track your goals and streaks.

Languages came first: language becomes one branch of the taxonomy, not a parallel track, and Speak, Vocabulary, and TTS mount only on paths under that branch (`isLanguagePath` in `src/lib/domains.ts`). Everywhere else the same path, calibration, and exercise machinery runs with per-domain content blocks and exercise types.

LearnIt! is a full-stack application. The frontend (Astro 7 + React 19) renders a set of SPA pages — learning, exercises, goals, and settings, plus vocabulary and speaking on language paths — while a Bun-native Elysia API persists progress in MongoDB and generates personalized content with Deepseek through the OpenAI-compatible SDK.

## Features

- **Learning paths** — LLM-generated personalized curriculum for any subject, objective, and timeframe, classified into a growable taxonomy tree
- **Rich content blocks** — text, LaTeX, plots, diagrams, code, tables, verified source excerpts, and media, rendered by declarative specs (never raw HTML/SVG)
- **Adaptive calibration** — projective questions plus a staged placement ladder set each path's starting level
- **Shared exercise bank + spaced repetition** — exercises keyed by topic are shared across users, with per-user SM-2 cards scheduling review
- **Per-domain exercise types** — resolved by taxonomy spec inheritance: multiple choice, cloze, numeric, symbolic, ordering, source analysis, code output/fix, and more, on top of the original language types
- **Goals & streaks** — Set learning goals and track your daily streak
- **Language branch only** — Speak (pronunciation practice), Vocabulary, and TTS mount only on language paths

## Tech stack

| Layer    | Tech                                                                          |
| -------- | ----------------------------------------------------------------------------- |
| Frontend | Astro 7, React 19, TailwindCSS v4, shadcn/ui-style primitives, Motion, Sonner |
| Backend  | Elysia (Bun-native), MongoDB, Zod                                             |
| AI       | Deepseek via the OpenAI-compatible SDK                                        |
| Runtime  | Bun                                                                           |
| Tooling  | TypeScript, oxlint, oxfmt                                                     |

## Getting started

### Prerequisites

- [Bun](https://bun.sh) >= 1.0
- MongoDB running locally (or an Atlas connection string)
- Deepseek API key — [platform.deepseek.com](https://platform.deepseek.com/)

### Install

`@wefaber/accounts` comes from GitHub Packages: export a token with `read:packages` first
(`gh auth refresh -s read:packages`, then `export NPM_TOKEN=$(gh auth token)`).

```bash
bun install
cd api && bun install
```

### Configure

```bash
cp api/.env.example api/.env
# Edit api/.env — set DEEPSEEK_API_KEY (and MONGO_URI / DB_NAME if needed).
# For email and two-step sign-in also set LEARNIT_SECRET_KEY (openssl rand -hex 32).
```

Accounts, sessions and isolation: see [ARCHITECTURE.md](ARCHITECTURE.md).

### Run

Two terminals:

```bash
# Terminal 1 — frontend (http://localhost:4321)
bun dev

# Terminal 2 — API (http://localhost:3001)
bun run api
```

The frontend points to the API through `src/lib/api.ts`, which defaults to `http://localhost:3001` and can be overridden with the `VITE_API_URL` environment variable.

## Project structure

```
learnit/
├── src/
│   ├── components/     # React page components + ui primitives; blocks/ (LaTeX, plots, diagrams, code, tables, source excerpts, media) and answers/ (per-grading-mode inputs)
│   ├── layouts/        # Astro layouts
│   ├── lib/            # api.ts typed fetch client; domains.ts (isLanguagePath gates Speak/Vocabulary/TTS), i18n, exercise types
│   ├── pages/          # Astro routes
│   └── styles/         # Global styles
└── api/
    └── src/
        ├── index.ts            # Entrypoint (app.listen)
        ├── app.ts              # Main Elysia app: paths, exercises, calibration, goals, streaks, progress, speak/TTS
        ├── accounts/           # @wefaber/accounts Mongo adapter + auth routes
        ├── integration/        # JobIt-facing service/user routes and credentials
        ├── sources/            # Verified corpora providers + media verification/cache
        ├── domains.ts          # Per-domain specs (exercise types, blocks, grading) resolved by taxonomy inheritance
        ├── taxonomy.ts         # Taxonomy tree (+ taxonomy-seed.json, classify.ts)
        ├── blocks.ts           # Content-block schemas/sanitizers
        ├── prompts.ts          # Legacy language prompt builders
        ├── prompts-general.ts  # General (non-language) prompt builders; prompt-router.ts dispatches between them
        ├── calibration.ts      # Calibration blueprint sanitizing/placement
        ├── llm.ts              # Deepseek client (OpenAI-compatible)
        ├── db.ts               # MongoDB connection; db/scoped.ts per-user query scoping, db/bank.ts shared bank
        ├── exercise-feed.ts    # Next-exercise feed + source verification
        ├── grading.ts, expr.ts, semantic.ts  # Shared grading ladder (deterministic → semantic fallback)
        ├── schemas.ts          # Zod schemas
        └── preload.ts          # Startup preload (env, client init)
```

## Scripts

```bash
bun dev            # Astro dev server
bun run api        # Elysia API server
bun run typecheck  # tsc --noEmit
bun run lint       # oxlint
bun run format     # oxfmt
```

## License

Apache-2.0
