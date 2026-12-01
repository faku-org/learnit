---
type: technical
author: Ether
created: 2026-08-03
tags: [deploy, maintenance, updates, ci, cd, devops, agents, template]
priority: high
---

# DEPLOY_AND_MAINTENANCE.md — Deploy & Post-Launch Maintenance Guide

> Instructions for AI coding agents (OpenCode, Claude Code, Codex, Cursor)
> asked to deploy a project, prepare a release, fix a broken deployment, or
> perform maintenance (dependency updates, security patches, backups, cert
> renewal).
>
> **How to use:** copy this file into the repo root (or keep it in the vault
> and reference it) so any agent has it in context. The agent reads this file,
> completes the Project Context section from the actual codebase, then works
> following the rules below. Technical artifact — keep it in English.

---

## 1. Project Context (complete per project)

| Field           | Value                                                        |
| --------------- | ------------------------------------------------------------ |
| Project name    |                                                              |
| Deploy target   | (VPS 167.114.2.210 / static host / other)                    |
| App type        | (static SPA / single container / full-stack multi-container) |
| Deploy method   | (GH Actions self-hosted / manual script / systemd)           |
| Server dirs     | (e.g. `/var/www/<domain>/`, `/srv/<project>/`)               |
| Nginx config    | (`/etc/nginx/sites-available/<domain>`)                      |
| SSL method      | (certbot HTTP / DNS-01 Cloudflare)                           |
| Health endpoint | (e.g. `https://<domain>/health`)                             |
| Rollback path   | (git tag / previous image / backup)                          |

## 2. Non-negotiables

- **Never deploy to production directly from an agent session.** Build, test,
  and verify locally; the deploy goes through CI or the human. If a deploy
  script exists, run it via the documented process — do not improvise.
- **Never push to `main`/`master` directly.** Work on `feat/<name>` and open a
  PR. Merging triggers deploy.
- **Bun, never npm** — install, build, and run everything with Bun.
- **Fix root causes, not symptoms.** A broken deploy is a bug like any other:
  investigate (see `DEBUGGING_AND_ERRORS.md`) before re-deploying blindly.
- **A deploy is not done until the smoke test passes** — health endpoint
  returns 200, and the critical flows answer.
- **If the system is broken beyond repair, say so and propose a wipe +
  reinstall instead of patching around a rotting install.**
- **No secrets in configs committed to git.** Env files, DSNs, API keys live
  outside the repo or in CI secrets.

## 3. Release process (every release)

### Step 0 — Review gate

1. Branch is `feat/<name>` → open PR → wait for Faku's review/merge.
2. Merge to `main` triggers CI. CI must pass before anything else:
   ```bash
   bun install --frozen-lockfile
   bun run lint && bun run typecheck && bun run test
   bun run build
   ```
3. CI runs on the self-hosted runner (`runs-on: [self-hosted, <org>]`).
   If the runner rejects the job, the label is missing — fix the runner
   labels before touching the deploy.

### Step 1 — Pre-deploy checks (run BEFORE building)

```bash
# 1. Port free? (containers bind to ports — conflicts fail silently)
ss -tlnp | grep ":<PORT> "

# 2. DNS resolves to the VPS?
dig +short <domain>          # expect 167.114.2.210 (or proxied IP)

# 3. No hardcoded localhost API URLs in the frontend build
grep -rn "localhost" dist/ 2>/dev/null || echo "clean"

# 4. UFW allows 80/443
sudo ufw status | grep -E "80|443"
```

### Step 2 — Build

```bash
bun install --frozen-lockfile
bun run build
# Output goes to dist/ (static) or is baked into a container image
```

### Step 3 — Deploy per project type

**Static SPA** (nginx serves files):

```bash
# sync build output to the docroot (never rm -rf the docroot first —
# merge over it, or deploy to a versioned dir and switch symlink)
rsync -a --delete dist/ /var/www/<domain>/
sudo systemctl reload nginx
```

**Single/full-stack container** (Podman):

```bash
podman build -t <project>:<tag> .
podman stop <project> && podman rm <project>
podman run -d --name <project> --network <net> -p 127.0.0.1:<PORT>:<PORT> \
  -e ENV=value <project>:<tag>
```

**systemd-managed** (Bun service):

```bash
# repo at /srv/<project>/ — pull, install, restart
cd /srv/<project> && git pull && bun install --frozen-lockfile
sudo systemctl restart <project>
```

### Step 4 — Nginx + SSL

- Nginx config: `/etc/nginx/sites-available/<domain>` → symlink in
  `sites-enabled`. Reverse-proxy to `127.0.0.1:<PORT>`.
- SSL: certbot with the project's strategy (HTTP-01 for direct DNS,
  DNS-01 Cloudflare for proxied domains). If the cert is missing, nginx
  won't start — issue the cert before enabling the SSL config.
- After any config change: `sudo nginx -t && sudo systemctl reload nginx`.

### Step 5 — Post-deploy verification (mandatory)

