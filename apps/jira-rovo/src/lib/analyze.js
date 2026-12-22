/**
 * Blast Radius impact analysis (Context app side).
 *
 * Given the Jira keys and changed files of a pull request, this pulls the
 * surrounding history out of Jira and Confluence:
 *   - linked Jira work (the keys themselves, plus blockers)
 *   - related past incidents (linked bugs/incidents + JQL text search on changed paths)
 *   - Confluence decisions (remote links on the issues + CQL text search)
 *   - suggested reviewers (assignees/resolvers of related issues + Confluence doc owners)
 *   - a low / medium / high risk level with one-sentence reasons
 *   - Atlassian goals the work moves (Jira "Goals" field on the issues and
 *     their parents; names/status from the goal directory, see goalStore.js)
 */
import api, { route } from '@forge/api';
import {
  INCIDENT_TYPES,
  MAX_FILES,
  fileSearchTerms,
  filterValidJiraKeys,
  isValidJiraKey,
  quote,
  scoreRisk,
  searchIncidentsWithFallback,
} from './analyzePure';
import { collectGoalLinks, withGoalDetails } from './goals';
import { getGoalDetails, getGoalsFieldId, readGoalsForKeys } from './goalStore';
import { getRiskPolicy } from './settings';
import { withRetry } from './retry';
import { resolverFromChangelog, suggestReviewers } from './reviewers';
import { isDigestPage } from './settingsPure';

export { fileSearchTerms, isValidJiraKey, quote, scoreRisk };

const ISSUE_FIELDS = ['summary', 'status', 'issuetype', 'assignee', 'issuelinks', 'components', 'resolutiondate', 'parent'];

let cachedBaseUrl;
const siteBaseUrl = async () => {
  if (cachedBaseUrl !== undefined) return cachedBaseUrl;
  try {
    const res = await withRetry(() => api.asApp().requestJira(route`/rest/api/3/serverInfo`));
    cachedBaseUrl = res.ok ? (await res.json()).baseUrl : '';
  } catch (e) {
    cachedBaseUrl = '';
  }
  return cachedBaseUrl;
};

const httpError = (label, status, bodyText) =>
  Object.assign(new Error(`${label} ${status}: ${String(bodyText || '').slice(0, 200)}`), { status });

const jiraJson = async (path, options) => {
  const res = await withRetry(() =>
    api.asApp().requestJira(path, {
      ...options,
      headers: { Accept: 'application/json', 'Content-Type': 'application/json', ...(options && options.headers) },
    })
  );
  if (!res.ok) throw httpError('Jira', res.status, await res.text());
  return res.json();
};

const confluenceJson = async (path) => {
  const res = await withRetry(() =>
    api.asApp().requestConfluence(path, { headers: { Accept: 'application/json' } })
  );
  if (!res.ok) throw httpError('Confluence', res.status, await res.text());
  return res.json();
};

const toIssue = (issue, base) => ({
  key: issue.key,
  summary: issue.fields.summary,
  status: issue.fields.status ? issue.fields.status.name : 'Unknown',
  statusCategory: issue.fields.status && issue.fields.status.statusCategory ? issue.fields.status.statusCategory.key : '',
  type: issue.fields.issuetype ? issue.fields.issuetype.name : 'Unknown',
  url: `${base}/browse/${issue.key}`,
});

const isIncident = (issue) => INCIDENT_TYPES.has(String(issue.type).toLowerCase());

const MAX_REVIEW_LOOKUPS = 5;

/** Jira user lookup with a per-call cache; null for unknown or app users. */
const userLookup = () => {
  const cache = new Map();
  return async (accountId) => {
    if (!accountId) return null;
    if (!cache.has(accountId)) {
      cache.set(
        accountId,
        jiraJson(route`/rest/api/3/user?accountId=${accountId}`)
          .then((u) => ({ accountId: u.accountId, displayName: u.displayName, accountType: u.accountType }))
          .catch(() => null)
      );
    }
    return cache.get(accountId);
  };
};

const toPerson = (u) => (u && u.accountId ? { accountId: u.accountId, displayName: u.displayName, accountType: u.accountType } : null);

/**
 * Gathers reviewer evidence in parallel (incident resolvers from the
 * changelog, Confluence page owners and last editors) and ranks people.
 */
export const findReviewers = async ({ incidents, assignees, decisions, rawIssues, author, notes }) => {
  const lookup = userLookup();
  const incidentRows = await Promise.all(
    incidents.slice(0, MAX_REVIEW_LOOKUPS).map(async (i) => {
      let resolver = null;
      try {
        const log = await jiraJson(route`/rest/api/3/issue/${i.key}/changelog?maxResults=${100}`);
        resolver = toPerson(resolverFromChangelog(log.values || log.histories || []));
      } catch (e) {
        notes.push(`Changelog for ${i.key} failed: ${e.message}`);
      }
      return { key: i.key, summary: i.summary, assignee: toPerson(assignees.get(i.key)), resolver };
    })
  );
  const pageRows = await Promise.all(
    decisions.slice(0, MAX_REVIEW_LOOKUPS).map(async (d) => {
      try {
        const page = await confluenceJson(route`/wiki/api/v2/pages/${d.id}`);
        const ownerId = page.ownerId || page.authorId;
        const editorId = page.version && page.version.authorId;
        const [owner, lastEditor] = await Promise.all([lookup(ownerId), lookup(editorId)]);
        return { id: d.id, title: d.title || page.title, url: d.url, owner, lastEditor };
      } catch (e) {
        notes.push(`Page ${d.id} owner lookup failed: ${e.message}`);
        return { id: d.id, title: d.title, url: d.url, owner: null, lastEditor: null };
      }
    })
  );
  const stories = rawIssues.map((i) => ({ key: i.key, summary: i.fields.summary, assignee: toPerson(i.fields.assignee) }));
  const { reviewers, authorExcluded, authorHistory } = suggestReviewers({ incidents: incidentRows, pages: pageRows, stories, author });
  // Pages that name owners or on-call people: a fallback when no second reviewer is found.
  const ownerDocs = pageRows
    .filter((p) => /owner|on-?call|runbook|maintainer/i.test(p.title || ''))
    .slice(0, 2)
    .map((p) => ({ title: p.title, url: p.url }));
  return {
    suggestedReviewers: reviewers,
    reviewerNotes: {
      authorExcluded,
      author: authorHistory,
      ownerDocs,
      incidentsWithPeople: incidentRows.filter((r) => r.assignee || r.resolver).length,
      pagesWithPeople: pageRows.filter((r) => r.owner || r.lastEditor).length,
    },
  };
};

