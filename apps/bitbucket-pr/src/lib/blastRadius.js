/**
 * Builds the full Blast Radius report for a pull request: the Bitbucket facts
 * (prContext), CODEOWNERS owners, and the Jira/Confluence impact analysis from
 * the Context app's webtrigger. Each part fails independently so the panel can
 * still show what it has.
 */
import { fetch } from '@forge/api';
import { loadPullRequestContext } from './prContext';
import { loadCodeowners } from './codeowners';

const ANALYSIS_TIMEOUT_MS = 15000;

export const fetchImpact = async ({ jiraKeys, changedFiles, prTitle, prUrl }) => {
  const url = process.env.BLAST_RADIUS_URL;
  const secret = process.env.BLAST_RADIUS_SECRET;
  if (!url || !secret) throw new Error('Context app connection is not configured.');
  const controller = typeof AbortController !== 'undefined' ? new AbortController() : null;
  const timer = controller ? setTimeout(() => controller.abort(), ANALYSIS_TIMEOUT_MS) : null;
  try {
    const res = await fetch(url, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'x-blast-radius-secret': secret },
      body: JSON.stringify({ jiraKeys, changedFiles, prTitle, prUrl }),
      ...(controller ? { signal: controller.signal } : {}),
    });
    if (!res.ok) throw new Error(`Context app returned ${res.status}`);
    return await res.json();
  } finally {
    if (timer) clearTimeout(timer);
  }
};

export const buildReport = async ({ workspaceId, repositoryId, pullRequestId }) => {
  const summary = await loadPullRequestContext({ workspaceId, repositoryId, pullRequestId });
  const changedFiles = summary.files.map((f) => f.path);

  const [impactResult, ownersResult] = await Promise.allSettled([
    summary.jiraKeys.length || changedFiles.length
      ? fetchImpact({ jiraKeys: summary.jiraKeys, changedFiles, prTitle: summary.title, prUrl: summary.url })
      : Promise.resolve(null),
    loadCodeowners({ workspaceId, repositoryId, commit: summary.sourceCommit, files: changedFiles }),
  ]);

  const report = { summary, impact: null, impactError: null, codeowners: null, codeownersError: null };
  if (impactResult.status === 'fulfilled') report.impact = impactResult.value;
  else {
    console.error('Impact analysis failed:', impactResult.reason && impactResult.reason.message);
    report.impactError = 'Jira and Confluence context is unavailable right now.';
  }
  if (ownersResult.status === 'fulfilled') report.codeowners = ownersResult.value;
  else {
    console.error('CODEOWNERS failed:', ownersResult.reason && ownersResult.reason.message);
    report.codeownersError = 'Could not read CODEOWNERS.';
  }
  return report;
};

export const summarizeForMergeCheck = (report) => {
  const { summary, impact } = report;
  if (!summary.jiraKeys.length && !impact) {
    return 'Blast Radius: no Jira key found in the title, branch, or commits. Add one (for example TD-2) so we can trace the impact.';
  }
  if (!impact) {
    return `Blast Radius: linked ${summary.jiraKeys.join(', ')}; ${summary.files.length} file(s) changed. Jira/Confluence context unavailable, check skipped.`;
  }
  const risk = String(impact.riskLevel || 'unknown').toUpperCase();
  const incidents = (impact.relatedIncidents || []).length;
  const decisions = (impact.confluenceDecisions || []).length;
  const reason = (impact.riskReasons || [])[0] || '';
  return `Blast Radius: ${risk} risk. ${incidents} past incident(s), ${decisions} decision doc(s) for ${summary.jiraKeys.join(', ') || 'this change'}. ${reason}`.trim();
};
