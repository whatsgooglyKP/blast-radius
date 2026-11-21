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

export const saveAnalysis = async (result) => {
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
