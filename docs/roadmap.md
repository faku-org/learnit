# LearnIt roadmap

Product features that are planned and not built yet, in the order they make sense. The engineering phases (taxonomy,
blocks, sources, section exams, the MindVault knowledge graph, calibration) are tracked in `status-and-expansion.md` and
`ARCHITECTURE-MINDVAULT.md` on the `feat/accounts` and `feat/mindvault-taxonomy-spine` branches. This document is the
product side: what a learner, a community or a company gets.

## Scope

- **Any field, not only languages.** Formal sciences (mathematics, logic, computing), natural sciences, social sciences
  (economics and others), humanities, trades and languages, on the same path, exercise and exam machinery.
- **Audience: 15 and up.** A version for younger learners is a later option, with its own consent and safety rules.
- **Free for the learner.** Revenue comes from the paid plans of JobIt (companies, entrepreneurs and trades), not from
  people who study.
- **Engine: WeGraph.** The knowledge graph that crosses what the job market asks for (JobIt) with what each person knows
  (LearnIt) and points to what is missing.

## 1. Personal library

Each learner keeps their own library: saved paths, sources, notes, exercises they want to repeat and the material they
uploaded. It is private by default and belongs to the account, so deleting the account deletes it
(`USER_COLLECTIONS`, ADR 0002).

## 2. Share knowledge and learning paths

A learner can publish a path they built, or a set of notes and exercises, for others to follow. Publishing is explicit,
per item, and can be undone. Shared items keep the author's name and the sources each block cites.

## 3. Merge learning paths

Combine a path with someone else's into one: topics are matched on the taxonomy, duplicates fold into one node, and the
learner's progress carries over to the merged path. The merge is a proposal the learner reviews before it replaces
anything.

## 4. Communities and certificates

Groups of learners around a field, a course or an institution. A community can issue certificates for its paths.

- **The value of a certificate is visible, not assumed**: it depends on the number of members of the community that
  issues it, and on external approval (an institution or a company that endorses that community).
- Each certificate links to the exam it was earned with, so whoever reads it can see what it covers.
- Companies on JobIt can recognise certificates from the communities they endorse.

## 5. External sources, AI connectors and bring-your-own-key

- **External sources**: more open corpora on top of the verified sources already in the code (Perseus, Wikisource,
  Gutenberg, arXiv), such as US open educational material (OpenStax, MIT OpenCourseWare) and O\*NET for job skills. Same
  rules as today: public-domain and open content is cached; bibliographic services store metadata and a link only.
- **AI connectors**: connect LearnIt to the learner's own AI tools (for example over MCP) so their assistant can read
  their paths and progress, with read-only scopes the learner grants.
- **Bring your own key (BYOK)**: a learner or a community can use their own AI provider key instead of LearnIt's. Keys
  are encrypted at rest, never logged, and removable at any time.

## 6. Company learning paths (with JobIt)

A company builds an evaluation path for a role in LearnIt and offers it through JobIt to candidates or employees. The
evaluator sees how the person reasoned, step by step, and what they know of each topic, not only a score. The result is
shared with the company only when the learner decides to, path by path. JobIt side: `docs/roadmap.md` in the JobIt repo,
section 5.

## 7. AI providers

- Move every LLM call from DeepSeek (China) to **US labs**: Anthropic (Claude) and xAI (Grok) first, other US labs if they
  win on cost or quality. **OpenAI is excluded.**
- One provider interface behind `api/src/llm.ts`, so the model is a configuration choice and BYOK (section 5) plugs into
  the same place.
- Zero data retention on the provider side where the plan allows it. This also closes the DeepSeek debt registered in
  `ARCHITECTURE.md`.

## Order

1. AI providers (7): it unblocks everything else and removes the registered debt.
2. Personal library (1), then share (2) and merge (3), which build on it.
3. External sources and BYOK (5).
4. Company learning paths (6), together with the JobIt side.
5. Communities and certificates (4), once there are paths and members to back their value.
