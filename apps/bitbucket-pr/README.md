# Blast Radius — PR app (Bitbucket)

Forge app `blast-radius-pr` (app id `e4e6dcf9-385f-45ec-a193-5c1785e1f2ac`), created from the
`bitbucket-pull-request-overview-panel-ui-kit` template. Installed on the Bitbucket team workspace
`blast-radius-kp` (development environment).

## Modules
- `bitbucket:repoPullRequestOverviewPanel` (`blast-radius-panel`): UI Kit panel on the PR overview tab.
  Shows title, source → destination branch, Jira keys parsed from title/branch/description/commits,
  and diffstat totals.
- `bitbucket:mergeCheck` (`blast-radius-check`): informational check on `on-code-pushed` and `on-merge`.
  Always passes; its message lists the detected Jira keys.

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

## Next
Call the Context app webtrigger, post a PR comment on create/update, and show incidents, decisions, and reviewers.

## Connecting to the Context app

The panel and merge check call the Context app's `analyze-pull-request`
webtrigger (Jira/Confluence side) for linked work, past incidents, Confluence
decisions, reviewers, and risk. Configure per environment (values are never
committed):

```sh
# In apps/jira-rovo AND apps/bitbucket-pr (same value in both)
forge variables set --encrypt -e development BLAST_RADIUS_SECRET <shared-secret>
# In apps/bitbucket-pr only (from `forge webtrigger create` in apps/jira-rovo)
forge variables set --encrypt -e development BLAST_RADIUS_URL <webtrigger-url>
```

The webtrigger host must also be listed under `permissions.external.fetch.backend`
in `manifest.yml`. CODEOWNERS is read from the PR's source commit (`CODEOWNERS`,
`.bitbucket/`, `.github/`, or `docs/`).

Teamwork Graph: no generally available Forge query API was usable from a
webtrigger, so the Context app uses Jira and Confluence REST (asApp) as the
fallback with the same output shape.
