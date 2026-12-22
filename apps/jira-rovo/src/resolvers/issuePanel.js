import Resolver from '@forge/resolver';
import { issuePanelView } from '../lib/portfolio';
import { listAnalyses } from '../lib/store';

const resolver = new Resolver();

/**
 * Jira issue panel: shows every analyzed pull request that touches this work
 * item (directly, through its parent epic, as related work, as a blocker, or
 * as a related past incident). Read-only; uses stored analyses only.
 */
resolver.define('getIssueBlastRadius', async ({ context }) => {
  const extension = (context && context.extension) || {};
  const issueKey = (extension.issue && extension.issue.key) || '';
  if (!issueKey) return { error: 'Open this panel from a Jira work item.' };
  try {
    const records = (await listAnalyses()).map((e) => e.value);
    const view = issuePanelView(records, issueKey);
    console.log(`Issue panel ${view.issueKey}: prs=${view.prs.length} overall=${view.overallRisk || 'none'}`);
    return view;
  } catch (e) {
    console.error('Issue panel failed:', e.message);
    return { error: 'Blast Radius could not load pull requests for this work item. Reload to try again.' };
  }
});

export const issuePanelHandler = resolver.getDefinitions();
