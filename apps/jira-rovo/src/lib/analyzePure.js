import { isDefaultPolicy, sensitiveMatcher, withPolicyDefaults } from './policyPure.js';

/**
 * Pure helpers for Blast Radius impact analysis (no Forge imports, unit tested).
 */

export const MAX_KEYS = 10;
export const MAX_FILES = 50;
export const JIRA_KEY_RE = /^[A-Z][A-Z0-9_]{1,15}-\d+$/;
export const INCIDENT_TYPES = new Set(['bug', 'incident', 'problem']);
const SENSITIVE_PATH = /(payment|charge|billing|checkout|card|auth|login|secur|crypto|token|invoice|refund)/i;

export const isValidJiraKey = (key) => typeof key === 'string' && JIRA_KEY_RE.test(key);

export const filterValidJiraKeys = (keys, max = MAX_KEYS) =>
  [...new Set((Array.isArray(keys) ? keys : []).filter(isValidJiraKey))].slice(0, max);

/** Quote a value safely for JQL/CQL text search (strips quotes, backslashes, and control chars). */
export const quote = (s) =>
  `"${String(s == null ? '' : s)
    .replace(/[\x00-\x1f\x7f]/g, ' ')
    .replace(/["\\]/g, '')
    .replace(/\s+/g, ' ')
    .trim()}"`;

const basename = (p) => p.split('/').pop();
const dirname = (p) => p.split('/').slice(0, -1).join('/');

/** Search terms for changed files: file names plus their folders. */
export const fileSearchTerms = (changedFiles) => {
  const terms = new Set();
  for (const p of (changedFiles || []).slice(0, MAX_FILES)) {
    if (typeof p !== 'string') continue;
    const name = basename(p);
    if (name && /\.[a-z0-9]+$/i.test(name)) terms.add(name);
    const dir = dirname(p);
    // Folder paths like src/payments are specific enough to be useful.
    if (dir && dir.includes('/')) terms.add(dir);
  }
  return [...terms].slice(0, 12);
};

/**
 * Builds the incident search JQL. When allTypes is true, queries Bug, Incident,
 * and Problem; callers fall back to allTypes: false (Bug only) if a Jira site
 * returns HTTP 400 because Incident/Problem issue types don't exist.
 */
export const buildIncidentJql = (clauses, { allTypes = true } = {}) => {
  const typeClause = allTypes ? 'issuetype in (Bug, Incident, Problem)' : 'issuetype = Bug';
  return `${typeClause} AND statusCategory = Done AND (${clauses.join(' OR ')}) ORDER BY resolutiondate DESC`;
};

/**
 * Runs the incident JQL search across Bug/Incident/Problem, falling back to
 * Bug-only when Jira rejects unknown issue types with HTTP 400.
 */
export const searchIncidentsWithFallback = async (runJql, clauses) => {
  try {
    return await runJql(buildIncidentJql(clauses, { allTypes: true }));
  } catch (e) {
    if (e && (e.status === 400 || /Jira 400\b/.test(String(e.message || '')))) {
      return await runJql(buildIncidentJql(clauses, { allTypes: false }));
    }
    throw e;
  }
};

/**
 * Pure risk scoring so it can be unit tested.
 *
 * If the PR app sends its own path/diff/test heuristics (prRisk), those are
 * the base and this only adds what needs Jira/Confluence: past incidents and
 * open blockers. Otherwise (direct calls, Rovo) it scores sensitive paths
 * itself. Thresholds: high >= 4, medium >= 2.
 */
export const scoreRisk = ({ changedFiles = [], incidents = [], openBlockers = [], decisions = [], prRisk = null, policy = null }) => {
  const reasons = [];
  let score = 0;
  const pol = withPolicyDefaults(policy);
  const custom = !isDefaultPolicy(pol);
  const isTest = (f) => /(^|\/)(test|tests|__tests__|spec)\//i.test(f) || /\.(test|spec)\.[a-z]+$/i.test(f);
  const defaultSensitive = (files) => [
    ...new Set(files.filter((f) => !isTest(f) && SENSITIVE_PATH.test(f)).map((f) => dirname(f) || f)),
  ];

  if (prRisk && typeof prRisk.score === 'number' && !custom) {
    score += Math.max(0, Math.min(prRisk.score, 6));
    for (const r of (prRisk.reasons || []).slice(0, 6)) reasons.push(String(r).slice(0, 200));
  } else if (prRisk && typeof prRisk.score === 'number') {
    // Custom team policy: keep the PR app's score, then adjust the sensitive-path
    // and wide-change points so the admin's policy decides those two signals.
    score += Math.max(0, Math.min(prRisk.score, 6));
    for (const r of (prRisk.reasons || []).slice(0, 6)) reasons.push(String(r).slice(0, 200));
    const wasSensitive = defaultSensitive(changedFiles).length > 0;
    const matches = sensitiveMatcher(pol.sensitivePatterns);
    const nowSensitive = [...new Set(changedFiles.filter((f) => !isTest(f) && matches(f)).map((f) => dirname(f) || f))];
    if (nowSensitive.length && !wasSensitive) {
      score += 2;
      reasons.push(`Team risk policy: touches a sensitive path (${nowSensitive.slice(0, 3).join(', ')}).`);
    } else if (!nowSensitive.length && wasSensitive) {
      score = Math.max(0, score - 2);
      reasons.push('Team risk policy: the changed paths are not on the sensitive path list.');
    }
    const wasWide = changedFiles.length > 20;
    const nowWide = changedFiles.length > pol.fileThreshold;
    if (nowWide && !wasWide) {
      score += 1;
      reasons.push(`Team risk policy: ${changedFiles.length} files changed (threshold ${pol.fileThreshold}).`);
    } else if (!nowWide && wasWide) {
      score = Math.max(0, score - 1);
    }
  } else {
    const matches = custom ? sensitiveMatcher(pol.sensitivePatterns) : (f) => SENSITIVE_PATH.test(f);
    const sensitive = [
      ...new Set(changedFiles.filter((f) => !isTest(f) && matches(f)).map((f) => dirname(f) || f)),
    ];
    if (sensitive.length) {
      score += 2;
      reasons.push(`Touches a sensitive area (${sensitive.slice(0, 3).join(', ')}).`);
    }
    const threshold = custom ? pol.fileThreshold : 20;
    if (changedFiles.length > threshold) {
      score += 1;
      reasons.push(`Large change: ${changedFiles.length} files.`);
    }
  }
  if (incidents.length) {
    score += Math.min(incidents.length, 2);
    reasons.push(
      `${incidents.length} past incident${incidents.length > 1 ? 's' : ''} hit this area (${incidents
        .slice(0, 3)
        .map((i) => i.key)
        .join(', ')}).`
    );
  }
  if (openBlockers.length) {
    score += 1;
    reasons.push(`Blocked by unfinished work: ${openBlockers.map((b) => `${b.key} ${b.summary}`).join('; ')}.`);
  }
  if (decisions.length) {
    reasons.push(
      decisions.length > 1
        ? `${decisions.length} Confluence decision pages cover this code; check the change follows them.`
        : '1 Confluence decision page covers this code; check the change follows it.'
    );
  }
  const riskLevel = score >= 4 ? 'high' : score >= 2 ? 'medium' : 'low';
  if (!reasons.length) reasons.push('No sensitive paths, past incidents, or open blockers found.');
  return { riskLevel, riskScore: score, riskReasons: reasons };
};
