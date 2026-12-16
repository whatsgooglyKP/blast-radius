# Blast Radius: demo video script (narration + on-screen actions)

Target length: **about 3:00**, hard limit 3:30. Based on [DEMO_VIDEO_PLAN.md](DEMO_VIDEO_PLAN.md).
Record on the laptop (Chrome, 1920×1080). Upload to YouTube as **Public**. Don't post the goal update on camera.

> Before recording: production and development installs of both apps can both appear on the demo site. Development installs carry a "(DEVELOPMENT)" suffix. Use the same environment throughout, and make sure the pull request panel you show is connected to the matching Jira install.

Pre-open tabs in this order: PR #1 · TD-1 in Jira · the goal in Atlassian Home · the digest page in Confluence · Rovo chat with the Blast Radius agent.

---

## 0:00–0:20 · The problem

**On screen:** PR #1, **Files changed** tab. Scroll slowly through the diff in `src/payments/savedCards.js` and `src/server.js`.

**Narration:**
> This looks like a small checkout change: a few lines to save a card. But the diff doesn't show the two past incidents in this code, the PCI review that still blocks it, or which company goal it's supposed to move. Blast Radius brings that context into the pull request.

## 0:20–1:05 · The pull request panel

**On screen:** Click **Overview**. Scroll to the **Blast Radius** panel. Pause on the red **Risk: HIGH** banner and its reasons. Continue through **Linked Jira work**, **Related past incidents** (hover TD-6), **Decisions to read (Confluence)**, and **Suggested reviewers**.

**Narration:**
> Here's the Blast Radius panel on the same pull request. It rates this change high risk, and it says why: it touches payments code, past incidents hit this area, and it's blocked by unfinished work, the PCI review TD-4.
> Blast Radius reads the Jira key from the pull request, follows TD-2 into Jira, and lists the linked work, the past incidents TD-6 and TD-7, and the Confluence decisions that cover this code, like the decision to store processor tokens only, never raw card numbers.
> It also suggests reviewers from CODEOWNERS and Jira history, with a reason for each.

## 1:05–1:40 · Goals this PR moves

**On screen:** Scroll to **Goals this PR moves**: "Increase sales conversion rate", the **On track** lozenge, the target date, and "via TD-1 (parent epic of TD-2)". Click the goal link to open Atlassian Home, pause, then switch back to the PR tab.

**Narration:**
> Blast Radius goes one step further. TD-2 belongs to the epic TD-1, and TD-1 is linked to an Atlassian goal: Increase sales conversion rate. So the panel shows which company goal this pull request moves, its current status, and its target date.
> Now the reviewer knows this change is part of the conversion goal, and the goal owner can see that a high-risk change is sitting in its path.

## 1:40–2:05 · Draft goal update

**On screen:** Show the **Draft goal update** code block. Select and copy the text. Switch to the goal tab, click **Write update**, paste the draft, pause so it's readable, then **close without posting**.

**Narration:**
> Under the goal, Blast Radius drafts the goal's update from real pull request activity: what's in review, the risk, whether anyone has approved it, and open blockers like TD-4. It even suggests a status: at risk, while the goal is currently on track.
> It's only a draft. The goal owner copies it into Write update, edits it, and posts it themselves. Blast Radius never posts goal updates or changes a goal's status.

## 2:05–2:20 · Merge check

**On screen:** Back on PR #1, scroll to the merge checks and hover or expand **Blast Radius review** so its message is visible.

**Narration:**
> The same summary runs as a merge check, Blast Radius review, on every push and when the pull request is merged. It reports the risk level, related incidents, decision docs, and the goal. It's informational, so it never blocks a merge. On Bitbucket Premium, a workspace admin can make it required.

## 2:20–2:40 · Weekly risk digest

**On screen:** Switch to the Confluence page **Blast Radius weekly risk digest**. Scroll through **Summary**, **Top risky changes**, and **Goals moved this week**.

**Narration:**
> Every week, Blast Radius writes a risk digest to Confluence: how many pull requests were analyzed, the riskiest changes and why, the incidents and decisions involved, and which goals the week's pull requests moved.

## 2:40–3:00 · Rovo agent and close

**On screen:** Switch to Rovo chat with the **Blast Radius** agent. Type `Draft a goal update for Increase sales conversion rate` and press Enter. Wait for the reply and let it sit for a few seconds. End on the Blast Radius panel or the logo.

**Narration:**
> And the same draft is one question away in Rovo. Ask the Blast Radius agent for a goal update, and it returns the draft, clearly marked for the owner to review.
> Blast Radius: see the risk, the history, and the goal before you merge.

---

## If something doesn't look right

- Panel says "Jira and Confluence context is unavailable": refresh once. If it stays, check the connection in Bitbucket **Workspace settings → Forge apps → Blast Radius**.
- Goal shows "Linked goal (details not synced yet)": Jira **Settings → Apps → Blast Radius → Sync goal details**, then refresh the PR.
- Rovo doesn't use the action: start the message with "Use the draft goal update action:".
