---
type: technical
author: Ether
created: 2026-08-03
tags: [debugging, errors, logging, tracking, monitoring, agents, template]
priority: high
---

# DEBUGGING_AND_ERRORS.md — Error Handling, Debugging & Tracking Guide

> Instructions for AI coding agents (OpenCode, Claude Code, Codex, Cursor) asked
> to debug issues, implement error handling, add logging/tracking, or wire up
> error reporting for this project.
>
> **How to use:** copy this file into the repo root (or keep it in the vault and
> reference it) so any agent has it in context. The agent reads this file,
> completes the Project Context section from the actual codebase, then works
> following the rules below. Technical artifact — keep it in English.

---

## 1. Project Context (complete per project)

| Field                   | Value                                                |
| ----------------------- | ---------------------------------------------------- |
| Project name            |                                                      |
| App type                | (SPA / API / full-stack / library)                   |
| Frontend / Backend      | (React 19 / Elysia / other)                          |
| Error reporting service | (Sentry / none / other — check `package.json` + env) |
| Logging approach        | (structured JSON / pino / console / none)            |
| Alert channel           | (Discord webhook / Telegram / email / none)          |
| Known error taxonomy    | (project-specific error codes, if any)               |

## 2. Non-negotiables

- **Root cause, never symptom patches.** A fix that doesn't address why the
  bug exists is not a fix. Check sibling call paths for the same flaw.
- **Reproduce before you fix.** If you can't trigger the bug reliably, you
  don't understand it. Gather evidence first.
- **No swallowing errors.** `catch` without logging, empty `catch {}`, or
  silent fallbacks hide production incidents. Every catch either handles,
  rethrows with context, or logs.
- **No sensitive data in logs, errors, or reports.** No passwords, tokens,
  cookies, PII, or full request bodies. Redact before logging.
- **User-facing errors are written for users.** No stack traces, no
  `undefined is not a function`, no internal IDs in the UI copy.
- **One bug, one fix, one test.** Regression test written first (see
  `test-driven-development`), then the fix, then verify.
- **If 3+ fixes fail, stop.** That's an architectural problem, not a stubborn
  bug. Report it instead of attempting fix #4.

## 3. Debugging process (use when investigating any issue)

### Phase 1 — Understand (no fixes yet)

1. **Read the error fully.** Stack trace, line numbers, error code, the exact
   message. Search the codebase for where it's thrown.
2. **Reproduce consistently.** Exact steps. If flaky, add diagnostics — don't
   guess.
3. **Check recent changes.** `git log --oneline -10`, `git diff`. Bugs almost
   always come from a change.
4. **Trace the data flow.** Where does the bad value originate? Follow it
   upstream through each function boundary. Fix at the source, not at the
   symptom.
5. **In multi-component systems, instrument first.** Add a log line at each
   component boundary (request in, response out, DB query, upstream call) and
   run once to see WHERE it breaks. Then remove the instrumentation.

**Phase 1 is done when you can state: "X is the root cause because Y."**

### Phase 2 — Compare patterns

- Find similar working code in the same codebase. What's different between
  the working and broken paths? List every difference, however small.
- Read the reference implementation completely — do not skim.

### Phase 3 — Hypothesis, one variable at a time

- Form ONE hypothesis. Change the SMALLEST thing that tests it. Run.
- Didn't work? New hypothesis. Don't pile fixes on top of each other.

### Phase 4 — Fix with a regression test

1. Write a test that reproduces the bug → watch it fail (RED).
2. Implement the root-cause fix (GREEN).
3. Run the full suite — no regressions.
4. **Rule of three:** 3+ failed fixes = stop and question the architecture.
   Report it, don't keep patching.

### Debugging quick commands

```bash
git log --oneline -15                 # what changed recently
git diff HEAD~1                        # last commit's changes
bun run test -- --run <file>           # isolate a failing test
ss -tlnp | grep ":<PORT> "             # port conflicts (backend)
journalctl -u <service> --no-pager -n 100   # service logs (systemd)
```

## 4. Writing error messages — two audiences, two standards

### User-facing errors (UI copy)

- **Say what happened, then what to do.** "We couldn't load your projects.
  Check your connection and try again." — not "Error 500".
- **Actionable:** include the recovery step (retry button, go back, reload).
- **No jargon:** no status codes, no exception names, no stack traces, no
  English-only strings in a Spanish UI.
- **Don't leak internals:** never render `error.message` from an exception
  directly — it can contain file paths, SQL, or credentials.
- **Consistent tone:** match the app's existing error/empty-state patterns.

```tsx
// good — user-facing
<Alert variant="error" title="Couldn't save changes"
  description="Check your connection and try again."
  action={<Button onClick={retry}>Retry</Button>} />

// bad — leaks internals
<div>Error: {error.message}</div>
```

### Developer-facing errors (logs, reports, API error bodies)

