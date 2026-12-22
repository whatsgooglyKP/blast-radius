/**
 * Builds the full Blast Radius report for a pull request:
 *   1. Bitbucket facts (prContext) and CODEOWNERS owners
 *   2. PR-only risk heuristics (always available, zero setup)
 *   3. Jira/Confluence impact from the Context app, when a workspace admin has
 *      linked it (see connection.js); otherwise the panel shows a hint
 *   4. Merged reviewers (CODEOWNERS + Jira history), author excluded, max 3
 *   5. Atlassian goals the linked Jira work moves, with a drafted goal update
 *      (both computed by the Context app; see apps/jira-rovo/src/lib/goals.js)
 * Each part fails independently so the panel always shows what it has.
 */
import { fetch } from '@forge/api';
import { goalsForMergeCheck } from './goalsView';
import { loadPullRequestContext } from './prContext';
import { loadCodeowners } from './codeowners';
import { appEnvironment, getConnection } from './connection';
import { assessPullRequest } from './risk';
import { buildReviewBrief, buildRiskBreakdown } from './riskBreakdown';
import { loadMembers, mergeReviewers, reviewersForMergeCheck } from './reviewers';

const ANALYSIS_TIMEOUT_MS = 15000;
const RETRYABLE_STATUS = new Set([429, 502, 503, 504]);
const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

export const fetchImpact = async (connection, payload) => {
  for (let attempt = 0; attempt <= 1; attempt += 1) {
    const controller = typeof AbortController !== 'undefined' ? new AbortController() : null;
    const timer = controller ? setTimeout(() => controller.abort(), ANALYSIS_TIMEOUT_MS) : null;
    try {
      const res = await fetch(connection.url, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'x-blast-radius-secret': connection.secret },
        body: JSON.stringify(payload),
        ...(controller ? { signal: controller.signal } : {}),
      });
      if (RETRYABLE_STATUS.has(res.status) && attempt === 0) {
        await sleep(300);
        continue;
      }
      if (res.status === 401) throw Object.assign(new Error('Context app rejected the connection code'), { reconnect: true });
      if (res.status === 404 || res.status === 410) {
        throw Object.assign(new Error(`Context app link no longer works (${res.status})`), { reconnect: true });
      }
      if (!res.ok) throw new Error(`Context app returned ${res.status}`);
      return await res.json();
    } finally {
      if (timer) clearTimeout(timer);
    }
  }
  throw new Error('Context app did not respond');
};

export const buildReport = async ({ workspaceId, repositoryId, pullRequestId, withMembers = true }) => {
  const summary = await loadPullRequestContext({ workspaceId, repositoryId, pullRequestId });
  const changedFiles = summary.files.map((f) => f.path);

  const report = {
    summary,
    environment: appEnvironment(),
    connected: false,
    connectionSource: null,
    impact: null,
    impactError: null,
    reconnect: false,
    codeowners: null,
    codeownersError: null,
    localRisk: null,
    risk: null,
    reviewers: [],
    authorOnly: false,
  };

  const [ownersResult, connection] = await Promise.all([
    loadCodeowners({ workspaceId, repositoryId, commit: summary.sourceCommit, files: changedFiles }).then(
      (v) => ({ ok: true, v }),
      (e) => ({ ok: false, e })
    ),
    getConnection(),
  ]);
  if (ownersResult.ok) report.codeowners = ownersResult.v;
  else {
    console.error('CODEOWNERS failed:', ownersResult.e.message);
    report.codeownersError = 'Could not read CODEOWNERS.';
  }

  report.localRisk = assessPullRequest(summary.files, report.codeowners);
  if (summary.filesTruncated) {
    report.localRisk.reasons.push(
      `Large PR: analyzed the first ${summary.files.length} changed files (remaining diffstat pages truncated).`
    );
  }
  report.risk = { level: report.localRisk.level, score: report.localRisk.score, reasons: report.localRisk.reasons, source: 'pull request only' };

  const membersPromise =
    withMembers && report.codeowners && report.codeowners.owners.length ? loadMembers(workspaceId) : Promise.resolve([]);

  if (connection) {
    report.connected = true;
    report.connectionSource = connection.source;
    try {
      report.impact = await fetchImpact(connection, {
        jiraKeys: summary.jiraKeys,
        changedFiles,
        prTitle: summary.title,
        prUrl: summary.url,
        prRisk: { score: report.localRisk.score, reasons: report.localRisk.reasons },
        pr: {
          id: summary.id,
          state: summary.state,
          approvedBy: summary.approvedBy,
          author: summary.authorUser
            ? { accountId: summary.authorUser.account_id, displayName: summary.authorUser.display_name }
            : null,
        },
      });
      report.risk = {
        level: report.impact.riskLevel,
        score: report.impact.riskScore,
        reasons: report.impact.riskReasons,
        source: 'pull request + Jira + Confluence',
      };
    } catch (e) {
      console.error('Impact analysis failed:', e.message);
      report.reconnect = Boolean(e.reconnect);
      report.impactError = e.reconnect
        ? 'The Jira link stopped working. A workspace admin can paste a fresh connection code.'
        : 'Jira and Confluence context is unavailable right now.';
    }
  }

  const members = await membersPromise;
  const merged = mergeReviewers({
    owners: report.codeowners ? report.codeowners.owners : [],
    jiraReviewers: report.impact ? report.impact.suggestedReviewers || [] : [],
    members,
    author: summary.authorUser,
  });
  report.reviewers = merged.reviewers;
  report.authorOnly = merged.authorOnly;
  report.riskBreakdown = buildRiskBreakdown({ localRisk: report.localRisk, summary, impact: report.impact });
  report.reviewBrief = buildReviewBrief({
    summary,
    risk: report.risk,
    breakdown: report.riskBreakdown,
    impact: report.impact,
    reviewers: report.reviewers,
  });
  return report;
};

export const summarizeForMergeCheck = (report) => {
  const { summary, impact, risk } = report;
  const level = String((risk && risk.level) || 'unknown').toUpperCase();
  const reason = (risk && risk.reasons && risk.reasons[0]) || '';
  if (!impact) {
    const tail = report.connected
      ? 'Jira/Confluence context unavailable.'
      : 'Connect Jira in workspace settings for incident and decision context.';
    const keys = summary.jiraKeys.length ? ` Linked ${summary.jiraKeys.join(', ')}.` : ' No Jira key found.';
    return `Blast Radius: ${level} risk (PR only).${keys} ${reason} ${reviewersForMergeCheck(report.reviewers)} ${tail}`.replace(/\s+/g, ' ').trim();
  }
  const incidents = (impact.relatedIncidents || []).length;
  const decisions = (impact.confluenceDecisions || []).length;
  return `Blast Radius: ${level} risk. ${incidents} past incident(s), ${decisions} decision doc(s) for ${
    summary.jiraKeys.join(', ') || 'this change'
  }. ${goalsForMergeCheck(impact.goals)} ${reason} ${reviewersForMergeCheck(report.reviewers)}`
    .replace(/\s+/g, ' ')
    .trim();
};
