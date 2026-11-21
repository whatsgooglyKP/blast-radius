import crypto from 'node:crypto';
import { analyzePullRequest } from './lib/analyze';

const json = (statusCode, body) => ({
  statusCode,
  headers: { 'Content-Type': ['application/json'] },
  body: JSON.stringify(body),
});

const header = (request, name) => {
  const value = (request.headers || {})[name.toLowerCase()];
  return Array.isArray(value) ? value[0] : value;
};

const secretMatches = (given) => {
  const expected = process.env.BLAST_RADIUS_SECRET;
  if (!expected || !given) return false;
  const a = Buffer.from(String(given));
  const b = Buffer.from(expected);
  return a.length === b.length && crypto.timingSafeEqual(a, b);
};

/**
 * POST { jiraKeys: [], changedFiles: [], prTitle, prUrl }
 * Header: x-blast-radius-secret: <shared secret>
 * Called by the Bitbucket PR app; returns the impact summary as JSON.
 */
export const analyzeWebtrigger = async (request) => {
  if (String(request.method || 'POST').toUpperCase() !== 'POST') {
    return json(405, { error: 'Use POST.' });
  }
  if (!secretMatches(header(request, 'x-blast-radius-secret'))) {
    return json(401, { error: 'Unauthorized.' });
  }
  let payload;
  try {
    payload = JSON.parse(request.body || '{}');
  } catch (e) {
    return json(400, { error: 'Body must be JSON.' });
  }
  if (!Array.isArray(payload.jiraKeys) || !Array.isArray(payload.changedFiles)) {
    return json(400, { error: 'jiraKeys and changedFiles must be arrays.' });
  }
  try {
    const result = await analyzePullRequest(payload);
    console.log(
      `Analyzed ${payload.prUrl || payload.prTitle || 'PR'}: risk=${result.riskLevel} incidents=${result.relatedIncidents.length} decisions=${result.confluenceDecisions.length}`
    );
    return json(200, result);
  } catch (e) {
    console.error('Analysis failed:', e.message);
    return json(500, { error: 'Analysis failed.' });
  }
};
