# Blast Radius: Devpost submission draft

Draft for [Codegeist 2026](https://codegeist2026.devpost.com/). Category: **Apps for Software Teams**.
Deadline: Tue Dec 22, 2026, 12:00 PM PT (3:00 PM ET). Items in `[brackets]` need Kevin's input.

---

## Project name

Blast Radius

## Tagline (elevator pitch)

See a pull request's real blast radius (risk, past incidents, decisions, reviewers, and the company goal it moves) before you merge.

## Installation links

- Blast Radius, Context app for Jira + Confluence (App ID `c9f33e49-92bf-4dcb-a7b2-ef45dafe7591`): <https://developer.atlassian.com/console/install/c9f33e49-92bf-4dcb-a7b2-ef45dafe7591?signature=AYABeImI7CtdsyjlLumWAD%2FmLw4AAAADAAdhd3Mta21zAEthcm46YXdzOmttczp1cy13ZXN0LTI6NzA5NTg3ODM1MjQzOmtleS83MDVlZDY3MC1mNTdjLTQxYjUtOWY5Yi1lM2YyZGNjMTQ2ZTcAuAECAQB4CxqLTo9l4lqXuFjNim1xJM%2Bp%2F3TVP9xHS2BrU5DRRucBL07E4%2B0J4yN14171aukbjgAAAH4wfAYJKoZIhvcNAQcGoG8wbQIBADBoBgkqhkiG9w0BBwEwHgYJYIZIAWUDBAEuMBEEDDrctKfPHoYPDd8NjgIBEIA7Ru8PdQZvdV5v6fmaQ7qzGLp9X11UvFpSgx0MGBM4eEhEU5lnkGSo1CxeOWcQZWO4pDvvZbe4V73oQ3sAB2F3cy1rbXMAS2Fybjphd3M6a21zOmV1LXdlc3QtMTo3MDk1ODc4MzUyNDM6a2V5LzQ2MzBjZTZiLTAwYzMtNGRlMi04NzdiLTYyN2UyMDYwZTVjYwC4AQICAHi9bVMAkme4qVQX1fQHo6ePw3H40A7cGfz7yrmSfBWMXgHOFBUrGFKD%2FrdbVH3piiZGAAAAfjB8BgkqhkiG9w0BBwagbzBtAgEAMGgGCSqGSIb3DQEHATAeBglghkgBZQMEAS4wEQQMb8fNYpDzQiJEC%2BIqAgEQgDtQW0y%2B8%2B%2FbxrVAFNzygb3VSqT89Kz1QNQeLeHS%2BwHx3gLpct6zbYPGnaLpKwWlDYrKQv0TJ5akYW2BQQAHYXdzLWttcwBLYXJuOmF3czprbXM6dXMtZWFzdC0xOjcwOTU4NzgzNTI0MzprZXkvNmMxMjBiYTAtNGNkNS00OTg1LWI4MmUtNDBhMDQ5NTJjYzU3ALgBAgIAeDYASx0XCjkny4iLV6vz%2BKtEGSGT6kdt0QRpkn6D%2FlVEAcggBYweR5I7kTQk7IP095oAAAB%2BMHwGCSqGSIb3DQEHBqBvMG0CAQAwaAYJKoZIhvcNAQcBMB4GCWCGSAFlAwQBLjARBAzHSBtOlkcAlDz84CsCARCAO6LhKWXt3wMGJAkf9WAyHf37ZdxsanMbUjYr7L56f7qDvqogbXsw7IloodWBE4rZwS4tf%2FMjKk60ah9TAgAAAAAMAAAQAAAAAAAAAAAAAAAAAHgrPCLiFDBfQhz2QPZY6Cz%2F%2F%2F%2F%2FAAAAAQAAAAAAAAAAAAAAAQAAADLRIZNjhVM8BWkVrYVXF8s01rZSSGu2%2Bhcn8beEfLiCKnfl94%2BAY81qrU3MNzZRE3PqsTrvgJ5%2FaP7qf88wi%2FXp6hA%3D&product=jira&product=confluence>
- Blast Radius PR, PR app for Bitbucket (App ID `e4e6dcf9-385f-45ec-a193-5c1785e1f2ac`): <https://developer.atlassian.com/console/install/e4e6dcf9-385f-45ec-a193-5c1785e1f2ac?signature=AYABeKElgfX1ZRbVBAYxJjna5RgAAAADAAdhd3Mta21zAEthcm46YXdzOmttczp1cy13ZXN0LTI6NzA5NTg3ODM1MjQzOmtleS83MDVlZDY3MC1mNTdjLTQxYjUtOWY5Yi1lM2YyZGNjMTQ2ZTcAuAECAQB4CxqLTo9l4lqXuFjNim1xJM%2Bp%2F3TVP9xHS2BrU5DRRucBO%2BvPDQTUBEuTE5DGQZ3juwAAAH4wfAYJKoZIhvcNAQcGoG8wbQIBADBoBgkqhkiG9w0BBwEwHgYJYIZIAWUDBAEuMBEEDB8eeW5mied4lt81nwIBEIA7hgMUuPyeJxTyG6Vm5UiRdMxNGuTyD3o8hN7mq4WCKiloWhbvsL3RPFJUxTY8weBI3FLZe5FdUWltIQ8AB2F3cy1rbXMAS2Fybjphd3M6a21zOmV1LXdlc3QtMTo3MDk1ODc4MzUyNDM6a2V5LzQ2MzBjZTZiLTAwYzMtNGRlMi04NzdiLTYyN2UyMDYwZTVjYwC4AQICAHi9bVMAkme4qVQX1fQHo6ePw3H40A7cGfz7yrmSfBWMXgHdfU3pUc0Bfsh3V8FiEl04AAAAfjB8BgkqhkiG9w0BBwagbzBtAgEAMGgGCSqGSIb3DQEHATAeBglghkgBZQMEAS4wEQQMTJ5YG3rAqTTxOs5QAgEQgDv7IPpUZZ3eeKOWjjOP3uIZj%2FwkSe%2Bs4sdHxI9%2Bxf8FODWB%2BgUsksUEQnOBTBfpShrJVZCjFNMS2WrtpQAHYXdzLWttcwBLYXJuOmF3czprbXM6dXMtZWFzdC0xOjcwOTU4NzgzNTI0MzprZXkvNmMxMjBiYTAtNGNkNS00OTg1LWI4MmUtNDBhMDQ5NTJjYzU3ALgBAgIAeDYASx0XCjkny4iLV6vz%2BKtEGSGT6kdt0QRpkn6D%2FlVEAc1yNr60Mi2byGtRSduDpgoAAAB%2BMHwGCSqGSIb3DQEHBqBvMG0CAQAwaAYJKoZIhvcNAQcBMB4GCWCGSAFlAwQBLjARBAy6SRD2J79Knij855MCARCAO1jNxt%2BzXOtQEM%2F1V5sMC2MX%2F1KE1ucfmocy4BMxN9gOsoZVETJn94HIRCF%2BMQOMzq%2FieJot%2BV4kvaD4AgAAAAAMAAAQAAAAAAAAAAAAAAAAAABQZ691bdJX24h8pBkL%2BP7%2F%2F%2F%2F%2FAAAAAQAAAAAAAAAAAAAAAQAAADL5%2BEuudbMz2aUTurUAwdFhCLJ8qv9MAbytF4WOJhB%2B18sLtOEcPnFu0SKk0HwKX8LiKz62lWam%2F7d2xlbLYmVbCIo%3D&product=bitbucket>

## App IDs

| App | App ID |
| --- | --- |
| Blast Radius (Jira, Confluence, Rovo) | `c9f33e49-92bf-4dcb-a7b2-ef45dafe7591` |
| Blast Radius PR (Bitbucket) | `e4e6dcf9-385f-45ec-a193-5c1785e1f2ac` |

## Testing instructions

Paste or link [docs/TESTING.md](TESTING.md). It covers both installation links, installing on Jira, Confluence and a Bitbucket workspace, sample data (with the demo service in `demo-seed/`), connecting the apps with one pasted code, and the expected result for each feature.

## Video demo link

`[YouTube link, public, under 5 minutes]`

---

## Inspiration

A pull request diff shows *what* changed, but not *what it touches*. The reviewer can't see from the diff that the same payments code caused two incidents last quarter, that a Confluence decision says never to store raw card numbers, that a PCI review still blocks the story, or which company goal the work is meant to move. That context is spread across Bitbucket, Jira, Confluence and Atlassian Goals, and reviewers have to go looking for it. We wanted the pull request itself to show its blast radius.

## What it does

Blast Radius adds an impact summary to every Bitbucket pull request:

- **Risk level with reasons.** A LOW / MEDIUM / HIGH rating with plain-language reasons: sensitive areas (payments, auth, migrations, config), diff size, changed source files without a matching test change, past incidents in the same area, and unfinished work that blocks the linked Jira work.
- **Linked Jira work.** Jira keys are read from the PR title, branch, description and commits, then shown with status, plus related work items and how they relate (for example "is blocked by").
- **Related past incidents.** Resolved bugs linked to the work, or found by searching Jira for the changed file names and folders.
- **Decisions to read.** Confluence pages linked from the Jira work or found by Confluence search.
- **Suggested reviewers.** Up to three people with a one-line reason each: who fixed or resolved the related incidents, who owns or last edited the related Confluence docs, who is assigned the work, and CODEOWNERS. The author is left out, and they are suggestions only; Blast Radius never adds reviewers.
- **Goals this PR moves.** Follows the PR to its Jira work item and its parent epic, reads the **Goals** field, and shows the Atlassian goal's name, status, target date and link. It also drafts a goal update (Shipped / In review / Risks to watch, plus a suggested status) for the goal owner to copy. **It never posts goal updates or changes goal status.**
- **Merge check.** An informational "Blast Radius review" custom merge check that reports the same risk, incident, decision and goal summary on every push and on merge. It never blocks a merge.
- **Weekly risk digest.** A Confluence page, "Blast Radius weekly risk digest", rebuilt every week (or on demand) from the pull requests analyzed that week, including a "Goals moved this week" section.
- **Rovo agent.** Ask the "Blast Radius" agent "What's the blast radius of PR 1?", paste a pull request link, or name a Jira key, and it answers with the risk and why, past incidents, Confluence docs, the goal at risk with a draft update, and suggested reviewers. It also builds the weekly digest and drafts goal updates on request.
- **One admin page.** Jira settings show which environment the install is, the connection code, a Confluence space picker for the digest, and goal details that sync automatically when the page opens.
- **Zero-setup start.** Right after install, before Jira is connected, the PR panel and merge check already rate risk from the pull request itself and suggest CODEOWNERS reviewers.

## How we built it

Two Forge apps, because a Forge manifest can't combine Bitbucket workspace scopes with Jira/Confluence site scopes:

- **Context app (`blast-radius`, Jira + Confluence)**, Forge modules:
  - `webtrigger` ×4, all protected by a shared-secret header: `analyze-pull-request` (called by the PR app), `run-risk-digest-now`, `sync-goal-details`, and `ask-blast-radius` (returns the Rovo answer for scripted checks).
  - `jira:adminPage`: the Blast Radius admin page (UI Kit) with the environment banner, connection code, digest space picker, **Build digest now**, and automatic goal sync.
  - `scheduledTrigger` (weekly): builds the digest page.
  - `rovo:agent` "Blast Radius" with three `action` modules: `get-blast-radius` (finds the stored analysis by PR number, link, Jira key or title, re-runs the Jira/Confluence analysis, and returns a formatted answer), `run-risk-digest`, `draft-goal-update`.
  - Reads Jira REST (issues, links, JQL search, the Goals field found by its schema type) and Confluence REST/CQL as the app. Writes the digest with the Confluence page API.
- **PR app (`blast-radius-pr`, Bitbucket)**, Forge modules:
  - `bitbucket:repoPullRequestOverviewPanel`: the Blast Radius panel (UI Kit).
  - `bitbucket:mergeCheck` "Blast Radius review" on `on-code-pushed` and `on-merge`.
  - `bitbucket:workspaceSettingsMenuPage`: where an admin pastes the connection code.
  - Reads the pull request, commits, diffstat and CODEOWNERS through the Bitbucket REST API as the app, and calls the Context app's webtrigger (egress limited to `*.webtrigger.atlassian.app`).
- **Connecting the apps:** the Jira admin page builds a connection code (`br1.…`) from the Context app's webtrigger URL and a random per-installation secret kept in Forge secret storage. A Bitbucket workspace admin pastes it once; the PR app validates it, tests it, and stores it in Forge secret storage.
- **Teamwork Graph:** opening the admin page (or **Sync goal details now**) runs the curated query `jiraWorkItemGoals` as the signed-in admin (`api.asUser().requestTeamworkGraph`) to fill in goal names, status and target dates.
- **Reviewers:** incident assignees and resolvers (from the Jira changelog), Confluence page owners and last editors (Confluence v2 API), and story assignees, weighted and merged with CODEOWNERS in the PR app; the author is excluded by Atlassian account ID.
- **Storage:** Forge KVS keeps the latest analysis per pull request (changed files, PR-only risk and author included, for the digest and Rovo; pruned after 60 days), the goal directory, and admin settings (digest space, last goal sync).
- **Dev vs prod:** both apps detect their environment; development writes its own digest page, and the connection code carries its environment so a development Bitbucket install can't connect to production Jira.
- **Tests:** 32 unit tests with `node --test` (23 in the Context app, 9 in the PR app): goal linking and drafts, reviewer ranking and author exclusion, PR lookup from chat text, the Rovo answer format, digest settings, reviewer merging, and the connection-code environment check.

## Challenges we ran into

- **Two apps, one product.** Keeping the Bitbucket and Jira sides in sync across a webtrigger, with separate Forge storage per installation.
- **Goal details.** Forge rejects the Goals scope `read:goal:goals` (`forge lint`; ECO-1420, ATLAS-328), and Jira REST only returns goal IDs. Teamwork Graph needs a signed-in user, so it can't run inside the webtrigger that serves pull requests. We added a goal directory filled by the admin's Teamwork Graph sync or an authenticated import, and show "Linked goal (details not synced yet)" until then.
- **Setup without secrets in config.** Early versions needed developer environment variables to connect the apps. We replaced that with the one-paste connection code.
- **Useful before setup.** The PR app scores risk from the pull request alone, so it's useful even if Jira is never connected.

## Accomplishments that we're proud of

- An end-to-end path from a Bitbucket pull request to Jira work, past incidents, Confluence decisions, reviewers, and the Atlassian goal behind the work.
- Risk explanations a reviewer can read in seconds, with each reason tied to a concrete file, incident, or blocker.
- Goal updates that stay drafts: the app helps the goal owner without ever posting for them.
- A one-paste connection between two Forge apps, with no environment variables for customers.

## What we learned

- How Forge scopes differ between Bitbucket workspaces and Jira/Confluence sites, and how to design around that with webtriggers.
- How Jira stores goal links (the Goals custom field and goal ARIs), and the current limits on reading goal details from Forge.
- How Teamwork Graph curated queries run in user context, and why that matters for background calls.
- How Bitbucket custom merge checks are enabled and what "informational" means on the Free plan.

## What's next for Blast Radius

- Use Teamwork Graph for more of the per-PR context as Forge support allows, and fill goal details automatically when goal scopes become available to Forge.
- Let Rovo read Bitbucket directly (instead of stored analyses) when a single app can hold both scopes.
- Post an optional PR summary comment, and explore an MCP tool so editors can ask for a pull request's blast radius.

## How it meets the main technology requirement

Blast Radius is built on **Atlassian Forge** and integrates with **Bitbucket** (pull request panel, merge check, workspace settings page), **Jira** (work items, links, incidents, Goals field, admin page), **Confluence** (decision pages and the weekly digest), **Rovo** (agent and actions), and **Teamwork Graph** (goal details sync).

## Why it fits Apps for Software Teams

Blast Radius is for developers and reviewers. It sits where they already work, the Bitbucket pull request, and gives them the context to ship with confidence: a smarter code review that knows the Jira history, the incidents, the decisions, the right reviewers, and the business goal behind the change.

## Built during the submission period

Blast Radius was built during the Codegeist 2026 submission period (which opened Oct 27, 2026). The repository's first commits are dated Nov 16, 2026, and all app code was written after that. `[Kevin: confirm.]`

## Bonus prizes (optional)

- **Best Agents (Rovo):** the Context app includes a `rovo:agent` with `action` modules. Ask it for a pull request's blast radius in plain language and it returns the full analysis with reviewers and a draft goal update; it also builds the digest and drafts goal updates.
- **Best apps with Teamwork Graph integration:** goal details are synced with the Teamwork Graph curated query `jiraWorkItemGoals`.
- **Best Marketplace published app:** only if a listing is submitted. Not required.
- **Best app with Atlassian MCP:** not applicable; there is no `rovo:mcp` module.

## Built with (suggested)

`atlassian-forge`, `forge-ui-kit`, `bitbucket-cloud`, `jira`, `confluence`, `rovo`, `teamwork-graph`, `atlassian-goals`, `javascript`, `node.js`, `react`

## Category

Apps for Software Teams
