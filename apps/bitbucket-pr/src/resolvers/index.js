import Resolver from '@forge/resolver';
import { buildReport } from '../lib/blastRadius';

const resolver = new Resolver();

/**
 * Called by the Blast Radius overview panel. Forge gives us the workspace,
 * repository and pull request ids in the invocation context.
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
    const report = await buildReport({ workspaceId, repositoryId, pullRequestId });
    console.log(
      `Panel PR #${pullRequestId}: keys=${report.summary.jiraKeys.join(',') || 'none'} risk=${report.risk.level} (${
        report.risk.source
      }) connected=${report.connected}${report.connectionSource ? `/${report.connectionSource}` : ''} reviewers=${report.reviewers
        .map((r) => r.name)
        .join('|')}`
    );
    return report;
  } catch (error) {
    console.error('Panel failed to load PR context:', error.message);
    return { error: error.message || 'unknown error' };
  }
});

export const handler = resolver.getDefinitions();
