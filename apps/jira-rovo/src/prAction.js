/**
 * Rovo actions:
 *   - "get-blast-radius": full impact analysis for a pull request the user
 *     names in chat ("PR 1", a Bitbucket link, a Jira key, or title words).
 *   - "list-recent-prs": read-only portfolio summary of recently analyzed PRs
 *     sorted by risk, blockers, incident count, and linked goals.
 *
 * The Context app has no Bitbucket access, so it finds pull requests in
 * the analyses the Bitbucket PR app stored through the analyze webtrigger
 * (changed files + PR-only risk), then re-runs the Jira/Confluence analysis
 * so incidents, docs, goals and reviewers are current. With nothing stored,
 * get-blast-radius falls back to a Jira-key-only analysis.
 */
import { analyzePullRequest } from './lib/analyze';
import { formatBlastRadius, formatNotFound, formatRecentPrs } from './lib/answer';
import { draftGoalUpdate } from './lib/goals';
import { findRecords, parsePrQuery } from './lib/prLookup';
import { listAnalyses } from './lib/store';

const ASK = 'Which pull request? Give me a PR number (for example "PR 1"), a Bitbucket pull request link, or a Jira work item key such as TD-2.';

const queryFrom = (payload) => {
  if (!payload) return '';
  const v = payload.pullRequest || payload.query || payload.pr || '';
  return String(v).trim();
};

export async function getBlastRadius(payload) {
  const query = queryFrom(payload);
  if (!query) return ASK;
  try {
    const q = parsePrQuery(query);
    let records = [];
    try {
      records = (await listAnalyses()).map((e) => e.value);
    } catch (e) {
      console.warn('Could not list stored analyses:', e.message);
    }
    const { matches, by } = findRecords(records, q);
    const record = matches[0] || null;

    let input;
    if (record) {
      input = {
        jiraKeys: record.jiraKeys || [],
        changedFiles: record.changedFiles || [],
        prTitle: record.prTitle || '',
        prUrl: record.prUrl || '',
        prRisk: record.prRisk || null,
        author: record.author || null,
      };
    } else if (q.jiraKeys.length) {
      input = { jiraKeys: q.jiraKeys, changedFiles: [], prTitle: '', prUrl: '' };
    } else {
      return formatNotFound(query, [...records].sort((a, b) => Date.parse(b.analyzedAt || 0) - Date.parse(a.analyzedAt || 0)));
    }

    const result = await analyzePullRequest(input);
    if (!record && !result.linkedIssues.length) {
      return `I couldn't read ${q.jiraKeys.join(', ')} in Jira, and no analyzed pull request mentions it. Check the key, or open the pull request in Bitbucket once so Blast Radius can analyze it.`;
    }
    // Older stored analyses have no changed files; keep their PR-based risk.
    if (record && !(record.changedFiles || []).length && !record.prRisk && record.riskLevel) {
      result.riskLevel = record.riskLevel;
      result.riskScore = record.riskScore;
      result.riskReasons = record.riskReasons || result.riskReasons;
    }
    // Goal update drafts come from every stored PR linked to the goal. Drafts only; never posted.
    for (const goal of result.goals || []) goal.draftUpdate = draftGoalUpdate(goal, records);

    console.log(`Rovo blast radius: query matched by=${by} pr=${record ? record.prUrl : 'none'} keys=${input.jiraKeys.join(',')} risk=${result.riskLevel} reviewers=${(result.suggestedReviewers || []).length}`);
    return formatBlastRadius(result, {
      source: record ? 'stored' : 'jira',
      record,
      by,
      others: Math.max(0, matches.length - 1),
      prId: q.prId,
    });
  } catch (e) {
    console.error('Rovo blast radius failed:', e.message);
    return `Blast Radius couldn't finish the analysis just now (${e.message}). Try again in a moment.`;
  }
}

export async function listRecentPrs(payload) {
  try {
    const records = (await listAnalyses()).map((e) => e.value);
    const riskLevel = payload && payload.riskLevel ? String(payload.riskLevel).trim() : '';
    console.log(`Rovo list recent PRs: total=${records.length} filter=${riskLevel || 'all'}`);
    return formatRecentPrs(records, { riskLevel });
  } catch (e) {
    console.error('Rovo list recent PRs failed:', e.message);
    return `Blast Radius couldn't list recent pull requests just now (${e.message}). Try again in a moment.`;
  }
}
