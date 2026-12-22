<p align="center">
  <img src="assets/logo-144.png" alt="Blast Radius logo" width="120">
</p>

# Blast Radius

**See a pull request's real blast radius before you merge.**

Blast Radius shows software teams what a Bitbucket pull request actually touches, and who should review it, before it is merged. It traces a change from the pull request to its Jira work, past incidents in the same code, related Confluence decisions, the people who own or fixed that code, and the Atlassian goal the work is meant to move. It puts a short, explained summary in the pull request panel, an informational merge check, a weekly Confluence digest, and a Rovo agent.

Built by Kevin Pinard for [Atlassian Codegeist 2026](https://codegeist2026.devpost.com/), **Apps for Software Teams** category.

## Features

| Feature | Where | What it shows |
| --- | --- | --- |
| Risk level with reasons | PR panel, merge check | LOW / MEDIUM / HIGH, with reasons: sensitive paths (payments, auth, migrations, config), diff size, source changes without matching tests, past incidents, open blockers |
| Linked Jira work | PR panel | Jira keys from the title, branch, description and commits, with status and related work |
| Related past incidents | PR panel | Resolved bugs linked to the work or matching the changed files |
| Decisions to read | PR panel | Confluence pages linked from the Jira work or found by search |
| Suggested reviewers | PR panel, merge check, Rovo | Up to 3 people who fixed related incidents, own or last edited the related Confluence docs, are assigned the linked work, or own the code in CODEOWNERS. The author is left out, each gets a one-line reason, and they are suggestions only (never added to the PR) |
| **Goals this PR moves** | PR panel, merge check | The Atlassian goal linked to the Jira work or its epic, with status, target date, and a **draft** goal update (never posted) |
| Blast Radius review | Merge check | Informational custom merge check on push and merge; never blocks |
| Weekly risk digest | Confluence | Weekly page of analyzed PRs, riskiest changes, incidents, decisions, and goals moved |
| **Rovo agent** | Rovo chat | "What's the blast radius of PR 1?" (or a PR link, or a Jira key) returns risk and why, past incidents, docs, the goal with a draft update, and suggested reviewers. Also builds the digest and drafts goal updates. Six actions: `get-blast-radius`, `list-recent-prs`, `check-release-readiness` (GO / CAUTION / HOLD brief), `suggest-reviewers` (ranked reviewers with evidence), `run-risk-digest`, `draft-goal-update` |
| Admin page | Jira settings → Apps | Environment banner, connection code, digest space picker, Build digest now, goal details that sync automatically on open |
| **Command Center** | Jira settings → Apps | Health & diagnostics (cached PRs, HIGH/MEDIUM/LOW counts, open and blocked PRs, last analysis, digest space readiness), a recent pull request risk list, and a **risk policy** (sensitive path patterns and wide-change threshold) that drives live risk scoring |
| **Jira issue panel** | Jira work item | Every analyzed pull request that touches the work item (linked work, parent epic, related work, blocker, or past incident), with risk and reasons, incidents, blockers, Confluence decisions, suggested reviewers, and goals |
| **Risk score breakdown** | PR panel | Itemized 0–100 score with weighted factors (+35 past incidents, +30 open blocker, +15 sensitive path, +10 decisions to check, diff size, tests) behind the risk badge |
| **Copyable review summary** | PR panel | One click shows a copy-ready Markdown review summary, including the draft goal update, for a pull request comment (nothing is posted) |
| Zero-setup mode | PR panel | Works right after install, before Jira is connected, using PR-only risk and CODEOWNERS |

## Screenshots

All screenshots are from the production deployments on real Jira, Confluence, Bitbucket, and Rovo.

**Ask Rovo: Blast Radius agent reports PR #1 as Risk: HIGH, with the reasons, linked Jira work, past incidents, and Confluence decisions**

![Ask Rovo: Blast Radius agent, PR #1 Risk HIGH](docs/screenshots/rovo.png)

**Bitbucket PR #1: Blast Radius panel with Risk: HIGH, linked Jira work, related past incidents, and decisions to read**

![Bitbucket PR panel showing Risk HIGH](docs/screenshots/pr-panel.png)

**Bitbucket PR #1: Goals this PR moves and the draft goal update (draft only, never posted)**

![Goals this PR moves and draft goal update](docs/screenshots/goals.png)

**Bitbucket PR #1: the informational "Blast Radius review" merge check (passes, never blocks merges)**

![Blast Radius review informational merge check](docs/screenshots/merge-check.png)

**Confluence: the weekly risk digest with summary, top risky changes, goals moved, incidents, and decisions**

![Confluence Blast Radius weekly risk digest](docs/screenshots/digest.png)

**Jira admin page (production): connection code (redacted), digest space picker, and synced goal details**

![Jira Blast Radius admin page with the connection code redacted](docs/screenshots/admin.png)

## Architecture

A single Forge app can't combine Bitbucket workspace scopes with Jira or Confluence site scopes, so Blast Radius is two Forge apps connected by a webtrigger.

```text
Bitbucket pull request
  |
  v
PR app  blast-radius-pr  (Bitbucket workspace)        App ID e4e6dcf9-385f-45ec-a193-5c1785e1f2ac
  |- bitbucket:repoPullRequestOverviewPanel   Blast Radius panel (UI Kit)
  |- bitbucket:mergeCheck                     "Blast Radius review" (informational)
  `- bitbucket:workspaceSettingsMenuPage      paste the connection code
  |
  |  POST analyze-pull-request  (Jira keys, changed files, PR facts, PR-only risk)
  |  header: shared secret from the connection code
  v
Context app  blast-radius  (Jira + Confluence site)   App ID c9f33e49-92bf-4dcb-a7b2-ef45dafe7591
  |- webtrigger x4        analyze-pull-request, run-risk-digest-now, sync-goal-details, ask-blast-radius
  |- jira:adminPage       Command Center: health, recent PR risk, connection code, digest, goals, risk policy
  |- jira:issuePanel      Blast Radius on a Jira work item: analyzed PRs that touch it
  |- scheduledTrigger     weekly digest
  |- rovo:agent + action  Blast Radius agent: get-blast-radius, list-recent-prs, check-release-readiness,
                                              suggest-reviewers, run-risk-digest, draft-goal-update
  |
  |- Jira REST      work items, links, JQL incident search, Goals field
  |- Confluence     CQL search, digest page
  `- Teamwork Graph jiraWorkItemGoals (as the admin, when the admin page opens)
```

The PR app reads the pull request, commits, diffstat and CODEOWNERS from the Bitbucket REST API, scores PR-only risk, and, when connected, asks the Context app for Jira and Confluence context. Forge storage is per installation, so the apps don't share storage; each analysis (PR link, Jira keys, changed files, PR-only risk, author) is stored by the Context app for the digest and for the Rovo agent, which has no Bitbucket access of its own. When Rovo is asked about a pull request it finds the stored analysis by PR number, link, Jira key or title and re-runs the Jira/Confluence part so the answer is current; with nothing stored it falls back to a Jira-key analysis.

All four webtriggers require the `x-blast-radius-secret` header. `ask-blast-radius` takes `{ "pullRequest": "PR 1" }` and returns `{ answer }`, the exact markdown the Rovo action returns, so the answer can be checked without Rovo chat.

**Development vs production:** the admin page and the PR panel show which environment they belong to; development writes its own digest page ("… (development)"); the connection code carries its environment and the Bitbucket app rejects a code from the other environment.

**Connecting the apps:** Jira **Settings → Apps → Blast Radius** shows a connection code (`br1.…`) holding the Context app's webtrigger URL and a random per-installation secret kept in Forge secret storage. A Bitbucket workspace admin pastes it in **Workspace settings → Forge apps → Blast Radius**. No environment variables are needed. The digest space is picked on the same Jira page (stored in app storage; falls back to the `DIGEST_SPACE_KEY` variable, then `PAY`).

## Goal tracking: which company goal does this PR move?

The PR panel has a **Goals this PR moves** section. Blast Radius follows the pull request to its Jira work item, then to the Atlassian goal(s) linked in that work item's **Goals** field or in its parent epic's. For each goal it shows the name, status, target date, a link, and how the link was found (for example "via TD-1 (parent epic of TD-2)").

It also drafts the text for the goal's **Write update** box from the analyzed PRs linked to that goal: what merged, what's in review, risk, approvals, open blockers, and a suggested status. The draft appears in the panel and from the Rovo agent. **Blast Radius never posts goal updates or changes goal status;** the goal owner copies the draft.

How it reads goals, and the limits:

- **Goal links:** Jira REST as the app. The Goals field is found by its schema type (`com.atlassian.jira.plugin.system.customfieldtypes:goals`) and returns goal ARIs. This works from the webtrigger the PR app calls.
- **Goal names, status, target dates:** Forge can't request the Goals scope (`read:goal:goals`) yet; `forge lint` rejects it (see [ECO-1420](https://jira.atlassian.com/browse/ECO-1420)). So details live in a small goal directory in Forge storage, filled two ways:
  1. **Jira settings → Apps → Blast Radius → Sync goal details.** This runs the Teamwork Graph curated query `jiraWorkItemGoals` as the signed-in admin (`api.asUser().requestTeamworkGraph`; scopes `read:graph:issue:jira`, `read:graph:goal:atlassian`). Teamwork Graph can't run from a webtrigger because webtriggers have no user, which is why this is a button.
  2. **`scripts/import-goal-details.sh`**, which posts to the secret-protected `sync-goal-details` webtrigger, for teams that read goals with the Goals GraphQL API and an API token.
- Until a goal is synced, the panel still lists it as "Linked goal (details not synced yet)", linking to the Jira work item.

## Repository layout

```text
.github/workflows/    GitHub Actions CI (tests + lint)
SECURITY.md           Security architecture and reporting
LICENSE               MIT License
apps/jira-rovo/       Context app (Jira, Confluence, Rovo)
apps/bitbucket-pr/    PR app (Bitbucket panel, merge check, settings)
demo-seed/            Sample payments service and PR used in the demo
scripts/              import-goal-details.sh
assets/               Logo (64, 144, 512, 1024 px)
docs/
  TESTING.md            Testing instructions for judges
  DEVPOST_SUBMISSION.md Devpost field draft
  VIDEO_SCRIPT.md       Demo video narration script
  SPEC.md               Product and technical spec
  PRIVACY.md            Privacy policy
  SUPPORT.md            Support guide
  MARKETPLACE.md        Marketplace readiness notes (optional bonus)
```

## Setup (from source)

Requirements: Node.js 22+, the Forge CLI (`npm install -g @forge/cli`), and a Forge developer account. You need a Jira + Confluence Cloud site and a Bitbucket Cloud **team** workspace (Forge apps don't run on personal workspaces).

```bash
# Context app
cd apps/jira-rovo
npm ci
forge deploy -e development --non-interactive
forge install -p Jira -s <your-site>.atlassian.net -e development --confirm-scopes --non-interactive
forge install -p Confluence -s <your-site>.atlassian.net -e development --confirm-scopes --non-interactive

# PR app
cd ../bitbucket-pr
npm ci
forge deploy -e development --non-interactive
forge install -p Bitbucket -s https://bitbucket.org/<your-workspace>/ -e development --confirm-scopes --non-interactive   # trailing slash matters
```

Then connect them as described in [Architecture](#architecture), and enable the merge check: a workspace admin turns on **Custom merge checks** in workspace settings, then adds **Blast Radius review** in the repository's settings (leave it *Not required* on Free).

For production, use `-e production`, then enable sharing in the developer console to get installation links.

Judges installing from the installation links should follow [docs/TESTING.md](docs/TESTING.md).

## Tests

```bash
cd apps/jira-rovo && npm test      # 63 tests: goals, reviewers, PR lookup, 6 Rovo actions, risk policy, Command Center, issue panel, release readiness, hardening
cd apps/bitbucket-pr && npm test   # 30 tests: PR risk scoring, risk breakdown, copyable review brief, CODEOWNERS, Jira key filtering, reviewers, connection code, settings
cd apps/bitbucket-pr && npm run lint
```

## Known limitations

- Goal names, status and target dates come from the admin page's goal sync, which runs when a Jira admin opens the page (or from the import script), because Forge doesn't offer the Goals scope yet.
- Teamwork Graph is used for the goal-details sync. The per-PR analysis uses the Jira and Confluence REST and search APIs.
- The Rovo agent answers about pull requests the Bitbucket panel has analyzed at least once (it can't read Bitbucket itself); for others it falls back to Jira-key analysis.
- Reviewer suggestions depend on incidents having assignees or resolvers and pages having owners. On a one-person site they collapse to the author, which Blast Radius reports instead of suggesting nobody silently.
- The merge check is informational and always passes.

## License

MIT License — see [LICENSE](LICENSE).
