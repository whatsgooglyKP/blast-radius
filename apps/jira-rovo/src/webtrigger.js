import { analyzePullRequest } from './lib/analyze';
import { isAuthorized } from './lib/connection';
import { runDigest } from './lib/digest';
import { draftGoalUpdate } from './lib/goals';
import { saveGoalDetails } from './lib/goalStore';
import { getBlastRadius } from './prAction';
import { listAnalyses, saveAnalysis } from './lib/store';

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
 * POST { jiraKeys: [], changedFiles: [], prTitle, prUrl, prRisk?, pr?: { id, state, approvedBy, author: { accountId, displayName } } }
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
    const pr = payload.pr && typeof payload.pr === 'object' ? payload.pr : {};
    const result = await analyzePullRequest({ ...payload, author: pr.author || null });
    // Connection tests send no keys or files; don't put them in the digest.
    const isTest = !payload.jiraKeys.length && !payload.changedFiles.length;
    let saved = null;
    try {
      if (!isTest) saved = await saveAnalysis(result, pr, payload);
    } catch (e) {
      console.warn('Could not store analysis for digest:', e.message);
    }
    // Draft a goal update for each goal this PR moves, from every stored PR
    // linked to that goal (this one included). Drafts only; never posted.
    if (result.goals.length) {
      let records = [];
      try {
        records = (await listAnalyses()).map((e) => e.value);
      } catch (e) {
        console.warn('Could not list analyses for goal drafts:', e.message);
      }
      if (saved && !records.some((r) => r.prUrl === saved.prUrl)) records.push(saved);
      for (const goal of result.goals) {
        goal.draftUpdate = draftGoalUpdate(goal, records);
      }
    }
    delete result.goalSources;
    console.log(
      `Analyzed ${payload.prUrl || payload.prTitle || 'PR'}: risk=${result.riskLevel} incidents=${result.relatedIncidents.length} decisions=${result.confluenceDecisions.length} goals=${result.goals
        .map((g) => g.key || g.uuid)
        .join(',') || 'none'}`
    );
    return json(200, result);
  } catch (e) {
    console.error('Analysis failed:', e.message);
    return json(500, { error: 'Analysis failed.' });
  }
};

/**
 * POST (same secret header) { pullRequest: "PR 1" | link | Jira key }
 * Returns { answer }: exactly the markdown the Rovo agent's get-blast-radius
 * action returns, so the answer can be checked without opening Rovo chat.
 */
export const askWebtrigger = async (request) => {
  const denied = await guard(request);
  if (denied) return denied;
  let body;
  try {
    body = JSON.parse(request.body || '{}');
  } catch (e) {
    return json(400, { error: 'Body must be JSON.' });
  }
  return json(200, { answer: await getBlastRadius({ pullRequest: body.pullRequest || body.query || '' }) });
};

/** POST (same secret header): build the weekly digest page right now. */
export const digestWebtrigger = async (request) => {
  const denied = await guard(request);
  if (denied) return denied;
  try {
    const r = await runDigest();
    return json(r.ok === false ? 409 : 200, r);
  } catch (e) {
    console.error('Digest failed:', e.message);
    return json(500, { error: e.message });
  }
};

/**
 * POST (same secret header) { goals: [{ id, key?, name, status?, targetDate?, url? }] }
 * Imports goal details into the goal directory. Meant for teams that read
 * their goals with the Goals GraphQL API (API token + read:goal:goals) outside
 * Forge, because Forge apps can't request that scope yet.
 */
export const goalDetailsWebtrigger = async (request) => {
  const denied = await guard(request);
  if (denied) return denied;
  let payload;
  try {
    payload = JSON.parse(request.body || '{}');
  } catch (e) {
    return json(400, { error: 'Body must be JSON.' });
  }
  if (!Array.isArray(payload.goals)) return json(400, { error: 'goals must be an array.' });
  try {
    const result = await saveGoalDetails(payload.goals, 'import');
    console.log(`Goal details imported: saved=${result.saved} skipped=${result.skipped.length}`);
    return json(200, result);
  } catch (e) {
    console.error('Goal import failed:', e.message);
    return json(500, { error: 'Goal import failed.' });
  }
};
