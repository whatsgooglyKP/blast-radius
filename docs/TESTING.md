# Blast Radius: testing instructions for judges

Blast Radius is two Atlassian Forge apps that work together:

| App | App ID | Install on | What it adds |
| --- | --- | --- | --- |
| **Blast Radius** (Context app) | `c9f33e49-92bf-4dcb-a7b2-ef45dafe7591` | A Jira + Confluence Cloud site | Jira/Confluence impact analysis, the Jira admin page, the Rovo agent, the weekly Confluence risk digest |
| **Blast Radius PR** (PR app) | `e4e6dcf9-385f-45ec-a193-5c1785e1f2ac` | A Bitbucket Cloud **team/workspace** (Forge apps don't run on personal workspaces) | The pull request overview panel, the "Blast Radius review" merge check, the Bitbucket connection settings page |

**Installation links** (production environment):

- Blast Radius (Jira + Confluence): `<https://developer.atlassian.com/console/install/c9f33e49-92bf-4dcb-a7b2-ef45dafe7591?signature=AYABeImI7CtdsyjlLumWAD%2FmLw4AAAADAAdhd3Mta21zAEthcm46YXdzOmttczp1cy13ZXN0LTI6NzA5NTg3ODM1MjQzOmtleS83MDVlZDY3MC1mNTdjLTQxYjUtOWY5Yi1lM2YyZGNjMTQ2ZTcAuAECAQB4CxqLTo9l4lqXuFjNim1xJM%2Bp%2F3TVP9xHS2BrU5DRRucBL07E4%2B0J4yN14171aukbjgAAAH4wfAYJKoZIhvcNAQcGoG8wbQIBADBoBgkqhkiG9w0BBwEwHgYJYIZIAWUDBAEuMBEEDDrctKfPHoYPDd8NjgIBEIA7Ru8PdQZvdV5v6fmaQ7qzGLp9X11UvFpSgx0MGBM4eEhEU5lnkGSo1CxeOWcQZWO4pDvvZbe4V73oQ3sAB2F3cy1rbXMAS2Fybjphd3M6a21zOmV1LXdlc3QtMTo3MDk1ODc4MzUyNDM6a2V5LzQ2MzBjZTZiLTAwYzMtNGRlMi04NzdiLTYyN2UyMDYwZTVjYwC4AQICAHi9bVMAkme4qVQX1fQHo6ePw3H40A7cGfz7yrmSfBWMXgHOFBUrGFKD%2FrdbVH3piiZGAAAAfjB8BgkqhkiG9w0BBwagbzBtAgEAMGgGCSqGSIb3DQEHATAeBglghkgBZQMEAS4wEQQMb8fNYpDzQiJEC%2BIqAgEQgDtQW0y%2B8%2B%2FbxrVAFNzygb3VSqT89Kz1QNQeLeHS%2BwHx3gLpct6zbYPGnaLpKwWlDYrKQv0TJ5akYW2BQQAHYXdzLWttcwBLYXJuOmF3czprbXM6dXMtZWFzdC0xOjcwOTU4NzgzNTI0MzprZXkvNmMxMjBiYTAtNGNkNS00OTg1LWI4MmUtNDBhMDQ5NTJjYzU3ALgBAgIAeDYASx0XCjkny4iLV6vz%2BKtEGSGT6kdt0QRpkn6D%2FlVEAcggBYweR5I7kTQk7IP095oAAAB%2BMHwGCSqGSIb3DQEHBqBvMG0CAQAwaAYJKoZIhvcNAQcBMB4GCWCGSAFlAwQBLjARBAzHSBtOlkcAlDz84CsCARCAO6LhKWXt3wMGJAkf9WAyHf37ZdxsanMbUjYr7L56f7qDvqogbXsw7IloodWBE4rZwS4tf%2FMjKk60ah9TAgAAAAAMAAAQAAAAAAAAAAAAAAAAAHgrPCLiFDBfQhz2QPZY6Cz%2F%2F%2F%2F%2FAAAAAQAAAAAAAAAAAAAAAQAAADLRIZNjhVM8BWkVrYVXF8s01rZSSGu2%2Bhcn8beEfLiCKnfl94%2BAY81qrU3MNzZRE3PqsTrvgJ5%2FaP7qf88wi%2FXp6hA%3D&product=jira&product=confluence>`
- Blast Radius PR (Bitbucket): `<https://developer.atlassian.com/console/install/e4e6dcf9-385f-45ec-a193-5c1785e1f2ac?signature=AYABeKElgfX1ZRbVBAYxJjna5RgAAAADAAdhd3Mta21zAEthcm46YXdzOmttczp1cy13ZXN0LTI6NzA5NTg3ODM1MjQzOmtleS83MDVlZDY3MC1mNTdjLTQxYjUtOWY5Yi1lM2YyZGNjMTQ2ZTcAuAECAQB4CxqLTo9l4lqXuFjNim1xJM%2Bp%2F3TVP9xHS2BrU5DRRucBO%2BvPDQTUBEuTE5DGQZ3juwAAAH4wfAYJKoZIhvcNAQcGoG8wbQIBADBoBgkqhkiG9w0BBwEwHgYJYIZIAWUDBAEuMBEEDB8eeW5mied4lt81nwIBEIA7hgMUuPyeJxTyG6Vm5UiRdMxNGuTyD3o8hN7mq4WCKiloWhbvsL3RPFJUxTY8weBI3FLZe5FdUWltIQ8AB2F3cy1rbXMAS2Fybjphd3M6a21zOmV1LXdlc3QtMTo3MDk1ODc4MzUyNDM6a2V5LzQ2MzBjZTZiLTAwYzMtNGRlMi04NzdiLTYyN2UyMDYwZTVjYwC4AQICAHi9bVMAkme4qVQX1fQHo6ePw3H40A7cGfz7yrmSfBWMXgHdfU3pUc0Bfsh3V8FiEl04AAAAfjB8BgkqhkiG9w0BBwagbzBtAgEAMGgGCSqGSIb3DQEHATAeBglghkgBZQMEAS4wEQQMTJ5YG3rAqTTxOs5QAgEQgDv7IPpUZZ3eeKOWjjOP3uIZj%2FwkSe%2Bs4sdHxI9%2Bxf8FODWB%2BgUsksUEQnOBTBfpShrJVZCjFNMS2WrtpQAHYXdzLWttcwBLYXJuOmF3czprbXM6dXMtZWFzdC0xOjcwOTU4NzgzNTI0MzprZXkvNmMxMjBiYTAtNGNkNS00OTg1LWI4MmUtNDBhMDQ5NTJjYzU3ALgBAgIAeDYASx0XCjkny4iLV6vz%2BKtEGSGT6kdt0QRpkn6D%2FlVEAc1yNr60Mi2byGtRSduDpgoAAAB%2BMHwGCSqGSIb3DQEHBqBvMG0CAQAwaAYJKoZIhvcNAQcBMB4GCWCGSAFlAwQBLjARBAy6SRD2J79Knij855MCARCAO1jNxt%2BzXOtQEM%2F1V5sMC2MX%2F1KE1ucfmocy4BMxN9gOsoZVETJn94HIRCF%2BMQOMzq%2FieJot%2BV4kvaD4AgAAAAAMAAAQAAAAAAAAAAAAAAAAAABQZ691bdJX24h8pBkL%2BP7%2F%2F%2F%2F%2FAAAAAQAAAAAAAAAAAAAAAQAAADL5%2BEuudbMz2aUTurUAwdFhCLJ8qv9MAbytF4WOJhB%2B18sLtOEcPnFu0SKk0HwKX8LiKz62lWam%2F7d2xlbLYmVbCIo%3D&product=bitbucket>`

You need to be a **site admin** of the Jira/Confluence site and a **workspace admin** of the Bitbucket workspace to install. Setup takes about 15 minutes, most of it creating sample data. The PR app also works on its own, without Jira (see [step 4](#4-see-the-pr-app-before-connecting-jira-zero-setup)).

---

## 1. Install the Context app on Jira and Confluence

1. Open the **Blast Radius (Jira + Confluence)** installation link while signed in as a site admin.
2. Choose your site and install it in **Jira**.
3. Open the same link again and install it in **Confluence** on the same site. The weekly digest writes a Confluence page, so the Confluence install is needed for that part.

**Check:** in Jira, open **Settings (gear) → Apps**. **Blast Radius** appears in the left sidebar under your apps. Open it. You should see:
- A green **production** lozenge next to the title (a development install shows a blue "development" note instead).
- **Connect Bitbucket**, with a connection code starting with `br1.`
- **Weekly risk digest**, with a **Confluence space** picker, **Save**, and **Build digest now**
- **Goals**, which syncs goal details automatically when the page opens and shows when it last synced, plus a **Sync goal details now** button

Opening this page also creates the app's per-installation connection secret.

## 2. Install the PR app on Bitbucket

1. Open the **Blast Radius PR (Bitbucket)** installation link while signed in as a workspace admin.
2. Choose your Bitbucket **workspace** and install.

**Check:** in Bitbucket, open **Workspace settings → Forge apps → Blast Radius**. You should see a **Not connected** lozenge, a text box for the connection code, and **Save and test**.

## 3. Prepare sample data

You can use your own data. Any pull request whose title, branch, description, or commits contain a Jira key (for example `ABC-12`) works. To reproduce our demo, use the sample service under [`demo-seed/`](../demo-seed/) in this repository (if you can't open the repository, any small service with a `CODEOWNERS` file and a payments or checkout folder works the same way):

**Bitbucket repository**
1. Create a repository in your workspace (for example `blast-radius-demo`) and push the contents of `demo-seed/base/` to `main`. It includes a `CODEOWNERS` file.
2. Create a branch `feature/TD-2-save-card-checkout`, copy in the contents of `demo-seed/feature/`, and push it.
3. Open a pull request from that branch to `main` with:
   - Title: `TD-2: Save card at checkout`
   - Description: `Lets customers save a tokenized card at checkout (TD-2).`
   - Changed files: `src/payments/savedCards.js`, `src/server.js`, `test/savedCards.test.js`

**Jira project** (key `TD` in our demo)
| Key | Type | Summary | Links |
| --- | --- | --- | --- |
| TD-1 | Epic | Saved cards at checkout | **Goals** field: an Atlassian goal, e.g. "Increase sales conversion rate" |
| TD-2 | Story | Save card at checkout | Parent: TD-1. Optionally link the Confluence pages below as web links |
| TD-4 | Task | PCI review of card storage | **blocks TD-2**, status not Done |
| TD-6 | Bug | Double charge when checkout retried | Status Done; mention `savedCards`/`payments` or link it to TD-2 |
| TD-7 | Bug | Declined processor response recorded as a successful charge | Status Done; same as TD-6 |

Past incidents are found in two ways: linked bugs/incidents on the PR's work item, and a JQL text search for **resolved Bugs** that mention the changed file names or folders (for example `savedCards.js` or `src/payments`).

**Confluence**
- Create a space for the payments docs (our demo uses key **PAY**, the digest's default; you can pick any space for the digest on the admin page). Add a page or two about the payments code, for example "ADR-007: Never store raw card numbers; store processor tokens only", mentioning TD-2 or `savedCards.js`.

**Atlassian goal (optional)**
- Create a goal in Atlassian Home and link it in the **Goals** field of the epic TD-1 (or of TD-2 itself).

## 4. See the PR app before connecting Jira (zero setup)

Open the pull request's **Overview** tab and find the **Blast Radius** panel.

**Expected:**
- A risk banner (**Risk: LOW / MEDIUM / HIGH**) with reasons based only on the pull request, and the line "Based on pull request only."
- A hint: "Connect Jira for incident and decision context".
- Branch, file count, lines added/removed, and commit count.
- **Linked Jira work** shows the Jira key(s) as tags.
- **Suggested reviewers** from `CODEOWNERS`.

The risk score uses the changed paths (payments, auth, migrations, config), diff size, number of files, and changed source files without a matching test change. Thresholds: high ≥ 4, medium ≥ 2.

## 5. Connect Bitbucket to Jira (one paste)

1. In Jira, open **Settings → Apps → Blast Radius** and copy the **connection code** (`br1.…`). Treat it like a password.
2. In Bitbucket, open **Workspace settings → Forge apps → Blast Radius**, paste the code, and click **Save and test**.

**Expected:** "Connected to <your site>." and a green **Connected** lozenge.

## 6. The pull request panel with Jira and Confluence context

Open the pull request again (refresh).

**Expected on the demo data:**
- **Risk: HIGH** banner, "Based on pull request + Jira + Confluence", with reasons such as:
  - touches payments code (`src/payments`)
  - 1 changed source file has no matching test change (`src/server.js`)
  - past incidents hit this area (TD-6, TD-7)
  - blocked by unfinished work: TD-4 PCI review of card storage
  - Confluence decision pages cover this code
- **Linked Jira work:** TD-2 with its status, plus related work, for example TD-4 "PCI review of card storage" followed by "(TD-2 is blocked by this)".
- **Related past incidents:** TD-6 and TD-7, with how each was matched.
- **Decisions to read (Confluence):** the matching pages, linked.
- **Goals this PR moves:** the goal linked to TD-1, shown as "via TD-1 (parent epic of TD-2)". Until goal details are synced (step 8) it reads **"Linked goal (details not synced yet)"** and links to the Jira work item.
- Under the goal, a **Draft goal update** text block: Shipped / In review / Risks to watch, ending with a suggested status (for example "Suggested status: At risk"). It is a draft only. Blast Radius never posts goal updates or changes a goal's status.
- **Suggested reviewers:** up to 3 people with a one-line reason each, from who fixed or resolved the related incidents, who owns or last edited the related Confluence docs, who is assigned the linked work, and CODEOWNERS. The PR author is always left out. If the author is the only person with that history, the panel names the author and what they did, and points to an ownership/on-call doc when one is related. Suggestions only: reviewers are never added to the PR. The merge check message lists them too.

### Reviewer demo options

On a one-person test site every incident and page belongs to the PR author, so you'll see the author-only message. To see named reviewers, pick one:
1. Add a second (free) Atlassian user to the site and assign them TD-6 or TD-7 (or have them edit the ADR page). Reopen the PR: they appear as "Fixed TD-6 (…)".
2. Open the pull request from a second Bitbucket account: the incidents' assignee is then no longer the author and is suggested.
3. Ask Rovo about a Jira key instead of a PR ("Who should review TD-2?"): with no PR author known, the incident fixers and doc owners are listed.

## 7. The merge check

1. As a workspace admin, enable **Custom merge checks**: **Workspace settings → Workflow → Custom merge checks** (wording may vary slightly).
2. In the repository, open **Repository settings → Custom merge checks**, add **Blast Radius review**, and leave it **Not required**.
3. Open the pull request, or push a commit to it.

**Expected:** "Blast Radius review" passes (it is informational and never blocks) with a message like:
`Blast Radius: HIGH risk. 2 past incident(s), 4 decision doc(s) for TD-2. Moves goal: Increase sales conversion rate (On track). …`

On Bitbucket Free the check can only be informational. On Premium a workspace admin can mark it **Required**.

## 8. Goal details (Teamwork Graph)

Goal links are read from Jira's **Goals** field. Goal names, status, and target dates come from a small goal directory in the app's storage:

1. First open the pull request once so the analysis records which work items hold goals.
2. In Jira, open **Settings → Apps → Blast Radius**. The page syncs goal details automatically (at most every 30 minutes) by running the Teamwork Graph curated query `jiraWorkItemGoals` as you. **Sync goal details now** forces it.

**Expected:** "Last synced … · N goal(s) found", and the goals listed with name, status, and target date. With no analyzed PRs yet, the page explains that goals appear after the first pull request is analyzed. Refresh the pull request: **Goals this PR moves** now shows the goal's name, status lozenge, and target date.

Alternative for automation: `scripts/import-goal-details.sh` posts goal details to the secret-protected `sync-goal-details` webtrigger.

## 9. Weekly risk digest (Confluence)

The digest runs weekly on a schedule. To see it now, open Jira **Settings → Apps → Blast Radius**, pick the **Confluence space** (and **Save**), then click **Build digest now**.

**Expected:** a link to the Confluence page **"Blast Radius weekly risk digest"** in the chosen space (a development install writes "Blast Radius weekly risk digest (development)" so it never overwrites the production page), with **Summary**, **Top risky changes**, **Pull requests analyzed this week**, **Goals moved this week**, **Incidents linked**, and **Decisions referenced**. Only pull requests analyzed in the last 7 days appear.

## 10. Rovo agent

In Jira, open **Rovo** (top bar) → **Agents** → **Blast Radius**. Try the conversation starters:
- **What is the blast radius of PR 1?** (or paste the pull request link, or ask about a Jira key like TD-2): returns the risk and why, linked work and blockers, past incidents, Confluence docs to read, the goal with its draft update, and suggested reviewers. Rovo can't read Bitbucket, so it uses the analysis stored when the PR panel was opened (open the PR once first); for a Jira key with no analyzed PR it analyzes from Jira only and says so.
- **Who should review TD-2?**: the same answer, focused on reviewers.
- **Build this week's risk digest**: runs the digest and returns the page link.
- **Draft a goal update from this week's pull requests**: returns the same draft goal update text as the panel, marked as a draft for the goal owner to review and post.

If Rovo doesn't pick the action, start with "Use get blast radius:" or "Use the draft goal update action:".

All webtriggers require the `x-blast-radius-secret` header. For scripted checks, the `ask-blast-radius` webtrigger takes `{ "pullRequest": "PR 1" }` and returns `{ "answer": "…" }`, the exact text the Rovo action returns.

## Troubleshooting

| Symptom | Fix |
| --- | --- |
| Panel says "Connect Jira for incident and decision context" | Do step 5. |
| "The Jira link stopped working" / **Reconnect Jira** | The code was rotated or the Jira app reinstalled. Copy a fresh code from Jira and paste it again. |
| "Jira and Confluence context is unavailable right now." | Refresh the pull request. |
| Merge check not listed | Enable custom merge checks at workspace level, then add "Blast Radius review" in the repository settings. |
| Digest warns the space doesn't exist | Pick an existing space in the admin page's space picker and **Save**. |
| Goal shows "details not synced yet" | Open the PR once, then open the admin page (it syncs) or click **Sync goal details now** (step 8). |
| Bitbucket rejects the connection code as the wrong environment | Copy the code from the Jira install with the same environment (production with production). |
| Rovo says it couldn't find the pull request | Open the PR in Bitbucket once, or ask with the Jira key. |

## Known limitations

- **Two apps.** Forge can't combine Bitbucket workspace scopes with Jira/Confluence site scopes in one app, so there are two installation links.
- **Goal details.** Forge rejects the Goals scope `read:goal:goals` (ECO-1420, ATLAS-328), and Teamwork Graph queries need a signed-in user, so they can't run from the webtrigger the PR app calls. Goal names/status/target dates therefore come from the admin page's goal sync (Teamwork Graph, as the admin, when the page opens) or the import script.
- **Teamwork Graph use** is currently limited to the goal-details sync. The per-PR analysis reads Jira and Confluence through their REST and search APIs (as the app).
- **Rovo and Bitbucket.** The Context app has no Bitbucket access, so Rovo answers from analyses the PR panel stored; a PR nobody has opened yet is answered from its Jira key only.
- **Reviewers** depend on incidents having assignees/resolvers and pages having owners; on a one-person site they collapse to the author (see Reviewer demo options).
- **Merge check** is informational. It always passes and never blocks a merge.
