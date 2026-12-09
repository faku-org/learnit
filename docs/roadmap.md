# LearnIt roadmap: direction and formats

Living direction and formats plan. This document supersedes the partial
`roadmap.md` drafted on an unmerged worktree branch. It states where LearnIt is
going and which learning formats it will adopt next; it is not a status report.

- Design (MindVault layer, taxonomy, calibration): [`ARCHITECTURE-MINDVAULT.md`](ARCHITECTURE-MINDVAULT.md)
- Built / not-built snapshot: [`status-and-expansion.md`](status-and-expansion.md)

Confirmed direction: 2026-12-09 (Faku). Snapshot of code facts: 2026-12-09,
branch `chore/project-kit`.

Legend used throughout: **Upstream** = a fact about a reference repository.
**Plan** = LearnIt work that is not built. **Today** = verified in the current
code. Planned work is never described as built.

## 1. Direction

LearnIt is a general AI-powered learning platform for any field. Computing and
AI are the flagship domain. Languages were the first field and remain one
branch of the taxonomy, with Speak, Vocabulary and TTS gated to language paths.
There is no language-first positioning and no CEFR-first framing.

Four reference repositories (all MIT, license verified 2026-12-09) inform this
plan: `rohitg00/ai-engineering-from-scratch`, `cathrynlavery/diagram-design`,
`3b1b/manim` (ManimGL) and `LeCoupa/awesome-cheatsheets`. Each section below
says what is taken from upstream and what LearnIt will do with it.

### Grounding in the current code (today)

- Taxonomy seed (`api/src/taxonomy-seed.json`): 9 roots — `language` (19
  languages), `formal_science` (incl. math), `natural_science`,
  `social_science`, `humanities`, `computing` (incl. the AI/ML subtree),
  `practical`, `general`. The classifier can invent nodes beyond the seed.
- Content blocks (`api/src/blocks.ts`, `ContentBlock` kinds): `text`, `latex`,
  `plot`, `diagram`, `source`, `code`, `table`, `media`. Renderers live in
  `src/components/blocks/`.
- Security model: `sanitizeBlocks` rebuilds each block field-by-field from a
  whitelist. Raw HTML, SVG or JS from a generator never reaches the client.
  Every format below must fit this model or pass through it.
- Calibration: adaptive, LLM-generated probes with rich blocks, rendered in
  `CalibrationFlow`, run before learning (placement). It is not an IRT bank.
- Exercises: shared bank plus background generation, SM-2 scheduling.
  Domain pools include computing (`code_output`, `code_fix`, `complexity`),
  quantitative (`numeric`, `symbolic`, …), humanities, and language-only
  types. Grading is server-side (`exact` / `numeric` / `set` / `order` /
  `choice` / `rubric` / `symbolic`), with no `eval`.
- Media: Commons and YouTube verified providers with attribution, click-to-play
  `youtube-nocookie`. Today wired only for language paths (`mediaProviders`
  is set only for language in `api/src/domains.ts`) — a known gap (§4).
- JobIt integration: backend complete (public catalog, consent assessments of
  `choice` / `exact` / `numeric` only, Ed25519 credentials), but there is no
  applicant-taking UI even though the service returns `/assessment?code=`
  URLs — a known gap (§4).

## 2. Flagship seed: computing / AI

**Upstream** — `rohitg00/ai-engineering-from-scratch` is a 542-lesson
AI-engineering curriculum in 20 phases (0–19). Its lesson template is
Problem → Concept → Build → Use → Ship, plus Exercises, Key Terms and a
`quiz.json` staged 1 pre / 3 check / 2 post. Its README invites readers to
fork, teach and ship. License: MIT.

**Plan** — adopt it as a reference taxonomy and lesson shape, not as a verbatim
corpus import. No upstream lesson text is copied into the bank.

### Phase graph → taxonomy

Map the 20-phase graph onto the existing `computing` / `ai_ml` subtree of the
taxonomy seed. Phases seed the subtree (nodes, ordering, prerequisites);
lessons are then generated or adapted per domain by the LLM, not imported.

### Lesson template → blocks

| Upstream lesson part | LearnIt mapping (plan)                                                                                |
| -------------------- | ----------------------------------------------------------------------------------------------------- |
| Problem              | `text` block framing the question; `latex` / `plot` / `diagram` where the problem is formal or visual |
| Concept              | `text` + `latex` + `plot` + `diagram` blocks (the existing rich-block set)                            |
| Build It             | `code` blocks, exercised by `code_output` and `code_fix` exercise types                               |
| Use It               | Applied exercises from the shared bank (domain pool: computing)                                       |
| Ship It              | A produced artifact / output, recorded as the lesson outcome                                          |
| Exercises, Key Terms | Shared exercise bank + background generation; key terms as `text` / `table` blocks                    |

