/**
 * Shared helpers for reading a Bitbucket pull request and pulling Jira work
 * item keys out of it. Used by both the overview panel resolver and the
 * merge check, so both surfaces always agree on what was detected.
 */
import api, { route } from '@forge/api';
import { extractJiraKeys } from './jiraKeys';

export { extractJiraKeys };

const RETRYABLE_STATUS = new Set([429, 502, 503, 504]);
const MAX_DIFFSTAT_PAGES = 3;
const DIFFSTAT_PAGE_LEN = 100;

const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

// Small wrapper with bounded retry on transient 429/5xx responses.
const getJson = async (path) => {
  let response;
  for (let attempt = 0; attempt <= 2; attempt += 1) {
    response = await api.asApp().requestBitbucket(path, {
      headers: { Accept: 'application/json' },
    });
    if (!RETRYABLE_STATUS.has(response.status) || attempt === 2) break;
    await sleep(250 * 2 ** attempt);
  }
  if (!response.ok) {
    throw new Error(`Bitbucket API ${response.status} for ${path}`);
  }
  return response.json();
};

/**
 * Loads the pull request plus its commits and diffstat (up to 3 pages / 300
 * files), and returns a compact summary object. Workspace and repository are
 * Bitbucket UUIDs (with braces), exactly as Forge passes them in the extension
 * context or event payload.
 */
export const loadPullRequestContext = async ({ workspaceId, repositoryId, pullRequestId }) => {
  const base = route`/2.0/repositories/${workspaceId}/${repositoryId}/pullrequests/${pullRequestId}`;
  const pr = await getJson(base);

  // Commits and changed files are best effort: a failure here should not hide
  // the panel, so we fall back to empty lists and log the reason.
  let commits = [];
  let commitsTruncated = false;
  try {
    const page = await getJson(
      route`/2.0/repositories/${workspaceId}/${repositoryId}/pullrequests/${pullRequestId}/commits?pagelen=${50}`
    );
    commits = (page.values || []).map((c) => ({
      hash: (c.hash || '').slice(0, 7),
      message: (c.message || '').split('\n')[0],
    }));
    commitsTruncated = Boolean(page.next);
  } catch (error) {
    console.warn('Could not load commits:', error.message);
  }

  const files = [];
  let filesTruncated = false;
  try {
    for (let pageNum = 1; pageNum <= MAX_DIFFSTAT_PAGES; pageNum += 1) {
      const page = await getJson(
        route`/2.0/repositories/${workspaceId}/${repositoryId}/pullrequests/${pullRequestId}/diffstat?pagelen=${DIFFSTAT_PAGE_LEN}&page=${pageNum}`
      );
      for (const d of page.values || []) {
        files.push({
          path: (d.new && d.new.path) || (d.old && d.old.path) || 'unknown',
          status: d.status,
          linesAdded: d.lines_added || 0,
          linesRemoved: d.lines_removed || 0,
        });
      }
      if (!page.next) {
        filesTruncated = false;
        break;
      }
      filesTruncated = pageNum === MAX_DIFFSTAT_PAGES;
    }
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
    commitsTruncated,
    files,
    filesTruncated,
    jiraKeys,
  };
};
