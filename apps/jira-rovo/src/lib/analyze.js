/**
 * Blast Radius impact analysis (Context app side).
 *
 * Given the Jira keys and changed files of a pull request, this pulls the
 * surrounding history out of Jira and Confluence:
 *   - linked Jira work (the keys themselves, plus blockers)
 *   - related past incidents (linked bugs + JQL text search on changed paths)
 *   - Confluence decisions (remote links on the issues + CQL text search)
 *   - suggested reviewers (assignees of related issues)
 *   - a low / medium / high risk level with one-sentence reasons
 *
 *   - Atlassian goals the work moves (Jira "Goals" field on the issues and
 *     their parents; names/status from the goal directory, see goalStore.js)
 *
 * Teamwork Graph note: there is no generally available Forge API for querying
 * Teamwork Graph from a webtrigger yet, so this uses the Jira and Confluence
 * REST APIs (asApp) as the fallback. The output shape is the same either way.
 */
import api, { route } from '@forge/api';
import { collectGoalLinks, withGoalDetails } from './goals';
import { getGoalDetails, getGoalsFieldId, readGoalsForKeys } from './goalStore';

const MAX_KEYS = 10;
const MAX_FILES = 50;
const INCIDENT_TYPES = new Set(['bug', 'incident', 'problem']);
const SENSITIVE_PATH = /(payment|charge|billing|checkout|card|auth|login|secur|crypto|token|invoice|refund)/i;
const ISSUE_FIELDS = ['summary', 'status', 'issuetype', 'assignee', 'issuelinks', 'components', 'resolutiondate', 'parent'];

let cachedBaseUrl;
const siteBaseUrl = async () => {
  if (cachedBaseUrl !== undefined) return cachedBaseUrl;
  try {
    const res = await api.asApp().requestJira(route`/rest/api/3/serverInfo`);
    cachedBaseUrl = res.ok ? (await res.json()).baseUrl : '';
  } catch (e) {
    cachedBaseUrl = '';
  }
  return cachedBaseUrl;
};

const jiraJson = async (path, options) => {
  const res = await api.asApp().requestJira(path, {
    ...options,
    headers: { Accept: 'application/json', 'Content-Type': 'application/json', ...(options && options.headers) },
  });
  if (!res.ok) throw new Error(`Jira ${res.status}: ${(await res.text()).slice(0, 200)}`);
  return res.json();
};

const confluenceJson = async (path) => {
  const res = await api.asApp().requestConfluence(path, { headers: { Accept: 'application/json' } });
  if (!res.ok) throw new Error(`Confluence ${res.status}: ${(await res.text()).slice(0, 200)}`);
  return res.json();
};

// Quote a value for JQL/CQL text search.
const quote = (s) => `"${String(s).replace(/["\\]/g, '')}"`;

const basename = (p) => p.split('/').pop();
const dirname = (p) => p.split('/').slice(0, -1).join('/');

const toIssue = (issue, base) => ({
  key: issue.key,
  summary: issue.fields.summary,
  status: issue.fields.status ? issue.fields.status.name : 'Unknown',
  statusCategory: issue.fields.status && issue.fields.status.statusCategory ? issue.fields.status.statusCategory.key : '',
  type: issue.fields.issuetype ? issue.fields.issuetype.name : 'Unknown',
  url: `${base}/browse/${issue.key}`,
});

const isIncident = (issue) => INCIDENT_TYPES.has(String(issue.type).toLowerCase());

/** Search terms for changed files: file names plus their folders. */
export const fileSearchTerms = (changedFiles) => {
  const terms = new Set();
  for (const p of changedFiles.slice(0, MAX_FILES)) {
    const name = basename(p);
    if (name && /\.[a-z0-9]+$/i.test(name)) terms.add(name);
    const dir = dirname(p);
    // Folder paths like src/payments are specific enough to be useful.
    if (dir && dir.includes('/')) terms.add(dir);
  }
  return [...terms].slice(0, 12);
};