### Quiz staging → calibration stages

**Upstream** — `quiz.json` stages questions as 1 pre / 3 check / 2 post.

| Stage | LearnIt placement (plan)                                                 |
| ----- | ------------------------------------------------------------------------ |
| Pre   | Placement probe before the topic — today's calibration already runs here |
| Check | Mid-lesson check questions, generated with the lesson                    |
| Post  | Post questions at topic end, feeding the shared bank and SM-2            |

**Today** calibration is placement-only. Check and post staging are planned,
not built.

### Policy

Seed the shape, generate or adapt lessons with the LLM per domain. Audit
invariants (block whitelist, grading types, source attribution) before anything
is published into the shared bank. Watch staleness: AI engineering moves fast,
so seeded computing content needs a review cadence. Upstream: MIT, credit
`rohitg00/ai-engineering-from-scratch` when its taxonomy or template is reused.

## 3. Visual formats backlog (ranked)

### a. Editorial diagrams — first

**Upstream** — `cathrynlavery/diagram-design` is an agent skill that emits
self-contained HTML + inline SVG editorial diagrams, 54 types. License: MIT.

**Plan** — prompt-pack driven `diagram` blocks, adapted to the existing
pipeline:

- Reuse the `diagram` block kind and the `sanitizeBlocks` whitelist. SVG-only
  subset: no raw HTML, no JS, ever.
- Start with ~8–10 canonical types: sequence, flowchart, architecture, state
  machine, timeline, and peers.
- Geometry validation / retry loop (generate → check → regenerate) comes later.

Cheapest differentiator: it fits today's block + sanitizer pipeline with no
new infrastructure.

### b. Cheatsheet format — second

**Upstream** — `LeCoupa/awesome-cheatsheets` is a set of single-file reference
cheatsheets by category. License: MIT.

**Plan** — a compressed reference composition of existing blocks
(`text` + `table` + `code`), used as a post-lesson summary and as a searchable
revision source for SRS. No new block kind initially.

The upstream corpus is a seed only: uneven quality and aging. LLM-generated
cheatsheets are preferred; upstream material, if used, is adapted, not copied
wholesale.

### c. Animation (Manim) — deferred

**Upstream** — `3b1b/manim` (ManimGL) is a Python animation engine for
explanatory math videos. License: MIT.

**Plan** — deferred. Near-term substitute: animated diagrams in React with
`motion` (already a dependency) for canonical patterns, with final-frame
stills served as `diagram` fallbacks.

Real Manim means a Python / OpenGL / FFmpeg sidecar, a render queue, sandboxing
of LLM-authored scenes, and a ManimGL-vs-Community decision. Revisit only for
a small library of canonical math / ML clips, not as a per-lesson generator.

## 4. Known gaps to close

From code reality, in priority order:

1. **Code runner / grader sandbox** for Build It exercises — the biggest gap.
   The flagship curriculum assumes runnable code; today there is no
   code-execution sandbox at all, and `code_output` / `code_fix` cannot run
   learner code.
2. **Media providers for non-language domains.** `mediaProviders` is set only
   for language in `api/src/domains.ts`; Commons / YouTube wiring must extend
   to the other taxonomy roots.
3. **ExercisesPage type filters.** History filters list only language exercise
   types; generic types (computing, quantitative, humanities) need filters.
4. **JobIt assessment-taking UI.** The backend returns `/assessment?code=`
   URLs, but no applicant-facing page exists — a dead end for candidates.
5. **Landing / brand.** There is no landing page (root is the authed
   dashboard), and GitHub repo metadata still says "language learning".
   Both must catch up with §1.

## 5. Non-goals

- Languages are not removed. The `language` taxonomy branch stays, with
  Speak, Vocabulary and TTS gated to language paths.
- No CEFR positioning and no language-first framing anywhere (copy, metadata,
  onboarding).
- Diagram and cheatsheet formats do not bypass `sanitizeBlocks`. No raw HTML,
  SVG or JS from any generator reaches the client, regardless of source.
- No verbatim corpus import from any reference repo. Shapes, taxonomies and
  templates are adopted; content is generated or adapted and audited (§2).
- Manim is not a near-term deliverable (§3c). No render sidecar until the
  canonical-clip case is made.
