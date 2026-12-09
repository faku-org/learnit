# LearnIt: status and expansion

Project document: what is built today, what is planned, and in what order. It links to the
design documents instead of repeating them:

- [`ARCHITECTURE.md`](../ARCHITECTURE.md): the house deviations and the account model.
- [`ARCHITECTURE-MINDVAULT.md`](ARCHITECTURE-MINDVAULT.md): the full phasing (§15), risks (§16)
  and open questions (§18) for the MindVault layer.
- [`adr/`](adr/): accepted and proposed decisions.

Snapshot date: 2026-12-09. Branch: `chore/project-kit`. Last commit:
`4f6296a fix(react-doctor): address sandbox, complexity and listener-order findings`.
Package version: `0.0.7`.

## What it is

AI-powered learning for any field (formal, natural and social sciences, humanities, trades and
languages), for learners aged 15 and up. Languages came first: generated learning paths,
exercises (multiple choice, fill-in-the-blank, translation), vocabulary with conjugations,
pronunciation practice, and streaks. The product roadmap (personal library, sharing and merging
paths, communities with certificates, external sources, AI connectors, BYOK, US AI providers) is
in [`roadmap.md`](roadmap.md) on the `docs/product-roadmap` branch. LearnIt is a **product** (public, real users, privacy first) and one of
the two products the `@wefaber/*` kit is built around.

The longer goal is the MindVault layer: a graph of what the learner knows, updated by
observation over time, that adapts the path and the exams. The design is in
[`ARCHITECTURE-MINDVAULT.md`](ARCHITECTURE-MINDVAULT.md).

## Current state

### Built

| Area                                             | Where                                                      | Notes                                                                                                                                                    |
| ------------------------------------------------ | ---------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Frontend                                         | `src/`                                                     | Astro 7 with React 19 islands, Tailwind v4, i18n `en` / `es`. Talks only to `/api` on its own origin.                                                    |
| API                                              | `api/src/`                                                 | One Elysia process. `app.ts` still holds most routes (legacy).                                                                                           |
| Data                                             | MongoDB                                                    | Indexes ensured at start.                                                                                                                                |
| LLM                                              | `api/src/llm.ts`, `prompt-router.ts`, `prompts-general.ts` | DeepSeek through the OpenAI SDK.                                                                                                                         |
| Accounts                                         | `api/src/accounts/`                                        | Handle + password (argon2id), optional TOTP with recovery codes, Google linked. Opaque session cookie, hashed in Mongo. Built on `@wefaber/accounts`.    |
| Per-user isolation                               | `api/src/db/scoped.ts`                                     | `forUser(db, userId)` adds `userId` to every query. `scripts/check-scoped.ts` enforces it in `bun run check`. Migrated: `goals`, `streak`, `vocabulary`. |
| Account deletion                                 | ADR 0002                                                   | Real deletion of every row the user owns.                                                                                                                |
| Taxonomy                                         | `api/src/taxonomy.ts`, `domains.ts`, `migrate-taxonomy.ts` | `taxonomy_nodes` collection, read by the generators. This is Phase 1 of the MindVault plan, mostly in place.                                             |
| Content blocks, grading ladder, verified sources | commit `2c93007`, `api/src/sources/`                       | Perseus, Wikisource, Gutenberg, academic metadata, and a search fallback. Phase 2 and 3 of the plan, in part.                                            |
| Tests                                            | `tests/`                                                   | Unit, component and API contract suites, `bun test`.                                                                                                     |

### Not built

Checked against the code on 2026-10-13. A grep found none of these:

| Planned item                                               | Check                                                                                                                                                                                                                                                            |
| ---------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Knowledge graph K(t): `knowledge_nodes`, `knowledge_edges` | No matching collection in `api/src`.                                                                                                                                                                                                                             |
| Mastery snapshots, decay on observation                    | No `mastery_snapshots` in code.                                                                                                                                                                                                                                  |
| Calibration bank (IRT)                                     | No `calibration_items` in code.                                                                                                                                                                                                                                  |
| GraphQL and subscriptions                                  | No GraphQL dependency or schema.                                                                                                                                                                                                                                 |
| Section exam (Phase 4)                                     | Checked 2026-11-26. Only the attempt record carries `examId` and `context.inExam` (`api/src/schemas.ts`, the attempt route in `app.ts`). No exam route, runner, report or UI. "Blueprint" in `app.ts` is the calibration probe blueprint, not an exam blueprint. |

