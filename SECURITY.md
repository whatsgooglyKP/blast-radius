# Security Policy

## Architecture & Data Residency
Blast Radius runs 100% on Atlassian's Forge platform (`nodejs24.x`, `arm64`). It operates **no external backend servers** and sends no customer data outside Atlassian Cloud.

## Authentication Between Forge Apps
Because Forge isolates Bitbucket workspace scopes from Jira/Confluence site scopes, the Bitbucket PR app communicates with the Jira/Confluence Context app over a Forge webtrigger secured by a per-installation connection code (`br1.<base64url JSON>`):

- **Secret generation & storage:** Each Jira installation generates a 256-bit cryptographically random secret (`crypto.randomBytes(32)`) stored exclusively in Forge secret storage (`kvs.setSecret` / `kvs.getSecret`). Secrets are never stored in plain KVS, source code, or logs.
- **Constant-time verification:** All four Context-app webtriggers require the `x-blast-radius-secret` header and verify it with `crypto.timingSafeEqual` (`apps/jira-rovo/src/lib/connection.js`).
- **SSRF protection:** The Bitbucket PR app validates that any pasted connection code uses `https://` and strictly matches `^[a-z0-9-]+\.webtrigger\.atlassian\.app$` before saving or calling it (`apps/bitbucket-pr/src/lib/connectionCode.js`).
- **Environment isolation:** Connection codes embed the Forge environment (`PRODUCTION` / `DEVELOPMENT` / `STAGING`), and the PR app refuses cross-environment links.
- **Key rotation:** Jira admins can rotate the connection code at any time from **Settings → Apps → Blast Radius**, immediately invalidating the previous secret.

## Input Hygiene & Output Escaping
- **JQL/CQL safety:** Jira issue keys are validated against `/^[A-Z][A-Z0-9_]{1,15}-\d+$/` before query interpolation, and text search terms strip quotes, backslashes, and control characters.
- **Confluence XHTML & Markdown safety:** All dynamic text in Confluence storage-format digests is HTML-escaped, and all rendered links in both Confluence digests and Rovo Markdown responses are restricted to `http://` and `https://` URLs.

## Least-Privilege Scopes & Human-in-the-Loop Guardrails
- **Bitbucket PR app:** Read-only Bitbucket scopes (`read:pullrequest:bitbucket`, `read:repository:bitbucket`, `read:workspace:bitbucket`), `storage:app`, and egress restricted solely to `*.webtrigger.atlassian.app`.
- **Context app (Jira/Confluence/Rovo):** Read-only Jira, Confluence, and Teamwork Graph scopes plus `write:page:confluence` strictly for the weekly risk digest page.
- **No silent mutations:** Suggested reviewers are never auto-added to PRs; Atlassian Goal updates are strictly drafts; the Bitbucket merge check is informational and fails open.

## Reporting a Vulnerability
If you discover a security issue, please email **KP@kevinpinard.studio** with reproduction details. Please do not open a public GitHub issue for undisclosed vulnerabilities.
