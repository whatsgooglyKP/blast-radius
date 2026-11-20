import Resolver from '@forge/resolver';
import { loadPullRequestContext } from '../lib/prContext';

const resolver = new Resolver();

/**
 * Called by the Blast Radius overview panel. Forge gives us the workspace,
 * repository and pull request ids in the invocation context, so the frontend
 * does not need to send anything.
 */
resolver.define('getPullRequestSummary', async ({ context }) => {
  const extension = context.extension || {};
  const workspaceId = context.workspaceId;
  const repositoryId = extension.repository && extension.repository.uuid;
  const pullRequestId = extension.pullRequest && extension.pullRequest.id;

  if (!workspaceId || !repositoryId || !pullRequestId) {
    return { error: 'Missing pull request context.' };
  }

  try {
    const summary = await loadPullRequestContext({ workspaceId, repositoryId, pullRequestId });
    console.log(`Panel summary for PR #${pullRequestId}: keys=${summary.jiraKeys.join(',') || 'none'}`);
    return { summary };
  } catch (error) {
    console.error('Panel failed to load PR context:', error.message);
    return { error: error.message };
  }
});

export const handler = resolver.getDefinitions();
