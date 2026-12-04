/**
 * Shared helpers for reading a Bitbucket pull request and pulling Jira work
 * item keys out of it. Used by both the overview panel resolver and the
 * merge check, so both surfaces always agree on what was detected.
 */
import api, { route } from '@forge/api';

// Jira keys look like PAY-142: an uppercase project key, a dash, a number.
const JIRA_KEY_PATTERN = /\b[A-Z][A-Z0-9]{1,9}-\d+\b/g;

/**
 * Returns the unique Jira keys found in any of the given strings, in the
 * order they first appear.
 */
export const extractJiraKeys = (...texts) => {
  const seen = new Set();
  for (const text of texts) {
    if (!text) continue;
    for (const match of String(text).match(JIRA_KEY_PATTERN) || []) {
      seen.add(match);
    }
  }
  return [...seen];
};

// Small wrapper so every Bitbucket call fails loudly with its status code.
const getJson = async (path) => {
  const response = await api.asApp().requestBitbucket(path, {
    headers: { Accept: 'application/json' },
  });
  if (!response.ok) {
    throw new Error(`Bitbucket API ${response.status} for ${path}`);
  }
  return response.json();
};

/**
 * Loads the pull request plus its commits and diffstat, and returns a compact
 * summary object. Workspace and repository are Bitbucket UUIDs (with braces),
 * exactly as Forge passes them in the extension context or event payload.
 */
export const loadPullRequestContext = async ({ workspaceId, repositoryId, pullRequestId }) => {
  const base = route`/2.0/repositories/${workspaceId}/${repositoryId}/pullrequests/${pullRequestId}`;
  const pr = await getJson(base);

  // Commits and changed files are best effort: a failure here should not hide
  // the panel, so we fall back to empty lists and log the reason.
  let commits = [];
  try {
    const page = await getJson(
      route`/2.0/repositories/${workspaceId}/${repositoryId}/pullrequests/${pullRequestId}/commits?pagelen=${50}`
    );
    commits = (page.values || []).map((c) => ({
      hash: (c.hash || '').slice(0, 7),
      message: (c.message || '').split('\n')[0],
    }));
  } catch (error) {
    console.warn('Could not load commits:', error.message);
  }

  let files = [];
  try {
    const page = await getJson(
      route`/2.0/repositories/${workspaceId}/${repositoryId}/pullrequests/${pullRequestId}/diffstat?pagelen=${100}`
    );
    files = (page.values || []).map((d) => ({
      path: (d.new && d.new.path) || (d.old && d.old.path) || 'unknown',
      status: d.status,
      linesAdded: d.lines_added || 0,
      linesRemoved: d.lines_removed || 0,
    }));
  } catch (error) {
    console.warn('Could not load diffstat:', error.message);
  }

  const sourceBranch = pr.source && pr.source.branch ? pr.source.branch.name : '';
  const destinationBranch = pr.destination && pr.destination.branch ? pr.destination.branch.name : '';

  const jiraKeys = extractJiraKeys(
    pr.title,
    sourceBranch,
    pr.description,
    ...commits.map((c) => c.message)
  );

  return {
    id: pr.id,
    url: pr.links && pr.links.html ? pr.links.html.href : '',
    sourceCommit: pr.source && pr.source.commit ? pr.source.commit.hash : '',
    title: pr.title,
    state: pr.state,
    author: pr.author ? pr.author.display_name : 'unknown',
    authorUser: pr.author
      ? { account_id: pr.author.account_id, display_name: pr.author.display_name, nickname: pr.author.nickname }
      : null,
    // Who approved, for goal update drafts ("reviewed by Kevin").
    approvedBy: (pr.participants || []).filter((p) => p.approved && p.user).map((p) => p.user.display_name),
    sourceBranch,
    destinationBranch,
    commits,
    files,
    jiraKeys,
  };
};