/**
 * Pure risk scoring so it can be unit tested.
 *
 * If the PR app sends its own path/diff/test heuristics (prRisk), those are
 * the base and this only adds what needs Jira/Confluence: past incidents and
 * open blockers. Otherwise (direct calls, Rovo) it scores sensitive paths
 * itself. Thresholds: high >= 4, medium >= 2.
 */
export const scoreRisk = ({ changedFiles, incidents, openBlockers, decisions, prRisk }) => {
  const reasons = [];
  let score = 0;
  if (prRisk && typeof prRisk.score === 'number') {
    score += Math.max(0, Math.min(prRisk.score, 6));
    for (const r of (prRisk.reasons || []).slice(0, 6)) reasons.push(String(r).slice(0, 200));
  } else {
    const isTest = (f) => /(^|\/)(test|tests|__tests__|spec)\//i.test(f) || /\.(test|spec)\.[a-z]+$/i.test(f);
    const sensitive = [
      ...new Set(changedFiles.filter((f) => !isTest(f) && SENSITIVE_PATH.test(f)).map((f) => dirname(f) || f)),
    ];
    if (sensitive.length) {
      score += 2;
      reasons.push(`Touches a sensitive area (${sensitive.slice(0, 3).join(', ')}).`);
    }
    if (changedFiles.length > 20) {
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
    reasons.push(`${decisions.length} Confluence decision page${decisions.length > 1 ? 's' : ''} cover this code; check the change follows them.`);
  }
  const riskLevel = score >= 4 ? 'high' : score >= 2 ? 'medium' : 'low';
  if (!reasons.length) reasons.push('No sensitive paths, past incidents, or open blockers found.');
  return { riskLevel, riskScore: score, riskReasons: reasons };
};

export const analyzePullRequest = async ({ jiraKeys = [], changedFiles = [], prTitle = '', prUrl = '', prRisk = null }) => {
  const base = await siteBaseUrl();
  const notes = [];
  const keys = [...new Set(jiraKeys.filter((k) => /^[A-Z][A-Z0-9]{1,9}-\d+$/.test(k)))].slice(0, MAX_KEYS);
  const files = changedFiles.filter((f) => typeof f === 'string').slice(0, MAX_FILES);

  // 1. Linked Jira work, plus the issues they link to.
  const linkedIssues = [];
  const rawIssues = [];
  for (const key of keys) {
    try {
      const issue = await jiraJson(route`/rest/api/3/issue/${key}?fields=${ISSUE_FIELDS.join(',')}`);
      rawIssues.push(issue);
      linkedIssues.push(toIssue(issue, base));
    } catch (e) {
      notes.push(`Could not read ${key}: ${e.message}`);
    }
  }

  const neighbours = new Map(); // key -> { issue, relation }
  const openBlockers = [];
  for (const issue of rawIssues) {
    for (const link of issue.fields.issuelinks || []) {
      const other = link.inwardIssue || link.outwardIssue;
      if (!other || keys.includes(other.key)) continue;
      const relation = link.inwardIssue ? link.type.inward : link.type.outward;
      const summary = toIssue(other, base);
      neighbours.set(other.key, { ...summary, relation, via: issue.key });
      if (relation === 'is blocked by' && summary.statusCategory !== 'done') {
        openBlockers.push(summary);
      }
    }
  }

  // 2. Related past incidents: linked bugs, plus a JQL text search on paths.
  const incidents = new Map();
  const searchAssignees = new Map();
  for (const n of neighbours.values()) {
    if (isIncident(n)) incidents.set(n.key, { ...n, matchedBy: `${n.relation} ${n.via}` });
  }
  const terms = fileSearchTerms(files);
  const components = [...new Set(rawIssues.flatMap((i) => (i.fields.components || []).map((c) => c.name)))];
  const clauses = terms.map((t) => `text ~ ${quote(t)}`);
  if (components.length) clauses.push(`component in (${components.map(quote).join(', ')})`);
  if (clauses.length) {
    const jql = `issuetype = Bug AND statusCategory = Done AND (${clauses.join(' OR ')}) ORDER BY resolutiondate DESC`;
    try {
      const result = await jiraJson(route`/rest/api/3/search/jql`, {
        method: 'POST',
        body: JSON.stringify({ jql, fields: ISSUE_FIELDS, maxResults: 10 }),
      });
      for (const issue of result.issues || []) {
        if (keys.includes(issue.key)) continue;
        if (issue.fields.assignee) searchAssignees.set(issue.key, issue.fields.assignee);
        const prev = incidents.get(issue.key);
        incidents.set(issue.key, {
          ...toIssue(issue, base),
          matchedBy: prev ? `${prev.matchedBy}; text matches changed files` : 'text matches changed files',
          assignee: issue.fields.assignee ? issue.fields.assignee.displayName : undefined,
        });
      }
    } catch (e) {
      notes.push(`Incident search failed: ${e.message}`);
    }
  }

  // Fill in assignees for linked incidents/neighbours (links don't include them).
  const needAssignee = [...new Set([...incidents.keys(), ...neighbours.keys()])].filter(
    (k) => !(incidents.get(k) && incidents.get(k).assignee)
  );
  const assignees = new Map(searchAssignees); // key -> {accountId, displayName}
  for (const issue of rawIssues) {
    if (issue.fields.assignee) assignees.set(issue.key, issue.fields.assignee);
  }
  if (needAssignee.length) {
    try {
      const result = await jiraJson(route`/rest/api/3/search/jql`, {
        method: 'POST',
        body: JSON.stringify({ jql: `key in (${needAssignee.join(',')})`, fields: ['assignee'], maxResults: 50 }),
      });
      for (const issue of result.issues || []) {
        if (issue.fields.assignee) assignees.set(issue.key, issue.fields.assignee);
      }
    } catch (e) {
      notes.push(`Assignee lookup failed: ${e.message}`);
    }
  }
  const relatedIncidents = [...incidents.values()].map((i) => ({
    key: i.key,
    summary: i.summary,
    status: i.status,
    type: i.type,
    url: i.url,
    matchedBy: i.matchedBy,
  }));

  // 3. Confluence decisions: remote links on the issues, then CQL search.
  const decisions = new Map();
  for (const key of keys) {
    try {
      const links = await jiraJson(route`/rest/api/3/issue/${key}/remotelink`);
      for (const link of links || []) {
        const url = link.object && link.object.url;
        const pageId = (link.globalId && (link.globalId.match(/pageId=(\d+)/) || [])[1]) ||
          (url && (url.match(/pageId=(\d+)/) || url.match(/\/pages\/(\d+)/) || [])[1]);
        if (!pageId) continue;
        decisions.set(pageId, {
          id: pageId,
          title: link.object.title,
          url: `${base}/wiki/pages/viewpage.action?pageId=${pageId}`,
          matchedBy: `linked from ${key}`,
        });
      }
    } catch (e) {
      notes.push(`Remote links for ${key} failed: ${e.message}`);
    }
  }
  const cqlTerms = [...keys, ...terms.filter((t) => !t.includes('/'))];
  if (cqlTerms.length) {
    const cql = `type = page AND (${cqlTerms.map((t) => `text ~ ${quote(t)}`).join(' OR ')})`;
    try {
      const result = await confluenceJson(route`/wiki/rest/api/search?cql=${cql}&limit=${10}`);
      for (const r of result.results || []) {
        const id = r.content && r.content.id;
        if (!id) continue;
        const prev = decisions.get(id);
        decisions.set(id, {
          id,
          title: r.content.title || r.title,
          url: `${base}/wiki${(r.content._links && r.content._links.webui) || r.url || `/pages/viewpage.action?pageId=${id}`}`,
          space: r.resultGlobalContainer ? r.resultGlobalContainer.title : undefined,
          matchedBy: prev ? `${prev.matchedBy}; text search` : 'text search',
        });
      }
    } catch (e) {
      notes.push(`Confluence search failed: ${e.message}`);
    }
  }
  const confluenceDecisions = [...decisions.values()];

  // 4. Suggested reviewers: assignees of the related issues and incidents.
  const reviewerMap = new Map();
  const addReviewer = (user, reason) => {
    if (!user || !user.accountId) return;
    const r = reviewerMap.get(user.accountId) || { accountId: user.accountId, displayName: user.displayName, reasons: [] };
    if (!r.reasons.includes(reason)) r.reasons.push(reason);
    reviewerMap.set(user.accountId, r);
  };
  for (const [key, user] of assignees) {
    const tag = keys.includes(key) ? `assignee of ${key}` : incidents.has(key) ? `fixed incident ${key}` : `assignee of linked ${key}`;
    addReviewer(user, tag);
  }
  const suggestedReviewers = [...reviewerMap.values()]
    .sort((a, b) => b.reasons.length - a.reasons.length)
    .slice(0, 5);

  // 5. Risk.
  const risk = scoreRisk({ changedFiles: files, incidents: relatedIncidents, openBlockers, decisions: confluenceDecisions, prRisk });

  // 6. Goals this PR moves: the Goals field on each linked issue and on its
  //    parent (usually the epic), read with Jira REST as the app.
  let goals = [];
  const goalSources = []; // [{ issueId, key, goalIds }] used by the Teamwork Graph sync
  try {
    const fieldId = await getGoalsFieldId();
    if (fieldId && rawIssues.length) {
      const parentOf = new Map();
      for (const issue of rawIssues) {
        const p = issue.fields.parent;
        if (p && p.key) parentOf.set(issue.key, p);
      }
      const lookup = [...new Set([...rawIssues.map((i) => i.key), ...[...parentOf.values()].map((p) => p.key)])];
      const goalMap = await readGoalsForKeys(lookup, fieldId);
      const ids = new Map([...rawIssues.map((i) => [i.key, i.id]), ...[...parentOf.values()].map((p) => [p.key, p.id])]);
      for (const [key, goalIds] of goalMap) if (goalIds.length) goalSources.push({ key, issueId: ids.get(key), goalIds });
      const links = collectGoalLinks(
        rawIssues.map((i) => {
          const p = parentOf.get(i.key);
          return {
            key: i.key,
            summary: i.fields.summary,
            goals: goalMap.get(i.key) || [],
            parent: p
              ? {
                  key: p.key,
                  summary: p.fields && p.fields.summary,
                  type: p.fields && p.fields.issuetype ? p.fields.issuetype.name : '',
                  goals: goalMap.get(p.key) || [],
                }
              : null,
          };
        })
      );
      goals = withGoalDetails(links, await getGoalDetails(links.map((g) => g.uuid)), base);
    } else if (!fieldId) {
      notes.push('Goals field not found in Jira; goal tracking is off for this site.');
    }
  } catch (e) {
    notes.push(`Goal lookup failed: ${e.message}`);
  }

  return {
    pullRequest: { title: prTitle, url: prUrl },
    linkedIssues,
    relatedWork: [...neighbours.values()]
      .filter((n) => !incidents.has(n.key))
      .map(({ key, summary, status, type, url, relation, via }) => ({ key, summary, status, type, url, relation, via })),
    relatedIncidents,
    confluenceDecisions,
    suggestedReviewers,
    ...risk,
    openBlockers: openBlockers.map(({ key, summary, status, url }) => ({ key, summary, status, url })),
    goals,
    goalSources,
    source: 'jira-confluence-rest',
    notes,
    generatedAt: new Date().toISOString(),
  };
};