### Infrastructure gaps

- No `deploy.yml`, no systemd unit, no blue/green. Per `ARCHITECTURE.md`, nothing here can
  reach production until the pipeline exists. Tracked as separate work before the first merge to `master`.
- Ports: the API defaults to `3001` (`api/.env.example`, `astro.config.mjs`). The house inventory
  (`Proyectos.md`) says `:3002` and "API caída". The inventory is stale on this point. Confirm
  on the VPS.
- The house rule is OpenRouter with zero data retention for LLM calls. DeepSeek is registered
  debt in `ARCHITECTURE.md`. Decision (2026-11-25): move to US labs (Anthropic Claude, xAI Grok,
  other US labs if they win); OpenAI excluded.

## Decisions to keep

- Accounts come from `@wefaber/accounts` (rules, no I/O). LearnIt supplies the Mongo adapter and routes.
- Session token: opaque, 32 bytes, only its sha256 stored. No JWT, no `localStorage`.
- Grading is shared code: `api/src/{expr,grading}.ts` run on both sides, so the grade is the same.
- Semantic grading may only overturn a wrong answer to right, never the reverse (one-directional constraint).
- Sources: public-domain and open corpora are cached and rendered in full. Bibliographic services
  (Crossref, OpenAlex) store metadata only and render a link, not an excerpt.
- Per-user collections must be added to `USER_COLLECTIONS`. Account deletion walks that list.

## Expansion plan

From `ARCHITECTURE-MINDVAULT.md` §15. Each phase ships on its own and leaves the app working.

| Phase | Scope                                                                                                | Size        | Status                            |
| ----- | ---------------------------------------------------------------------------------------------------- | ----------- | --------------------------------- |
| 1     | Taxonomy spine: `taxonomy_nodes`, classifier, spec inheritance, scoping quiz                         | ~1100 lines | Mostly built                      |
| 2     | Blocks, math input, grading ladder                                                                   | ~1600 lines | Partly built                      |
| 3     | Sources: providers, verification pipeline, shared cache                                              | ~700 lines  | Partly built                      |
| 4     | Section exam: blueprint, runner, server-side grading, report, soft gate                              | ~1500 lines | Not started (attempt fields only) |
| 5     | MindVault layer: knowledge nodes and edges, mastery snapshots, decay, learner profile, path transfer | ~1400 lines | Not started                       |
| 6     | GraphQL and realtime: schema, DataLoader, subscriptions, REST deprecation                            | ~900 lines  | Not started                       |
| 7     | Calibration bank and cohorts: IRT, information-based selection, exposure control                     | ~800 lines  | Not started                       |
| 8     | Polish: i18n, spoken exam items (language branch only), dashboard, confidence surfaces               | n/a         | Not started                       |

Dependencies, from the design: 1 gates everything. 2 gates 4. 5 wants 4 for its richest signal but
can start after 1. 7 wants 5 for the clustering key. 6 and 3 are independent.

Prerequisite not in the phase list: the `answers/` extraction out of `LearnPage` (1344 lines, the
riskiest file in the repo, per §16). It is a prerequisite of Phase 2, not a cleanup.

### Open questions (from §18)

1. Cluster count and recompute cadence for calibration cohorts. Needs real data. Start small with a weekly batch.
2. IRT model. Two-parameter logistic first. Three-parameter needs far more responses to fit.
3. Transfer distance thresholds: how far up the taxonomy transfer stays useful. Start conservative.

## Next step

Direction and sequencing live in [`roadmap.md`](roadmap.md), the living direction doc. Check there before planning new work.
