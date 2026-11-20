import { loadPullRequestContext } from './lib/prContext';

/**
 * Informational Blast Radius merge check. It always passes (so it never
 * blocks a merge, which matters on Bitbucket Free) and reports which Jira
 * work items it detected. Later phases will add a real risk rating.
 */
export const run = async (event) => {
  const workspaceId = event.workspace && event.workspace.uuid;
  const repositoryId = event.repository && event.repository.uuid;
  const pullRequestId = event.pullrequest && event.pullrequest.id;
  const trigger = event.trigger ? event.trigger.type : 'unknown';

  try {
    const summary = await loadPullRequestContext({ workspaceId, repositoryId, pullRequestId });
    const keys = summary.jiraKeys;
    const message = keys.length
      ? `Blast Radius: linked Jira work ${keys.join(', ')}; ${summary.files.length} file(s) changed. Full impact analysis coming soon.`
      : 'Blast Radius: no Jira key found in the title, branch, or commits. Add one (for example PAY-142) so we can trace the impact.';
    console.log(`Merge check (${trigger}) PR #${pullRequestId}: ${message}`);
    return { success: true, message };
  } catch (error) {
    // Never fail the check because of our own errors; just say so.
    console.error(`Merge check (${trigger}) PR #${pullRequestId} error:`, error.message);
    return { success: true, message: 'Blast Radius could not read this pull request yet; check skipped.' };
  }
};
