# Blast Radius — Codegeist 2026 Spec

Product and technical spec for Kevin's Codegeist 2026 entry: a two-app Forge project that shows what a Bitbucket pull request touches, and who should review it, before merge. Researched against official docs as of November 16, 2026.

| | |
| --- | --- |
| **Hackathon** | Codegeist 2026, Apps for Software Teams |
| **Deadline** | Tue Dec 22, 2026, 3:00 PM ET (12:00 PM PT) |
| **Submit-by buffer** | Fri Dec 18, 2026 |
| **Stack** | Two Forge apps, Node/TypeScript, UI Kit |
| **Judging** | Pass/fail, then 20% each: tech, design, impact, innovation, presentation |

## Contents

- [Problem and user](#problem-and-user)
- [What the docs change about the design](#what-the-docs-change-about-the-design)
- [Demo storyline](#demo-storyline) (current shot list: [DEMO_VIDEO_PLAN.md](DEMO_VIDEO_PLAN.md))
- [Feature scope](#feature-scope)
- [Architecture](#architecture)
- [Goal tracking](#goal-tracking-added-12042026)
- [Bonus-prize mapping](#bonus-prize-mapping)
- [Risks and fallbacks](#risks-and-fallbacks)
- [Five-week plan](#five-week-plan)
- [Tuesday, Nov 17 tasks](#tuesday-nov-17-tasks)
- [Official references](#official-references)

## Problem and user

Software teams still merge pull requests with only the diff and a couple of reviewers in view. The real blast radius lives somewhere else: the Jira work this code fulfills, the Confluence decision that said not to touch a path, the last incident in the same service, and the people who actually own it. A change that looks small in Bitbucket can be dangerous in context.

The user is a developer or reviewer on a software team that already uses Jira, Confluence, and Bitbucket Cloud. They want a short, trustworthy answer before merge: what this touches, how serious it is, and who should look. The same answer should be available in the PR, in Rovo, and from Cursor or Claude via MCP, so they do not have to leave the editor to ask `what breaks if I change this?`

## What the docs change about the design

> **Build this as two Forge apps, not one.**
>
> A Forge manifest still cannot mix Bitbucket workspace scopes with Jira or Confluence site scopes. The official demo site from `forge site provision` includes Jira, Confluence, Jira Service Management, Rovo Enterprise, and Studio, with 90 days of seeded data, but not Bitbucket. Bitbucket needs a separate team workspace (Forge apps do not run on personal workspaces). Confirm with organizers at the Tue Nov 17, 12:00 PM ET live Q&A that two installation links in one Devpost entry are acceptable; the rules ask for an installation link and setup steps, and do not state a limit of one.

Several features we need are Preview, not EAP: no special enrollment, fully supported, but still subject to shorter deprecation windows. Official module names to use in the manifest are `rovo:agent`, `action` (Codegeist copy sometimes says `rovo:action`; the docs use `action`), `rovo:skill` (Preview), and `rovo:mcp` (Preview). Teamwork Graph consumption is also Preview. New apps cannot send raw Cypher at runtime; they must use curated queries or a persisted Cypher query registered ahead of time. Curated queries can go from a Jira work item to linked pull requests, and from a user to that user's pull requests, but there is no curated query that starts at a pull request and walks to issues, Confluence pages, or incidents. That hop is a persisted query, with a REST and search fallback if the graph is thin.

## Demo storyline

Public YouTube video, under 5 minutes. Judges are not required to watch past that. Times are a shooting script, not on-screen labels.

1. **0:00–0:25 — The problem.** A narrator opens on a "small" checkout refactor PR. The diff looks harmless. Cut to a past incident and an ADR that already decided this path was fragile. One sentence: reviewers cannot see that from the diff alone.

2. **0:25–1:20 — The PR experience.** Open the same PR in Bitbucket. The Blast Radius overview panel and an automatic PR comment list linked Jira work, the Confluence decision, a related incident or bug, and suggested reviewers with a one-line why for each person. No typing required.

3. **1:20–1:50 — The merge check.** Show the informational custom merge check flagging high blast radius and a missing suggested reviewer. Say clearly that this warns on Free plans, and that a workspace admin on Bitbucket Premium can mark the same check Required so it blocks merge.

4. **1:50–3:10 — The editor, via MCP.** Switch to Cursor or Claude. Ask "what breaks if I change this?" against the Forge-exposed MCP tool. The same graph-backed summary appears in the editor. Mention that a site admin must enable external MCP tools for the app in Atlassian Administration; that step is in the judge instructions.

5. **3:10–4:20 — The Rovo agent.** In Jira or Rovo Chat, ask the Blast Radius agent about the same change or @-mention it on the linked work item. The agent uses the analyze-change action and skill, not a canned reply, and offers the suggested reviewers.

6. **4:20–5:00 — Close.** Restate the user, the problem, and why a plain LLM wrapper cannot do this without Teamwork Graph plus product APIs. One screen listing the four bonus modules used. Thank the judges and point to the install links.

## Feature scope

| Capability | MVP | Stretch |
| --- | --- | --- |
| PR summary | On PR create or update, post a comment and show a UI Kit overview panel: linked work, decisions, related bugs or incidents, suggested reviewers | File-level owners, historically changed-together files, severity scoring |
| Merge check | Informational `bitbucket:mergeCheck` on `on-code-pushed` and `on-merge`, so it runs on Free plans | Document the Premium Required path; do not depend on it for the judged demo |
| Rovo | `rovo:agent` plus read-only `action` modules and a `rovo:skill` playbook that orchestrates them | Assignable-agent flow on a Jira work item if it stays simple |
| MCP | One `rovo:mcp` server exposing the same analyze and reviewer actions to Cursor or Claude | A public `skill.md` that third-party agents can add, as the Resources page allows |
| Teamwork Graph | Consume the Preview API: curated queries where they fit, plus one persisted Cypher query from a pull request to work items and pages | Optional `graph:connector` to write analysis back into the graph |
| Fallback path | If the graph has no code links, parse issue keys from the PR title, description, and commits, then use Jira REST, Confluence search, and the Bitbucket API | Richer ownership heuristics once the fallback is solid |
| Judge setup | Two install links, a short setup doc, and a seeded demo project | A Bitbucket repo settings page to paste the Context app webtrigger URL |
| Marketplace | List the Context app, or submit it for listing, around Dec 7; include the listing or review-ticket link | Informational Bitbucket listing if time allows; Bitbucket apps can stay installable via the developer console |

Keep the stack boring on purpose. Kevin has about a year of programming experience and often builds from a phone with this assistant, so both apps stay on Forge, TypeScript, and UI Kit. No Custom UI, no Forge Remote, no separate backend. The assistant runs the CLI; Kevin handles accounts, admin clicks, the live session, and the recorded demo.

## Architecture

Split the product across two Forge apps that talk over a webtrigger. The Context app is installed on the Jira and Confluence site (the provisioned demo site). It owns Teamwork Graph reads, Rovo, and MCP, because those APIs are site-scoped. The PR app is installed on a Bitbucket Cloud team workspace. It owns the pull request UI, the merge check, and comment posting. The PR app sends PR metadata to the Context app and stores the summary it gets back; Forge storage is per installation, so the apps cannot share a key-value store.

```text
Developer (PR, Rovo, or Cursor)
  │ opens or updates a PR
  ▼
PR app (Bitbucket workspace)
  │ webtrigger: PR payload
  ▼
Context app (Jira + Confluence site)
  ├─ curated + persisted queries → Teamwork Graph (Preview, asUser only)
  ├─ if the graph is thin - - - → Fallback APIs (Jira, Confluence, Bitbucket)
  │
  ├─ summary JSON ──────────────→ PR app → Surfaces: panel, comment, merge check
  └─ Rovo actions and MCP tools ─→ Surfaces: agent, MCP
Developer asks in chat or the editor → Surfaces
```

Data flow: a `trigger` on `avi:bitbucket:created:pullrequest` and `avi:bitbucket:updated:pullrequest` collects title, description, commits, changed files, and author. The Context app first tries a persisted Cypher query from `ExternalPullRequest` across the documented `Content entity links entity` relationship to Jira work items and Confluence pages. It then uses curated fields such as `jiraWorkItemLinkedExternalPullRequests`, `confluencePageContributors`, and `atlassianUserPullRequests` to find related history and people. There is no first-class incident object in the curated catalog, so incidents are related Jira work (bug or incident type) or JSM issues, not Opsgenie unless that later proves easy. If the graph returns nothing, the fallback parses issue keys and queries Jira REST, Confluence CQL, and Bitbucket directly. Results are cached in each app's Forge KVS. All Teamwork Graph calls run as the current user (`api.asUser().requestTeamworkGraph`); apps cannot call the graph as the app. A missing or ungranted `read:graph:...` scope returns an empty result, not an error, so we log which hop was empty.

### Context app manifest (sketch)

Official module names from developer.atlassian.com.

```yaml
# Sketch only. Official module names from developer.atlassian.com.
app:
  id: ari:cloud:ecosystem::app/<context-app-id>
  runtime:
    name: nodejs24.x
modules:
  rovo:agent:
    - key: blast-radius-agent
      name: Blast Radius
      prompt: prompts/agent.md
      conversationStarters:
        - What does this pull request touch?
        - Who should review this change?
        - What breaks if I change this?
      actions: [analyze-change, suggest-reviewers]
      skills: [blast-radius-skill]
  rovo:skill:
    - key: blast-radius-skill
      source:
        dir: skills/blast-radius
      dependencies:
        tools: [analyze-change, suggest-reviewers]
  action:
    - key: analyze-change
      name: Analyze change blast radius
      function: analyze-change-fn
      actionVerb: GET
      description: Trace a pull request or issue through linked work, decisions, and incidents.
      inputs:
        pullRequestUrl:
          title: Pull request URL
          type: string
          required: false
        issueKey:
          title: Jira issue key
          type: string
          required: false
    - key: suggest-reviewers
      name: Suggest reviewers
      function: suggest-reviewers-fn
      actionVerb: GET
      description: Suggest reviewers from people tied to the linked work and code.
      inputs:
        pullRequestUrl:
          title: Pull request URL
          type: string
          required: true
  rovo:mcp:
    - key: blast-radius-mcp
      name: Blast Radius MCP
      tools: [analyze-change, suggest-reviewers]
  webtrigger:
    - key: analyze-from-pr
      function: analyze-from-pr-fn
  function:
    - key: analyze-change-fn
      handler: src/index.analyzeChange
    - key: suggest-reviewers-fn
      handler: src/index.suggestReviewers
    - key: analyze-from-pr-fn
      handler: src/index.analyzeFromPr
permissions:
  scopes:
    - read:graph:issue:jira
    - read:graph:page:confluence
    - read:graph:user:atlassian
    - read:graph:pull-request:external
    - read:graph:commit:external
    - read:graph:repository:external
    # Plus the minimum Jira and Confluence product scopes the fallback needs.
    # Stay under Forge's 50-scope cap.
```

### PR app manifest (sketch)

Install this app on a Bitbucket Cloud team workspace.

```yaml
# Sketch only. Install this app on a Bitbucket Cloud team workspace.
app:
  id: ari:cloud:ecosystem::app/<pr-app-id>
  runtime:
    name: nodejs24.x
modules:
  bitbucket:repoPullRequestOverviewPanel:
    - key: blast-radius-panel
      title: Blast Radius
      resource: main
      render: native
      resolver:
        function: resolver
  bitbucket:mergeCheck:
    - key: blast-radius-check
      function: merge-check-fn
      name: Blast Radius review
      description: Warns when a change has high blast radius or is missing a suggested reviewer.
      triggers:
        - on-code-pushed
        - on-merge
  trigger:
    - key: on-pull-request
      function: on-pr-fn
      events:
        - avi:bitbucket:created:pullrequest
        - avi:bitbucket:updated:pullrequest
  bitbucket:repoSettingsMenuPage:
    - key: settings
      title: Blast Radius
      resource: settings
      render: native
      resolver:
        function: resolver
  function:
    - key: resolver
      handler: src/index.resolver
    - key: merge-check-fn
      handler: src/index.mergeCheck
    - key: on-pr-fn
      handler: src/index.onPullRequest
permissions:
  scopes:
    - read:pullrequest:bitbucket
    - write:pullrequest:bitbucket
    - read:repository:bitbucket
# Workspace admin must enable Custom merge checks after install.
# Required checks need Bitbucket Premium; default the check to informational.
```

## Goal tracking (added 12/04/2026)

**Why:** Teams link Jira epics to Atlassian goals, but nobody connects a pull request to the goal it moves. Goal owners write their weekly "Write update" by hand. Blast Radius already maps a PR to its Jira work, so it now also shows the goal and drafts the update.

**Flow:** PR → Jira key (title, branch, commits) → the work item's **Goals** field, or its parent epic's → goal ARI(s) → goal directory (name, status, target date, URL) → panel section, merge-check line, Rovo action, and a digest section.

| Piece | Where | Mechanism |
| --- | --- | --- |
| Goal links | `apps/jira-rovo/src/lib/analyze.js` step 6, `goalStore.js` | Jira REST `GET /rest/api/3/field` finds the field whose schema is `com.atlassian.jira.plugin.system.customfieldtypes:goals`. JQL search reads it for the linked issues and their parents. Runs as the app, so it works from the webtrigger. |
| Goal details | `goalStore.js` (`goal:<uuid>` in KVS) | (1) The admin page's **Sync goal details** button runs the Teamwork Graph curated query `jiraWorkItemGoals` as the admin (Preview; `read:graph:issue:jira`, `read:graph:goal:atlassian`). (2) The `sync-goal-details` webtrigger, protected by the shared secret, imports details read with the Goals GraphQL API outside Forge (`scripts/import-goal-details.sh`). |
| Draft update | `goals.js` `draftGoalUpdate` | Built from the stored analyses linked to the goal in the last 14 days. Lists what shipped, what's in review (risk, approvals, blockers), risks to watch, and a suggested status. Text only; never posted. |
| Surfaces | PR panel, merge check, Rovo action `draft-goal-update`, weekly digest "Goals moved this week" | |

**Limits, stated plainly:**
- Forge can't request `read:goal:goals`, so it can't call the Goals GraphQL API (`goals_byId`). `forge lint` rejects the scope; see ECO-1420 and ATLAS-328. Goal details therefore come from the directory, not live.
- Teamwork Graph only runs as a user (`asUser`). Webtriggers have no user, so the PR path can't call it live. Installing the Teamwork Graph scopes needs an org admin.
- The Jira REST Goals field can't be written reliably (community report), so demo links were made with Atlassian's "work item contributes to goal" relationship through the Atlassian MCP connector, which also fills the Jira Goals field.
- Drafts are suggestions for the goal owner. Blast Radius has no write access to goals.

## Bonus-prize mapping

Each bonus is $1,500 for six winners. Evidence has to be visible in the running app, the video, and the Devpost text, not just listed in the manifest.

| Bonus | What official copy requires | How we evidence it |
| --- | --- | --- |
| Best Rovo agent | Forge app with `rovo:agent`, `rovo:agentConnector`, or reusable `rovo:skill` and `action` modules | Context app ships `rovo:agent`, `action`, and `rovo:skill`. Video shows the agent answering a live question and invoking analyze-change. Devpost cites the manifest keys. |
| Best app with Atlassian MCP | Forge app that exposes tools via the Rovo MCP server using `rovo:mcp`; optional public `skill.md` | Same actions exposed through `rovo:mcp`. Video shows Cursor or Claude calling `https://mcp.atlassian.com/forge/<appId>` after admin enablement. Judge doc has those clicks. |
| Best Teamwork Graph integration | Connect data into the graph and/or consume the Teamwork Graph API | Context app consumes the Preview API (curated + persisted Cypher). Video names the query path. Stretch only: `graph:connector`. Consumption alone qualifies. |
| Best Marketplace published app | Published, or submitted for listing, with the listing URL or review ticket | Submit the Context app around Dec 7. Start partner verification and the privacy and security tab this week. Approval is not required if the review ticket is in the submission. |

## Risks and fallbacks

| Risk | Why it matters | Fallback |
| --- | --- | --- |
| Two-app install | Organizers have not confirmed two links in one entry. Judges must succeed on a clean site. | Ask on Tue Nov 17. Write setup so each app is useful alone: the Context app still answers in Rovo and MCP from an issue key or PR URL; the PR app still shows a panel even if the graph call degrades to issue-key parsing. |
| Bitbucket not on the demo site | `forge site provision` does not include Bitbucket. Personal workspaces cannot install Forge apps. | Create a Bitbucket Cloud team workspace and install the PR app there. Seed a demo repo. Put both URLs in the judge doc. |
| TWG has no PR-first curated query | Code-level links may be missing on a fresh site. Empty results often mean a missing scope, not missing data. | Register a persisted Cypher query. If it is thin or `FEATURE_UNAVAILABLE`, parse issue keys and use Jira REST, Confluence search, and the Bitbucket API. Still mention TWG consumption for the hop that works. |
| No incident object type | Curated queries do not expose a dedicated incident traversal. | Treat related Jira or JSM bugs and incidents as the incident story in the MVP. Skip Opsgenie unless it is already connected and cheap to add. |
| Required merge checks need Premium | Judges may test on a Free team workspace. Custom merge checks also have to be enabled by a workspace admin. | Ship the check as informational. Show the warning in the video, and one line in the test steps about the Premium Required option. |
| External MCP is off by default | Third-party clients cannot see tools until a site or org admin enables them per installation. | Document the Admin clicks. If a judge skips them, the Rovo Studio path still uses the same tools. |
| Marketplace review time | Official listing aims for a decision in about a week; approval guidelines also cite 5 to 15 business days, plus 2 to 3 days for partner verification. | Start verification and the privacy policy now. Submit around Dec 7. The bonus accepts a review ticket if the listing is not live by Dec 22. |
| Rovo or TWG missing on a site | Community reports of Rovo not appearing on some developer sites. TWG scopes must be granted by an admin. | Verify Rovo Chat after provisioning. If the demo site is incomplete, retry or use a traditional cloud developer site. Re-test after scope grants; wait about a minute. |

## Five-week plan

Working backward from a Fri Dec 18 submission buffer. Thanksgiving is Thu Nov 26. Deadline is Tue Dec 22, 3:00 PM ET. Judging runs Jan 5 to Feb 3, 2027 (ET).

### Week 1 — Nov 16 to Nov 22: Setup and a working pipeline

Devpost join, demo site, Bitbucket team workspace, live session on Nov 17, hello-world Rovo agent, hello-world PR panel, first TWG probe (does a linked PR appear as `ExternalPullRequest`?).

Status: starts now.

### Week 2 — Nov 23 to Nov 29: Core analyzer

Webtrigger contract, persisted Cypher registration, fallback issue-key path, first real summary on a seeded PR. Lighter day on Thanksgiving, Nov 26, but keep the fallback path moving.

Status: MVP engine.

### Week 3 — Nov 30 to Dec 6: Surfaces and listing prep

Polish the panel and comment, wire `rovo:mcp`, finish the skill playbook, write judge setup steps. Start Marketplace partner verification, privacy policy, screenshots, and scope justifications.

Status: product shape.

### Week 4 — Dec 7 to Dec 13: Marketplace and demo data

Submit the Context app listing around Dec 7. Freeze the demo repo, issues, ADR, and incident. Only take stretch work that improves the five-minute video.

Status: listing in.

### Week 5 — Dec 14 to Dec 18: Video and submit

Record the public YouTube demo, follow the beat sheet, fill Devpost (category, both install links, setup steps, bonus evidence, listing or ticket URL), and submit by Fri Dec 18. Use Dec 19 to Dec 22 only if something breaks.

Status: buffer to Dec 22.

## Tuesday, Nov 17 tasks

First-day setup, in order, so the 12:00 to 12:45 PM ET live build session with Danny Thompson and Adam Moore is useful. Register from the Codegeist Resources page. Status below is as of Nov 16, 2026; the checklist is a snapshot, not a live to-do.

1. **Join the hackathon and create accounts.** Kevin: Join on Devpost, create or confirm an Atlassian account, and create an API token at id.atlassian.com for `forge login`.

2. **Install the Forge CLI.** Assistant, on the box: confirm Node.js 20 or later, then `npm install -g @forge/cli` and `forge login` with Kevin's email and token.

3. **Provision the demo site.** Run `forge site provision`. When it is ready, Kevin opens the URL and checks that Jira, Confluence at `/wiki`, and Rovo Chat all load.

4. **Create a Bitbucket team workspace.** Kevin creates a team workspace (not a personal one) and a small demo repo. This is separate from the provisioned site.

5. **Attend the live session, then ship two hello worlds.** 12:00 to 12:45 PM ET, with the Q&A question about two install links. Afterward, deploy a hello-world Rovo agent with `forge install --demo-site`, and a hello-world PR overview panel to the Bitbucket workspace. Probe Teamwork Graph with one curated query and note whether a linked Bitbucket PR is visible.

### Setup checklist (snapshot as of Nov 16, 2026)

- [ ] Joined Codegeist 2026 on Devpost — Kevin
- [ ] Atlassian account and API token — Kevin
- [ ] Forge CLI installed and `forge login` — Assistant
- [ ] Demo site provisioned; Jira, Confluence, and Rovo verified
- [ ] Bitbucket Cloud team workspace and demo repo — Kevin
- [ ] Registered and attended the Nov 17, 12:00 PM ET live session
- [ ] Hello-world Rovo agent on the demo site
- [ ] Hello-world Bitbucket PR panel
- [ ] First Teamwork Graph probe documented

## Official references

- [Codegeist 2026 overview and prizes](https://codegeist2026.devpost.com/) — Devpost
- [Resources, setup, and bonus definitions](https://codegeist2026.devpost.com/resources) — Devpost
- [Official rules, video, and judging criteria](https://codegeist2026.devpost.com/rules) — Devpost
- [Provision a demo development site](https://developer.atlassian.com/platform/forge/provision-a-demo-development-site/) — Forge docs
- [Bitbucket modules, including PR panel and merge check](https://developer.atlassian.com/platform/forge/manifest-reference/modules/index-bitbucket/) — Forge docs
- [Rovo agent, action, skill, and MCP modules](https://developer.atlassian.com/platform/forge/manifest-reference/modules/rovo-index/) — Forge docs
- [Call the Teamwork Graph API](https://developer.atlassian.com/platform/forge/call-the-teamwork-graph-api/) — Forge docs
- [Curated queries and persisted Cypher queries](https://developer.atlassian.com/platform/teamwork-graph/curated-queries/) — Teamwork Graph docs
- [List a Forge app on the Marketplace](https://developer.atlassian.com/platform/marketplace/listing-forge-apps/) — Marketplace docs
