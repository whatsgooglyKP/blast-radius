# Blast Radius: Marketplace readiness

Status: **draft, nothing submitted.** Target submission: **around 12/07/2026**
(Codegeist deadline 12/22/2026, 3:00 PM ET). Everything here was checked against
the Forge docs on 11/20/2026.

## 1. What the platform requires (from the Forge docs)

| Topic | What it means for Blast Radius |
| --- | --- |
| **Licensing (`app.licensing`)** | Only needed for *paid* apps. Setting `app.licensing.enabled: true` means production installs only work after the listing is approved, and the code must check `context.license.active`. **Free listing: leave it out.** |
| **Bitbucket apps** | Bitbucket Forge apps get **informational listings** only: the listing makes the app discoverable but Marketplace does not install or license it. Installs keep coming from the developer-console **install link**. So the PR app (`blast-radius-pr`) cannot be a paid Marketplace app today. |
| **Multi-product apps** | Marketplace detects supported products from the manifest. The Context app (`blast-radius`) uses Jira + Confluence scopes, so admins install it in Jira and connect Confluence. |
| **Production deploy** | Listings use the **production** environment: `forge deploy -e production`, then install production on the test site and re-run the demo. Development installs, variables, and webtrigger URLs don't carry over. |
| **Sharing** | Turn on **Distribution → Sharing** in the developer console for both apps (needed for Marketplace and for the Codegeist install links). |
| **Scope + egress justification** | The submission form asks why each scope is needed and which hosts the app calls. See section 5. |
| **Privacy & Security tab** | The listing must describe what data is stored, where, and for how long. If personal data is stored, follow the Forge user-privacy guidelines (personal data reporting). See section 6. |
| **End User Terms** | Required to transact. For a free app, Atlassian's standard customizable end-user agreement is fine. |
| **Runs on Atlassian** | Both apps are currently **not eligible**: dynamic webtriggers and the PR app's egress to `*.webtrigger.atlassian.app` count as egress. Not required for listing; just don't claim the badge. |
| **Review time** | Atlassian aims to decide within about one week of submission, so 12/07 leaves buffer before 12/22. |

Codegeist rules (Bonus "Best Marketplace published app"): the app must be
**published or submitted for listing**, and the Devpost entry needs the listing
link or the Marketplace review ticket link. Judges still need an **install link**
(Distribution → Sharing) for each app.

## 2. Recommended pricing

- **Now (Codegeist): Free**, with no `app.licensing`. This avoids the licensing
  gate on production installs and the review risk of a paid app, and it's the
  only option for the Bitbucket app anyway.
- **Later (after Codegeist): "Free up to 10 users", then per-user** on the
  Context app (Jira/Confluence side), where the incident/decision context and the
  digest live. The Bitbucket PR app stays free (informational listing), and
  without the Context app it still gives the PR-only analysis.
  - Suggested tiers: free for sites with ≤ 10 users; then about $2 per user per month
    (benchmark against comparable dev-tool apps in the listing tool before deciding).
  - To switch: add `app.licensing.enabled: true`, gate the Jira/Confluence
    analysis and the digest on `context.license.active` (keep the PR-only
    features free), add `filter.appIsLicensed: true` to the weekly
    scheduled trigger, and test with `forge install --license active|inactive|trial`.
  - Pricing itself is set in the Marketplace listing, not in code.

## 3. Listing copy

**App name:** Blast Radius

**Tagline (≤ 80 chars):** Before you merge, know what you might break and who to ask.

**Summary (≤ 250 chars):**
Blast Radius adds an impact summary to every Bitbucket pull request: risk level,
linked Jira work, past incidents on the same code, Confluence decisions to read,
and the right reviewers, pulled from your team's own history.

**Key benefits / highlights**

1. **Risk at a glance, right on the PR.** A low/medium/high rating with plain
   reasons: payments, auth, migrations or config paths; diff size; source files
   without matching tests; open blockers; past incidents.
2. **History, not just the diff.** Finds the Jira bugs that hit the same files,
   the work items that block or depend on the change, and the Confluence ADRs
   and postmortems behind the code.
3. **Better reviewers in one line each.** Merges CODEOWNERS with the people who
   fixed related incidents or worked on linked issues, drops the author, and
   caps the list at 3, each with a reason.
4. **Works from the first minute.** Install it and the panel works with no setup
   (PR-only analysis + CODEOWNERS). Connecting Jira takes one pasted code.
5. **Informational merge check.** "Blast Radius review" summarizes the risk on
   every push and never blocks a merge.
6. **Weekly risk digest in Confluence.** An auto-updated page listing the week's
   PRs by risk, the top risky changes, the incidents linked, and the decisions referenced.
7. **Ask Rovo.** The Blast Radius agent answers "what's the blast radius of
   this PR?" and can rebuild the digest on request.
8. **Your data stays on Atlassian.** Built on Forge; all processing and storage
   runs on Atlassian's platform, with no third-party servers.

**Category suggestions:** Code review, Project management, Developer tools.
**Keywords:** pull request risk, code review, incidents, postmortem, ADR, CODEOWNERS, Rovo.

