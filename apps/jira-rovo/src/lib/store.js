/**
 * Persists each analysis in Forge KVS so the weekly digest can report on it.
 * One record per pull request URL (the latest analysis wins), keyed
 * analysis:<hash>. Records older than RETENTION_DAYS are pruned by the digest.
 */
import crypto from 'node:crypto';
import { kvs, WhereConditions } from '@forge/kvs';

export const PREFIX = 'analysis:';
export const RETENTION_DAYS = 60;

const keyFor = (prUrl, prTitle) =>
  `${PREFIX}${crypto.createHash('sha256').update(prUrl || prTitle || 'unknown').digest('hex').slice(0, 32)}`;

/**
 * pr: optional Bitbucket facts sent by the PR app ({ id, state, approvedBy, author })
 * used to draft goal updates ("TD-2 merged ... reviewed by Kevin").
 * input: the PR app's changed files and PR-only risk, kept so the Rovo agent
 * can re-run the analysis later without access to Bitbucket.
 */
export const saveAnalysis = async (result, pr = {}, input = {}) => {
  const record = {
    prUrl: result.pullRequest.url,
    prTitle: result.pullRequest.title,
    analyzedAt: result.generatedAt,
    riskLevel: result.riskLevel,
    riskScore: result.riskScore,
    riskReasons: result.riskReasons.slice(0, 6),
    jiraKeys: result.linkedIssues.map((i) => i.key),
    incidents: result.relatedIncidents.map(({ key, summary, url }) => ({ key, summary, url })),
    decisions: result.confluenceDecisions.map(({ id, title, url }) => ({ id, title, url })),
    prId: pr.id || undefined,
    prState: pr.state ? String(pr.state).toUpperCase().slice(0, 20) : 'OPEN',
    approvedBy: Array.isArray(pr.approvedBy) ? pr.approvedBy.slice(0, 5).map((n) => String(n).slice(0, 80)) : [],
    workSummary: result.linkedIssues[0] ? result.linkedIssues[0].summary : undefined,
    openBlockers: (result.openBlockers || []).map(({ key, summary }) => ({ key, summary })),
    goals: (result.goals || []).map(({ id, uuid, name }) => ({ id, uuid, name })),
    goalSources: (result.goalSources || []).slice(0, 10),
    parentKeys: (result.parentKeys || []).slice(0, 10),
    relatedKeys: (result.relatedKeys || []).slice(0, 20),
    changedFiles: Array.isArray(input.changedFiles) ? input.changedFiles.filter((f) => typeof f === 'string').slice(0, 50) : [],
    prRisk:
      input.prRisk && typeof input.prRisk.score === 'number'
        ? { score: input.prRisk.score, reasons: (input.prRisk.reasons || []).slice(0, 6).map((r) => String(r).slice(0, 200)) }
        : null,
    author: pr.author && (pr.author.accountId || pr.author.displayName)
      ? { accountId: pr.author.accountId ? String(pr.author.accountId).slice(0, 128) : undefined, displayName: String(pr.author.displayName || '').slice(0, 80) }
      : null,
    reviewers: (result.suggestedReviewers || []).slice(0, 3).map(({ displayName, reason }) => ({ displayName, reason })),
  };
  await kvs.set(keyFor(record.prUrl, record.prTitle), record);
  return record;
};

export const listAnalyses = async () => {
  const all = [];
  let cursor;
  for (let page = 0; page < 20; page += 1) {
    let q = kvs.query().where('key', WhereConditions.beginsWith(PREFIX)).limit(100);
    if (cursor) q = q.cursor(cursor);
    const { results, nextCursor } = await q.getMany();
    all.push(...results);
    if (!nextCursor) break;
    cursor = nextCursor;
  }
  return all;
};

export const pruneOld = async (entries, now = Date.now()) => {
  const cutoff = now - RETENTION_DAYS * 86400000;
  let removed = 0;
  for (const { key, value } of entries) {
    if (Date.parse(value.analyzedAt) < cutoff) {
      await kvs.delete(key);
      removed += 1;
    }
  }
  return removed;
};
