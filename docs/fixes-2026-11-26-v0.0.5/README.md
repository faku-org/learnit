# Fixes 2026-11-26 (v0.0.5)

Batch from Faku's review of `local/all` (accounts + #7, #8, #9, #10).

## Dev and infrastructure (`fix/dev-and-db`)

- [x] `bun run dev` does not start the API alongside the frontend. `scripts/dev.ts` (prefixed output, one dies → the other stops, Astro background mode handled); verified running it: API on its port and web proxying `/api` to it; killing the API stopped the web server. Ctrl+C propagation covered by the SIGINT handler, not exercised by hand (no TTY here). `dev:web` and `api` kept. (v0.0.6)
- [~] No error shown when the database is not connected, and no check before serving. Verified with MongoDB down and with an invalid URI carrying credentials: startup logs `[db] cannot reach <uri without credentials>`, `/api/health` 200, `/api/ready` 503 `db_unavailable`, a DB route 503 `{error:{code,message}}`, the same through the web proxy. Banner (i18n en/es) covered by component tests. Not verified: `/api/ready` 200 against a live Mongo (none on this machine) and the banner in a real browser. (v0.0.6)

## Sign-up form (`fix/auth-form-ux`)

- [x] Password creation does not explain the requirements: no security checklist, no strength indicator. Live checklist from the shared rules (`api/src/auth-rules.ts`, pinned to `@wefaber/accounts` by `tests/lib/auth-rules.test.ts`) plus an `aria-live` strength readout; component tests. (v0.0.7)
- [x] Secondary buttons ("Already have an account") look out of style. Make them regular buttons in a secondary color. Now `Button variant="secondary"`; component test. (v0.0.7)
- [x] No button to show the password. Eye/EyeOff toggle with i18n `aria-label`; component test. (v0.0.7)
- [x] No username validation. One shared module for client and server (`handleProblem`), plus `GET /api/auth/handle` for availability; API and component tests. Not checked in a browser. (v0.0.7)

## Decisions to review

- [ ] Keep MongoDB or move to another database. Pending Faku's decision.