**Screenshots to capture (1840×900 recommended):**
1. PR panel, high risk, with incidents, decisions, and reviewers (PR #1).
2. PR panel in zero-setup mode with the "Connect Jira" hint.
3. Merge check message on the PR.
4. Bitbucket workspace settings → Blast Radius (connect page).
5. Jira settings → Apps → Blast Radius (connection code + "Build digest now").
6. The Confluence weekly risk digest page.
7. Rovo agent answering a blast-radius question.

## 4. Required links (to create before submitting)

| Link | Status | Suggested approach |
| --- | --- | --- |
| Privacy policy | **Missing** | Publish `docs/PRIVACY.md` (draft in this repo) as a public page, e.g. GitHub Pages or a public Confluence/Notion page. The GitHub repo is private, so a repo link won't work. |
| Support / contact | **Missing** | Public support page (`docs/SUPPORT.md` draft) plus a support email. |
| End User Terms | **Missing** | Use Atlassian's standard customizable end-user agreement. |
| Documentation | Optional | Public copy of the README "how it works" section. |
| App logo | **Missing** | 144×144 PNG plus a 1120×548 highlight banner. |
| Vendor (partner) profile | Check | Create/publish the Marketplace partner profile for Kevin Pinard in the partner portal. |

## 5. Scopes and egress (for the submission form)

**Context app `blast-radius` (Jira + Confluence):**
- `read:jira-work`: read the PR's Jira work items, their links, remote links, and JQL search for related bugs.
- `read:jira-user`: assignee names for suggested reviewers.
- `search:confluence`, `read:confluence-content.summary`: CQL search for decision pages that mention the work items or files.
- `read:space:confluence`, `read:page:confluence`, `write:page:confluence`: find the digest space and create/update the weekly digest page.
- `storage:app`: store the per-install connection secret (secret storage), recent analysis summaries for the digest, and the goal directory (goal names, status, and target dates).
- `read:graph:issue:jira`, `read:graph:goal:atlassian` (Teamwork Graph, Preview): only for **Sync goal details** on the Jira admin page, which runs as the signed-in admin to read the names of goals linked to Jira work items. Installing apps with Teamwork Graph scopes needs an organization admin.
- Egress: none. Inbound webtriggers `analyze-pull-request`, `run-risk-digest-now`, and `sync-goal-details`, all requiring the shared secret header.

**PR app `blast-radius-pr` (Bitbucket):**
- `read:pullrequest:bitbucket`, `read:repository:bitbucket`: PR metadata, commits, diffstat, CODEOWNERS at the source commit.
- `read:workspace:bitbucket`: workspace members, to match CODEOWNERS handles to people and drop the PR author.
- `storage:app`: the saved Jira connection (secret storage).
- Egress: `*.webtrigger.atlassian.app` (Atlassian-hosted Forge webtriggers of the Context app only). Sends Jira keys, changed file paths, PR title/URL/number/state, the display names of approvers, and the PR-only risk score/reasons. The address is checked against that domain before saving.

## 6. Privacy & Security tab answers (draft)

- **Data stored:** per PR analysed (latest only): PR title + URL, risk level/score/reasons,
  Jira keys, incident keys/summaries/links, Confluence page ids/titles/links.
  Stored in Forge KVS in the customer's installation; **deleted after 60 days**
  (pruned on each digest run). No account IDs, emails, or code contents are stored.
- **Secrets:** the connection secret is generated per installation and kept in
  Forge secret storage. It's shown only on the Jira admin page and can be rotated there.
- **Personal data processed (not stored):** Jira assignee account IDs and display
  names, Bitbucket member display names and nicknames, used only to render suggested reviewers.
- **Hosting:** Forge-hosted compute and storage only; no third-party
  services. Data residency follows Forge hosted storage for the installation.
- **Logs:** function logs contain PR URLs, Jira keys, and risk levels (for support);
  Forge retains logs per platform policy.

## 7. Submission checklist (target 12/07/2026)

- [ ] Freeze features; `forge lint` clean in both apps.
- [ ] Production: `forge deploy -e production` for both apps; `forge install -e production`
      on one-atlas-jrau (Jira, then Confluence) and on blast-radius-kp (Bitbucket).
- [ ] Connect production the zero-setup way: Jira → Settings → Apps → Blast Radius →
      copy code → Bitbucket workspace settings → Forge apps → Blast Radius → paste.
      (Don't set `BLAST_RADIUS_URL`/`SECRET` variables in production.)
- [ ] Enable custom merge checks for the production app (workspace + repo, Not required).
- [ ] Re-run the demo on PR #1; confirm the panel, merge check, and digest work in production.
- [ ] Developer console → each app → Distribution → **Sharing on**; copy both install links (for Devpost).
- [ ] Publish privacy policy, support page, and EULA; create the logo and screenshots.
- [ ] Marketplace partner profile ready.
- [ ] Create the listing for `blast-radius` (Free) and the informational listing for `blast-radius-pr`.
- [ ] Fill in the scope/egress justifications (section 5) and the Privacy & Security tab (section 6).
- [ ] Submit, then save the review ticket link for Devpost (bonus prize requires it).
- [ ] Ask at the Codegeist Q&A whether two linked apps/install links are fine (still open).
- [ ] Week of 12/14: video + polish; Devpost submission by 12/18.
