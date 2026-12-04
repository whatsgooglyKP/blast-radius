import { buildReport, summarizeForMergeCheck } from './lib/blastRadius';

/**
 * Informational Blast Radius merge check. It always passes (it never blocks a
 * merge) and reports the risk level plus how many past incidents and
 * Confluence decisions relate to the change.
 */
export const run = async (event) => {
  const workspaceId = event.workspace && event.workspace.uuid;
  const repositoryId = event.repository && event.repository.uuid;
  const pullRequestId = event.pullrequest && event.pullrequest.id;
  const trigger = event.trigger ? event.trigger.type : 'unknown';

  try {
    const report = await buildReport({ workspaceId, repositoryId, pullRequestId, withMembers: false });
    const message = summarizeForMergeCheck(report).slice(0, 1000);
    console.log(`Merge check (${trigger}) PR #${pullRequestId}: ${message}`);
    return { success: true, message };
  } catch (error) {
    console.error(`Merge check (${trigger}) PR #${pullRequestId} error:`, error.message);
    return { success: true, message: 'Blast Radius could not read this pull request yet; check skipped.' };
  }
};
