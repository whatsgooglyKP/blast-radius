# Blast Radius

Blast Radius shows software teams what a Bitbucket pull request actually touches — and who should review it — before it is merged. It traces a change through Jira work, Confluence decisions, related incidents, and the people who own the code, then surfaces a short, trustworthy summary in the PR, in Rovo, and in the editor via MCP.

This is Kevin's entry for [Codegeist 2026](https://codegeist2026.devpost.com/) in the Apps for Software Teams category. It is a two-app Atlassian Forge project designed to compete for the main prize and the Rovo, Teamwork Graph, MCP, and Marketplace bonus prizes.

**Submission deadline:** Tuesday, December 22, 2026, 3:00 PM ET (12:00 PM PT). Target submit-by date is Friday, December 18, 2026.

The full product and technical spec is in [docs/SPEC.md](docs/SPEC.md).

## Planned two-app layout

A single Forge app cannot mix Bitbucket workspace scopes with Jira or Confluence site scopes, so the product is split across two apps that talk over a webtrigger:

- **Context app** — installed on the Jira and Confluence site. Owns Teamwork Graph reads, the Rovo agent, actions and skill, and the MCP server.
- **PR app** — installed on a Bitbucket Cloud team workspace. Owns the pull request overview panel, the merge check, and PR comment posting.

The PR app sends pull request metadata to the Context app and stores the summary it gets back. Forge storage is per installation, so the apps cannot share a key-value store.

## Goal tracking: which company goal does this PR move?

The PR panel has a **Goals this PR moves** section. Blast Radius follows the pull request to its Jira work item, then to the Atlassian goal(s) linked in that work item's **Goals** field or in its parent epic's. For each goal it shows the name, status (for example On track), target date, a link, and how the link was found (for example "via TD-1 (parent epic of TD-2)").

It also drafts the text for the goal's **Write update** box from every analyzed PR linked to that goal: what merged, what's in review, risk, approvals, open blockers, and a suggested status. The draft appears in the panel and from the Rovo agent ("Draft a goal update"). **Blast Radius never posts goal updates or changes goal status;** the goal owner copies the draft.

How it reads goals, and the limits:

- **Goal links:** Jira REST as the app. The Goals field is found by its schema type (`com.atlassian.jira.plugin.system.customfieldtypes:goals`) and returns goal ARIs. This works from the webtrigger the PR app calls.
- **Goal names, status, target dates:** Forge can't request the Goals GraphQL scope (`read:goal:goals`) yet. `forge lint` rejects it; see [ECO-1420](https://jira.atlassian.com/browse/ECO-1420). So details live in a small goal directory in Forge storage, filled two ways:
  1. **Jira settings → Apps → Blast Radius → Sync goal details.** This runs the Teamwork Graph curated query `jiraWorkItemGoals` as the signed-in admin (`api.asUser().requestTeamworkGraph`, Forge Preview; scopes `read:graph:issue:jira`, `read:graph:goal:atlassian`). Teamwork Graph can't run from a webtrigger, because webtriggers have no user, which is why this is a button.
  2. **`scripts/import-goal-details.sh`**, which posts to the secret-protected `sync-goal-details` webtrigger, for teams that read goals with the Goals GraphQL API and an API token.
- Until a goal is synced, the panel still lists it as "Linked goal (details not synced yet)", linking to the Jira work item.

## Tests

```bash
cd apps/jira-rovo && npm test      # goal linking, status, draft update, digest goal summary
cd apps/bitbucket-pr && npm test   # goal formatting for the panel and merge check
```
