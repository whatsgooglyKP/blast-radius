import { analyzePullRequest } from './lib/analyze';
import { isAuthorized } from './lib/connection';
import { runDigest } from './lib/digest';
import { saveAnalysis } from './lib/store';

const json = (statusCode, body) => ({
  statusCode,
  headers: { 'Content-Type': ['application/json'] },
  body: JSON.stringify(body),
});

const header = (request, name) => {
  const value = (request.headers || {})[name.toLowerCase()];
  return Array.isArray(value) ? value[0] : value;
};

const guard = async (request) => {
  if (String(request.method || 'POST').toUpperCase() !== 'POST') return json(405, { error: 'Use POST.' });
  if (!(await isAuthorized(header(request, 'x-blast-radius-secret')))) return json(401, { error: 'Unauthorized.' });
  return null;
};

/**
 * POST { jiraKeys: [], changedFiles: [], prTitle, prUrl, prRisk? }
 * Header: x-blast-radius-secret: <shared secret>
 * Called by the Bitbucket PR app; returns the impact summary as JSON and
 * stores it for the weekly digest.
 */
export const analyzeWebtrigger = async (request) => {
  const denied = await guard(request);
  if (denied) return denied;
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
    // Connection tests send no keys or files; don't put them in the digest.
    const isTest = !payload.jiraKeys.length && !payload.changedFiles.length;
    try {
      if (!isTest) await saveAnalysis(result);
    } catch (e) {
      console.warn('Could not store analysis for digest:', e.message);
    }
    console.log(
      `Analyzed ${payload.prUrl || payload.prTitle || 'PR'}: risk=${result.riskLevel} incidents=${result.relatedIncidents.length} decisions=${result.confluenceDecisions.length}`
    );
    return json(200, result);
  } catch (e) {
    console.error('Analysis failed:', e.message);
    return json(500, { error: 'Analysis failed.' });
  }
};

/** POST (same secret header): build the weekly digest page right now. */
export const digestWebtrigger = async (request) => {
  const denied = await guard(request);
  if (denied) return denied;
  try {
    return json(200, await runDigest());
  } catch (e) {
    console.error('Digest failed:', e.message);
    return json(500, { error: e.message });
  }
};