export const analyzePullRequest = async ({ jiraKeys = [], changedFiles = [], prTitle = '', prUrl = '', prRisk = null, author = null }) => {
  const base = await siteBaseUrl();
  const notes = [];
  const keys = filterValidJiraKeys(jiraKeys);
  const files = (Array.isArray(changedFiles) ? changedFiles : []).filter((f) => typeof f === 'string').slice(0, MAX_FILES);

  // 1. Linked Jira work (fetched in parallel), plus the issues they link to.
  const issueResults = await Promise.all(
    keys.map(async (key) => {
      try {
        const issue = await jiraJson(route`/rest/api/3/issue/${key}?fields=${ISSUE_FIELDS.join(',')}`);
        return { ok: true, issue };
      } catch (e) {
        return { ok: false, key, error: e.message };
      }
    })
  );
  const linkedIssues = [];
  const rawIssues = [];
  for (const r of issueResults) {
    if (r.ok) {
      rawIssues.push(r.issue);
      linkedIssues.push(toIssue(r.issue, base));
    } else {
      notes.push(`Could not read ${r.key}: ${r.error}`);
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

  // 2. Related past incidents: linked bugs/incidents, plus a JQL text search on paths.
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
    try {
      const result = await searchIncidentsWithFallback(
        (jql) =>
          jiraJson(route`/rest/api/3/search/jql`, {
            method: 'POST',
            body: JSON.stringify({ jql, fields: ISSUE_FIELDS, maxResults: 10 }),
          }),
        clauses
      );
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
    (k) => isValidJiraKey(k) && !(incidents.get(k) && incidents.get(k).assignee)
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

  // 3. Confluence decisions: remote links on the issues (in parallel), then CQL search.
  const decisions = new Map();
  const remoteLinkResults = await Promise.all(
    keys.map(async (key) => {
      try {
        const links = await jiraJson(route`/rest/api/3/issue/${key}/remotelink`);
        return { ok: true, key, links: links || [] };
      } catch (e) {
        return { ok: false, key, error: e.message };
      }
    })
  );
  for (const r of remoteLinkResults) {
    if (!r.ok) {
      notes.push(`Remote links for ${r.key} failed: ${r.error}`);
      continue;
    }
    for (const link of r.links) {
      const url = link.object && link.object.url;
      const pageId =
        (link.globalId && (link.globalId.match(/pageId=(\d+)/) || [])[1]) ||
        (url && (url.match(/pageId=(\d+)/) || url.match(/\/pages\/(\d+)/) || [])[1]);
      if (!pageId) continue;
      decisions.set(pageId, {
        id: pageId,
        title: link.object.title,
        url: `${base}/wiki/pages/viewpage.action?pageId=${pageId}`,
        matchedBy: `linked from ${r.key}`,
      });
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
        // Never cite Blast Radius's own digest page as a decision.
        if (isDigestPage(r.content.title || r.title)) continue;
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
  const confluenceDecisions = [...decisions.values()].filter((d) => !isDigestPage(d.title));

  // 4. Suggested reviewers: who fixed the related incidents, who owns or
  //    last edited the related Confluence pages, and who has the linked work.
  //    Suggestions only; nothing is added to the pull request.
  const { suggestedReviewers, reviewerNotes } = await findReviewers({
    incidents: relatedIncidents,
    assignees,
    decisions: confluenceDecisions,
    rawIssues,
    author,
    notes,
  });

  // 5. Risk.
  let policy = null;
  try {
    policy = await getRiskPolicy();
  } catch (e) {
    notes.push(`Risk policy unavailable, using defaults: ${e.message}`);
  }
  const risk = scoreRisk({ changedFiles: files, incidents: relatedIncidents, openBlockers, decisions: confluenceDecisions, prRisk, policy });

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
    reviewerNotes,
    ...risk,
    openBlockers: openBlockers.map(({ key, summary, status, url }) => ({ key, summary, status, url })),
    goals,
    goalSources,
    // For the Jira issue panel: parent epics and related work items this PR touches.
    parentKeys: [...new Set(rawIssues.map((i) => i.fields.parent && i.fields.parent.key).filter(Boolean))],
    relatedKeys: [...neighbours.values()].map((n) => n.key),
    source: 'jira-confluence-rest',
    notes,
    generatedAt: new Date().toISOString(),
  };
};