```bash
# 1. Health endpoint
curl -s -o /dev/null -w "%{http_code}\n" https://<domain>/health   # expect 200

# 2. Homepage serves
curl -s -o /dev/null -w "%{http_code}\n" https://<domain>/         # expect 200

# 3. Service logs clean (no crash loop)
journalctl -u <project> --no-pager -n 50

# 4. API responds (if applicable)
curl -s https://<domain>/api/... | head -c 200

# 5. Container running (if applicable)
podman ps | grep <project>
```

If any check fails: **investigate before re-deploying**. Read the logs, find
the root cause, fix, re-run the pipeline. Re-deploying the same broken build
is not a fix.

### Step 6 — Rollback plan (know it before you need it)

| Failure            | Rollback                                                   |
| ------------------ | ---------------------------------------------------------- |
| Static site broken | Re-sync previous `dist/` (keep the last good build around) |
| Container broken   | `podman run` the previous image tag; keep last 2 tags      |
| systemd service    | `git revert` + restart, or checkout previous tag           |
| DB migration broke | Restore from backup (see §5), or roll forward with fix     |

Never roll forward with a fix without the regression test.

## 4. Post-deploy maintenance

### 4.1 — Regular update cycle (do this periodically, per project)

1. **Check for updates:**
   ```bash
   cd /srv/<project>   # or the repo
   git pull --ff-only          # new code
   bun outdated                # dependency updates
   sudo apt update && apt list --upgradable   # OS packages
   ```
2. **Apply in order:** OS patches → project deps (`bun update`) → code.
   Small batches, verify after each.
3. **After updates:** re-run `lint + typecheck + test + build`, then deploy
   via the release process (§3). Never `bun update` and deploy without the
   verification gate.
4. **Lock the lockfile:** `--frozen-lockfile` in CI means the lockfile is
   truth. Update it deliberately (`bun update`), never hand-edit.
5. **Dependency audits:** `bun audit` — address high/critical. If a fix
   requires a major bump, flag it to Faku instead of silently breaking
   compatibility.

### 4.2 — SSL certificate renewal

- certbot renewals run via systemd timer or crontab; verify they work:
  ```bash
  sudo certbot renew --dry-run
  ```
- DNS-01 (Cloudflare) projects: check the renewal hook actually copies certs
  to the nginx path (`/var/www/certs/<domain>/` if using the manual hook).
- A cert expiring unnoticed = site down with no obvious cause. Check
  `openssl s_client -connect <domain>:443 -servername <domain> 2>/dev/null | openssl x509 -noout -dates` after any maintenance.

### 4.3 — Backups (database-backed projects)

- DB dump to a rotating location (keep N versions):
  ```bash
  # example pattern — adapt to the project's DB
  podman exec <db-container> pg_dump -U <user> <db> \
    > ~/backups/<project>-$(date +%F).sql
  ```
- Verify a restore actually works at least once — an untested backup is
  hope, not a backup.
- Never store DB dumps in the web docroot.

### 4.4 — Monitoring & health

- The `/health` endpoint must exist and check real dependencies (DB,
  upstreams). Smoke-test it in CI post-deploy.
- Check the error-reporting channel (§6 of `DEBUGGING_AND_ERRORS.md`) after
  any deploy — new error codes after a release are usually the release.
- Disk/load sanity: `df -h`, `free -h`, `journalctl -p err -n 50` — cheap
  checks that catch rot early.

### 4.5 — Housekeeping rules

- Keep the last 2 release artifacts/images; delete older ones.
- Clean old logs (`journalctl --vacuum-time=14d`) if disk is tight.
- Remove dead nginx configs and DNS records when a domain is retired
  (see `vps-domain-audit` skill).
- Document any manual step that isn't automated — the goal is: deploy =
  push to main + CI. Anything manual is a failure mode.

## 5. Definition of done

- [ ] PR merged via the normal review process (no direct pushes to main)
- [ ] Pre-deploy checks passed (port, DNS, localhost scan, firewall)
- [ ] Build passed; artifact is versioned (tag/image)
- [ ] Nginx config valid (`nginx -t`), SSL cert present and not expiring soon
- [ ] Post-deploy smoke test passed: health 200, homepage 200, logs clean
- [ ] Rollback path known and tested at least once
- [ ] CI green on the release commit
- [ ] No secrets in the repo; envs are injected via CI secrets/env files

## 6. Anti-patterns — never do these

- Deploying from an agent session straight to production (no PR, no review).
- `rm -rf` on a live docroot or server directory — merge over, or deploy
  versioned dirs + symlink switch.
- Re-deploying the same build "to see if it works" without investigating.
- `bun update` + deploy without re-running the verification gate.
- Editing the lockfile by hand.
- Ignoring `bun audit` high/critical findings.
- Untested backups ("we have a dump somewhere").
- Leaving instrumentation/debug logs in a release build.
- Hardcoded secrets, localhost URLs, or env paths in committed configs.
- Assuming a port is free — always check before binding a container.
- Restarting a service as "the fix" without knowing what broke.
