# Blast Radius — PR app (Bitbucket)

Forge app `blast-radius-pr` (app id `e4e6dcf9-385f-45ec-a193-5c1785e1f2ac`), created from the
`bitbucket-pull-request-overview-panel-ui-kit` template. Installed on the Bitbucket team workspace
`blast-radius-kp` (development environment).

## Modules
- `bitbucket:repoPullRequestOverviewPanel` (`blast-radius-panel`): UI Kit panel on the PR overview tab.
  Shows the risk banner, branch and diffstat, linked Jira work, past incidents, Confluence decisions,
  **Goals this PR moves** (goal name, status, target date, link, and a copy-ready draft goal update),
  and suggested reviewers.
- `bitbucket:mergeCheck` (`blast-radius-check`): informational check on `on-code-pushed` and `on-merge`.
  Always passes; its message gives the risk level, incident and decision counts, and the goal(s) the PR moves.

Both read the PR through `api.asApp().requestBitbucket` (`src/lib/prContext.js`).
Scopes: `read:pullrequest:bitbucket`, `read:repository:bitbucket`.

## Enable the merge check
A workspace admin must turn on **Custom merge checks** in workspace settings, then enable
"Blast Radius review" on the repo (leave it *Not required* on Free; Premium can make it Required).

## Commands
```
forge lint
forge deploy -e development --non-interactive
forge install -p Bitbucket -s https://bitbucket.org/blast-radius-kp/ -e development --non-interactive  # trailing slash matters
forge logs -e development
```

## Tests
`npm test` (node --test) covers the goal formatting used by the panel and merge check.

## Connecting to the Context app

**Zero setup:** right after install, the panel and merge check work on their
own. They rate risk from changed paths (payments, auth, migrations, config),
diff size, and source files without matching tests, and suggest reviewers from
CODEOWNERS. The panel shows a one-line "Connect Jira for incident and decision
context" hint.

**Connecting Jira (one paste, no variables):**
1. Jira → Settings → Apps → **Blast Radius** (Context app admin page) shows a
   connection code (`br1.…`). It holds the `analyze-pull-request` webtrigger URL
   from `webTrigger.getUrl()` plus a per-installation secret kept in Forge secret
   storage. "Rotate code" invalidates it.
2. Bitbucket → Workspace settings → Forge apps → **Blast Radius** → paste →
   **Save and test**. The code is validated (must point at
   `*.webtrigger.atlassian.app`), tested, and stored with Forge secret storage.

**URL expiry:** Atlassian documents runtime webtrigger URLs as stable per app +
site + product + environment, and they survive redeploys. Only CLI-created HMAC
keys can expire, and we don't use those. If the Context app is reinstalled or the
code is rotated, the panel shows "The Jira link stopped working" (on 401/404/410)
and the admin pastes a fresh code.

**Developer override:** `BLAST_RADIUS_URL` / `BLAST_RADIUS_SECRET` Forge variables
(encrypted) are used only when no code has been saved. The Context app also
accepts its own `BLAST_RADIUS_SECRET` variable. Don't use these in production.

Teamwork Graph: no generally available Forge query API was usable from a
webtrigger, so the Context app uses Jira and Confluence REST (asApp) as the
fallback with the same output shape.