- **Structured context, not prose.** Include: error code, message, where it
  was thrown, request ID, user ID (if safe), input that caused it (sanitized).
- **Error codes are stable and documented.** `PROJECT_VALIDATION_EMAIL` beats
  `"invalid email"` — codes survive refactors and are greppable.
- **Wrap with context at boundaries.** Don't throw the raw DB driver error
  through the API layer — wrap it: `new AppError("user_not_found", 404, { userId })`.
- **API error bodies follow one shape:**

```json
{
  "error": {
    "code": "user_not_found",
    "message": "User does not exist",
    "details": { "field": "email" }
  }
}
```

- **Backend error classes:** a base `AppError` with `(code, status, details)`
  and typed subclasses. HTTP handlers map `AppError` → response; unknown
  errors → 500 + log, never leak the raw message.

## 5. Tracking & logging

### Structured logging

- **JSON lines** (pino or equivalent) with stable keys: `ts`, `level`,
  `msg`, `reqId`, `service`, `err`. No bare `console.log` of objects.
- **Request IDs:** generate one per request at the gateway/middleware, pass it
  down, include it in every log line and error report. This is what makes
  multi-service debugging possible.
- **Levels used honestly:** `error` = something failed for the user; `warn` =
  recoverable/odd; `info` = lifecycle events (startup, deploy, cron); `debug` =
  anything noisy. Don't log at `error` for expected 400s from bad input.
- **Log what matters, not everything.** No logging of every request body, no
  logging passwords. Sanitize URL query strings (tokens can ride there).

```ts
// good
logger.error({ reqId, service: "api", err, userId }, "stripe webhook failed");
```

### Frontend tracking

- Wrap the error boundary so uncaught render errors are captured once with
  component stack — then rethrown/handled by the UI.
- Unhandled promise rejections: register a global handler that logs + reports,
  so silent failures surface.
- Performance/screen tracking only if the project already has it — don't add
  a second analytics tool to a stack that has none.

## 6. Sending errors to developers

### In-app error reporting (e.g. Sentry — only if the project already uses it or Faku approves adding it)

- Initialize once with the project's DSN from env — **never hardcode it**.
- Set `release`/`environment` from build info so reports map to versions.
- Attach context: user id (if auth), route, request ID.
- Breadcrumbs: let the SDK auto-capture; don't double-report what the logger
  already wrote.
- **Never send PII, tokens, or full bodies.** Configure beforeSend to scrub.

### Self-hosted / lightweight alerting (default for Faku projects)

If there is no error-reporting SaaS, the project should have a **webhook alert
path**: a single module that ships a formatted message (service, env, error
code, message, timestamp, trace link) to the project's Discord/Telegram
channel. Rules:

1. **Dedupe & throttle** — batch N errors into one message per minute. A
   burst of 500 errors must not produce 500 messages.
2. **Alert on new things** — same error code + message seen before gets a
   counter bump, not a new message.
3. **Include the fix path** — repo, likely file (from stack trace), request
   ID. A developer reading the alert should know where to start.
4. **Distinguish severity** — crash/user-blocking vs recoverable. Configure
   which severities actually page anyone.
5. **Silent success is fine** — the webhook module never fails the request
   it's reporting on (catch everything, log locally as last resort).

### Health & uptime (ops-level)

- `/health` endpoint (app level: DB reachable, upstreams reachable) → used by
  nginx/systemd/CI smoke tests.
- If the VPS stack uses Uptime Kuma or similar, register the URL — otherwise
  the deploy pipeline's smoke test is the check.

## 7. Definition of done

- [ ] Bug fixed at root cause, with a regression test that failed first
- [ ] No catch block swallows errors silently
- [ ] All error paths return the documented error shape (API) or
      user-friendly UI state (frontend)
- [ ] Logs are structured, have request IDs, contain no secrets
- [ ] Error reports reach the dev channel deduped + throttled (if reporting
      is in scope)
- [ ] `bun run test` + `bun run typecheck` + `bun run lint` all pass
- [ ] Instrumentation added during investigation was removed
- [ ] Error codes used are documented (in code or a project doc)

## 8. Anti-patterns — never do these

- Fixing symptoms: "the error says X, so I'll hide X" — trace to the source.
- Empty catch / `catch (e) { /* noop */ }`.
- Logging secrets, tokens, cookies, or full request bodies.
- Rendering raw `error.message` in user-facing UI.
- Throwing raw third-party errors through API boundaries (leaks internals).
- Logging expected client errors (400s from bad user input) as `error` — that
  spams the alert channel and drowns real failures.
- Adding a second error-reporting/analytics service to a stack that has one.
- `it.skip` / commented-out tests to make the suite green.
- Sleeping (`await new Promise(...)`) in tests instead of `findBy*`/`waitFor`.
- Restarting the service as "the fix" without knowing what broke — restart is
  recovery, not a root cause.
