# Blast Radius privacy policy (draft)

_Last updated: 12/04/2026. Draft for review before publishing._

Blast Radius is a set of Atlassian Forge apps (Jira/Confluence and Bitbucket)
built by Kevin Pinard. This policy explains what data the apps handle.

**Where data lives.** All processing and storage happens on Atlassian's Forge
platform inside your Atlassian installation. Blast Radius does not send data to
any server outside Atlassian, and the developer has no access to your data.

**What is stored.** For each analyzed pull request (latest analysis only): its
title and link, the risk rating and reasons, linked Jira keys, related incident
keys, summaries and links, related Confluence page titles and links, the pull
request number and state, the display names of people who approved it, and the
Atlassian goals its Jira work is linked to (goal id and name). Records are
deleted automatically after 60 days. The app also keeps a goal directory
(goal id, key, name, status, target date, and link) so goal names can be shown
on pull requests. A random connection secret is kept in
Forge secret storage.

**What is processed but not stored.** Changed file paths, CODEOWNERS entries,
and the names of Jira assignees and Bitbucket workspace members, used only to
show suggested reviewers.

**What is not collected.** Source code contents, emails, passwords, or analytics.

**Removing data.** Uninstalling the apps removes their stored data per Forge
platform policy. Rotating the connection code on the Jira admin page
invalidates the old secret.

**Contact.** [support email to be added]
