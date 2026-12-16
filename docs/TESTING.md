# Blast Radius: testing instructions for judges

Blast Radius is two Atlassian Forge apps that work together:

| App | App ID | Install on | What it adds |
| --- | --- | --- | --- |
| **Blast Radius** (Context app) | `c9f33e49-92bf-4dcb-a7b2-ef45dafe7591` | A Jira + Confluence Cloud site | Jira/Confluence impact analysis, the Jira admin page, the Rovo agent, the weekly Confluence risk digest |
| **Blast Radius PR** (PR app) | `e4e6dcf9-385f-45ec-a193-5c1785e1f2ac` | A Bitbucket Cloud **team/workspace** (Forge apps don't run on personal workspaces) | The pull request overview panel, the "Blast Radius review" merge check, the Bitbucket connection settings page |

**Installation links** (production environment):

- Blast Radius (Jira + Confluence): `[INSTALL LINK: Context app, to be added after sharing is enabled]`
- Blast Radius PR (Bitbucket): `[INSTALL LINK: PR app, to be added after sharing is enabled]`

You need to be a **site admin** of the Jira/Confluence site and a **workspace admin** of the Bitbucket workspace to install. Setup takes about 15 minutes, most of it creating sample data. The PR app also works on its own, without Jira (see [step 4](#4-see-the-pr-app-before-connecting-jira-zero-setup)).

---

## 1. Install the Context app on Jira and Confluence

1. Open the **Blast Radius (Jira + Confluence)** installation link while signed in as a site admin.
2. Choose your site and install it in **Jira**.
3. Open the same link again and install it in **Confluence** on the same site. The weekly digest writes a Confluence page, so the Confluence install is needed for that part.

**Check:** in Jira, open **Settings (gear) → Apps**. **Blast Radius** appears in the left sidebar under your apps. Open it. You should see:
- **Connect Bitbucket**, with a connection code starting with `br1.`
- **Weekly risk digest**, with a **Build digest now** button
- **Goals**, with a **Sync goal details** button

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
- Create a space with key **PAY** (the digest's default space; see limitations). Add a page or two about the payments code, for example "ADR-007: Never store raw card numbers; store processor tokens only", mentioning TD-2 or `savedCards.js`.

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
- **Suggested reviewers:** up to 3 people, merged from CODEOWNERS and Jira history (people who fixed related incidents or were assigned related work), excluding the PR author, each with a one-line reason. If the PR author is the only owner or Jira assignee, the panel says "Only the author owns this code. Add a second owner to CODEOWNERS."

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
2. In Jira, open **Settings → Apps → Blast Radius** and click **Sync goal details**. This runs the Teamwork Graph curated query `jiraWorkItemGoals` as you.

**Expected:** "Synced N goal(s) from Teamwork Graph", and the goals listed with name, status, and target date. Refresh the pull request: **Goals this PR moves** now shows the goal's name, status lozenge, and target date.

Alternative for automation: `scripts/import-goal-details.sh` posts goal details to the secret-protected `sync-goal-details` webtrigger.

## 9. Weekly risk digest (Confluence)

The digest runs weekly on a schedule. To see it now, open Jira **Settings → Apps → Blast Radius** and click **Build digest now**.

**Expected:** a link to the Confluence page **"Blast Radius weekly risk digest"** in space PAY, with **Summary**, **Top risky changes**, **Pull requests analyzed this week**, **Goals moved this week**, **Incidents linked**, and **Decisions referenced**. Only pull requests analyzed in the last 7 days appear.

## 10. Rovo agent

In Jira, open **Rovo** (top bar) → **Agents** → **Blast Radius**. Try the conversation starters:
- **Build this week's risk digest**: runs the digest and returns the page link.
- **Draft a goal update from this week's pull requests**: returns the same draft goal update text as the panel, marked as a draft for the goal owner to review and post.

If Rovo doesn't pick the action, start with "Use the draft goal update action:".

## Troubleshooting

| Symptom | Fix |
| --- | --- |
| Panel says "Connect Jira for incident and decision context" | Do step 5. |
| "The Jira link stopped working" / **Reconnect Jira** | The code was rotated or the Jira app reinstalled. Copy a fresh code from Jira and paste it again. |
| "Jira and Confluence context is unavailable right now." | Refresh the pull request. |
| Merge check not listed | Enable custom merge checks at workspace level, then add "Blast Radius review" in the repository settings. |
| Digest error "Confluence space PAY not found" | Create a space with key PAY (see limitations). |
| Goal shows "details not synced yet" | Open the PR once, then click **Sync goal details** (step 8). |

## Known limitations

- **Two apps.** Forge can't combine Bitbucket workspace scopes with Jira/Confluence site scopes in one app, so there are two installation links.
- **Goal details.** Forge rejects the Goals scope `read:goal:goals` (ECO-1420, ATLAS-328), and Teamwork Graph queries need a signed-in user, so they can't run from the webtrigger the PR app calls. Goal names/status/target dates therefore come from the admin **Sync goal details** button (Teamwork Graph, as the admin) or the import script.
- **Teamwork Graph use** is currently limited to the goal-details sync. The per-PR analysis reads Jira and Confluence through their REST and search APIs (as the app).
- **Rovo.** The `log-pull-request` action only records the pull request reference and replies that analysis is "coming soon". The digest and draft-goal-update actions do real work.
- **Digest space.** The digest writes to Confluence space `PAY` unless the `DIGEST_SPACE_KEY` app variable is set by the developer.
- **Merge check** is informational. It always passes and never blocks a merge.
