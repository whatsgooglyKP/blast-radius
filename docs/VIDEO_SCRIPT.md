# Blast Radius: demo video script (narration + on-screen actions)

Target length: **about 3:00**, hard limit 3:30. Based on [DEMO_VIDEO_PLAN.md](DEMO_VIDEO_PLAN.md).
Record on the laptop (Chrome, 1920×1080). Upload to YouTube as **Public**. Don't post the goal update on camera.

> Before recording: production and development installs can both appear on the demo site. Development installs carry a "(DEVELOPMENT)" suffix, show a "development" banner/lozenge in Jira settings and in the PR panel, and write their own digest page titled "… (development)". Record everything on the **production** installs, and make sure the Bitbucket production install is connected with the production Jira code.

Pre-open tabs in this order: Rovo chat with the Blast Radius agent · PR #1 · the goal in Atlassian Home · the digest page in Confluence.

---

## 0:00–0:30 · The Rovo moment

**On screen:** Rovo chat with the **Blast Radius** agent. Type `What is the blast radius of PR 1?` and press Enter. Let the answer render, then scroll slowly: the red **Risk: HIGH** line and reasons, **Past incidents** (TD-6, TD-7), **Confluence docs to read**, **Goal this work moves**, the draft update, and **Suggested reviewers**.

**Narration:**
> One question in Rovo: what's the blast radius of PR 1? This looks like a small checkout change, a few lines to save a card. Blast Radius answers with what the diff doesn't show: it's high risk because it touches payments code, two past incidents hit this exact area, and a PCI review still blocks it. It lists the Confluence decisions to read, the company goal this work moves, and who should review it, with a reason for each.

## 0:30–1:10 · The pull request panel

**On screen:** Switch to PR #1 **Overview**. Scroll to the **Blast Radius** panel. Pause on the **Risk: HIGH** banner. Continue through **Linked Jira work**, **Related past incidents** (hover TD-6), **Decisions to read (Confluence)**, and **Suggested reviewers**.

**Narration:**
> The same analysis lives right on the pull request. Blast Radius reads the Jira key, follows TD-2 into Jira, and finds the past incidents TD-6 and TD-7 and the decision to store processor tokens only, never raw card numbers.
> Reviewers come from who fixed those incidents and who owns those docs. Here the only person with that history is the author, so Blast Radius says so, and points to the payments ownership page for a second pair of eyes. It only suggests; it never adds reviewers.

## 1:10–1:40 · Goals this PR moves

**On screen:** Scroll to **Goals this PR moves**: "Increase sales conversion rate", the **On track** lozenge, the target date, and "via TD-1 (parent epic of TD-2)". Click the goal link to open Atlassian Home, pause, then switch back.

**Narration:**
> TD-2 belongs to the epic TD-1, which is linked to the Atlassian goal Increase sales conversion rate. So the reviewer knows which company goal this change moves, and the goal owner can see a high-risk change sitting in its path.

## 1:40–2:05 · Draft goal update

**On screen:** Show the **Draft goal update** block. Copy it. Switch to the goal tab, click **Write update**, paste, pause so it's readable, then **close without posting**.

**Narration:**
> Blast Radius drafts the goal update from real pull request activity: what's in review, the risk, approvals, and open blockers, and it suggests a status: at risk. It's only a draft. The goal owner edits and posts it. Blast Radius never posts updates or changes a goal's status.

## 2:05–2:20 · Merge check

**On screen:** Back on PR #1, expand the **Blast Radius review** merge check so its message is visible.

**Narration:**
> The same summary runs as a merge check on every push and merge: risk, incidents, decision docs, the goal, and suggested reviewers. It's informational and never blocks a merge.

## 2:20–2:45 · Weekly risk digest and setup

**On screen:** Jira **Settings → Apps → Blast Radius**: show the **production** lozenge, the digest space picker set to Payments, and **Goal details** with "last synced". Then switch to the Confluence page **Blast Radius weekly risk digest** and scroll through **Summary**, **Top risky changes**, and **Goals moved this week**.

**Narration:**
> Setup is one page: pick the Confluence space for the digest, and goal details sync automatically when an admin opens it. Every week Blast Radius writes the risk digest: the riskiest changes and why, the incidents and decisions involved, and which goals moved.

## 2:45–3:00 · Close

**On screen:** Back to Rovo chat. Type `Draft a goal update for Increase sales conversion rate`, let the reply appear, then end on the Blast Radius panel.

**Narration:**
> Ask Rovo, open the pull request, or read the digest. Blast Radius: see the risk, the history, the people, and the goal before you merge.

---

## If something doesn't look right

- Rovo says it couldn't find the pull request: open PR #1 in Bitbucket once (the panel stores the analysis), then ask again. Asking for `TD-2` also works without it, but without file-based risk.
- Rovo answers without calling the action: start the message with "Use get blast radius:".
- Panel says "Jira and Confluence context is unavailable": refresh once. If it stays, check the connection in Bitbucket **Workspace settings → Forge apps → Blast Radius**. A production/development mismatch is reported there.
- Goal shows "Linked goal (details not synced yet)": open Jira **Settings → Apps → Blast Radius** (it syncs on open) or click **Sync goal details now**, then refresh the PR.
- Want named reviewers on camera instead of the author-only message: see "Reviewer demo options" in [TESTING.md](TESTING.md).
