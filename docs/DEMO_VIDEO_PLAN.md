> **Remove this file before the repo goes public.** It has internal demo notes and setup steps for Kevin.

# Blast Radius: demo video plan (about 3 minutes)

Record on the **laptop** (Windows, Chrome, 1920×1080, browser zoom 110%). Don't record on the phone, because Bitbucket's mobile layout stacks the repo name vertically. Use one Chrome profile signed in to `kevinpolymath@gmail.com`, close other tabs, and turn on Do Not Disturb. Record with the Xbox Game Bar (Win+Alt+R) or Loom. Upload to YouTube as **Public** or **Unlisted**, as Devpost requires.

Demo data: Jira project **TD** on one-atlas-jrau (TD-1 epic "Saved cards at checkout", TD-2 story, TD-4 PCI review blocking TD-2, TD-6/TD-7 past incidents). Confluence space **PAY**. Goal **"Increase sales conversion rate"** (XXZQRPBL-27, On track, target December 2026), linked to epic TD-1. [PR #1](https://bitbucket.org/blast-radius-kp/blast-radius-demo/pull-requests/1).

## Before you hit record (about 10 minutes)

1. Open [PR #1](https://bitbucket.org/blast-radius-kp/blast-radius-demo/pull-requests/1) and wait for the Blast Radius panel to load. Refresh once so the analysis is fresh.
2. Open Jira → **Settings (gear) → Apps → Blast Radius** (the admin page in the left menu) and click **Sync goal details** once. If it says it synced 1 goal, or the goal shows under "Goals", you're set. If it shows an error, tell the assistant; the goal is already loaded through the import, so the demo still works.
3. In the admin page, click **Build digest now** so the [weekly digest page](https://one-atlas-jrau.atlassian.net/wiki/spaces/PAY/pages/3997697/Blast+Radius+weekly+risk+digest) is current.
4. Open these tabs, in order: PR #1 · [TD-1 in Jira](https://one-atlas-jrau.atlassian.net/browse/TD-1) · the [goal in Atlassian Home](https://home.atlassian.com/o/069f187a-987a-4221-b952-198bef08233f/s/7029e27d-d914-4592-bd4b-be0afb94d9ae/goal/XXZQRPBL-27) · the digest page · Rovo chat (Jira top bar → Rovo → Agents → **Blast Radius**).

## Shot list

| Time | Shot | What's on screen | What to say (roughly) | What Kevin clicks |
| --- | --- | --- | --- | --- |
| 0:00–0:20 | **Problem** | PR #1 "Files changed" tab: a small diff in `src/payments/` | "This looks like a small checkout change. The diff doesn't show the two past incidents in this code, the PCI review that still blocks it, or which company goal it's meant to move." | Click the **Files changed** tab |
| 0:20–1:05 | **PR panel: risk** | PR overview → Blast Radius panel: red **Risk: HIGH**, reasons, linked Jira work, past incidents TD-6/TD-7, Confluence decisions, suggested reviewers | "Blast Radius reads the PR, follows TD-2 into Jira and Confluence, and explains the risk in plain words, with no setup in the PR." | Click **Overview**, scroll slowly through the panel, hover TD-6 |
| 1:05–1:40 | **PR panel: goals** | **Goals this PR moves**: "Increase sales conversion rate", **On track** lozenge, target December 2026, "via TD-1 (parent epic of TD-2)" | "It also follows the epic to the Atlassian goal. Now the reviewer knows this PR is part of the conversion goal, and the goal owner knows a high-risk change is in the way." | Click the goal link (opens Atlassian Home), then switch back |
| 1:40–2:05 | **Draft goal update** | The **Draft goal update** code block: "In review: TD-2 … blocked by TD-4 … Suggested status: At risk (currently On track)" | "It drafts the goal's weekly update from real PR activity. It's only a draft; the owner copies it into Write update and posts it themselves." | Select the draft text and copy it, open the goal tab, click **Write update**, paste, then **close without posting** |
| 2:05–2:20 | **Merge check** | PR #1 merge checks area: "Blast Radius review" passed, with its message (risk, incidents, decisions, goal) | "The same summary runs as a merge check. It's informational on the Free plan, and Premium can make it required." | Hover or expand the **Blast Radius review** check |
| 2:20–2:40 | **Weekly digest** | Confluence page "Blast Radius weekly risk digest": Summary, Top risky changes, **Goals moved this week** | "Every week it writes a risk digest to Confluence, including which goals the week's PRs moved." | Scroll the digest page |
| 2:40–3:00 | **Rovo** | Rovo chat with the Blast Radius agent | Type: "Draft a goal update for Increase sales conversion rate". "The same draft is one question away in Rovo." Close: "Blast Radius: see the risk, the history, and the goal before you merge." | Type the prompt, press Enter, wait for the reply |

## Retakes and fallbacks

- If the panel shows "Jira and Confluence context is unavailable", refresh once. If it's still there, stop and ask the assistant to check `forge logs`.
- If Rovo doesn't use the action, start the message with "Use the draft goal update action:".
- Don't post the goal update on camera. The draft-only behavior is part of the pitch.
- Keep the whole video under 3:30. Judges aren't required to watch past 5 minutes.

## After recording

1. Upload to YouTube (Public or Unlisted) and send the link to the assistant for the Devpost write-up.
2. Delete this file before the repo is made public.
