/**
 * Goal directory and Jira/Teamwork Graph access for goal tracking.
 *
 * Why a directory? Jira's REST API (which this app can call as itself from the
 * Bitbucket-facing webtrigger) only returns goal ARIs. The Goals GraphQL API
 * needs the `read:goal:goals` scope, which Forge does not offer yet
 * (`forge lint` rejects it; tracked as ECO-1420 / ATLAS-328). So goal names,
 * statuses and target dates are cached in Forge storage under goal:<uuid>,
 * filled by either:
 *   1. "Sync goal details" on the Jira admin page, which calls the Teamwork
 *      Graph curated query `jiraWorkItemGoals` as the signed-in admin
 *      (api.asUser().requestTeamworkGraph, Forge Preview API), or
 *   2. the authenticated `sync-goal-details` webtrigger, for teams that sync
 *      goal details with the Goals GraphQL API and an API token.
 */
import api, { route } from '@forge/api';
import { kvs, WhereConditions } from '@forge/kvs';
import { isValidJiraKey } from './analyzePure';
import { findGoalsFieldId, goalAris, normalizeGoalEntry, parseGoalAri } from './goals';
import { withRetry } from './retry';

const DIR_PREFIX = 'goal:';
const FIELD_CACHE_KEY = 'goals-field-id';
const FIELD_CACHE_MS = 6 * 3600 * 1000;

/** Finds (and caches for 6 hours) the id of Jira's Goals field, or null when goals aren't enabled. */
export const getGoalsFieldId = async () => {
  try {
    const cached = await kvs.get(FIELD_CACHE_KEY);
    if (cached && Date.now() - cached.at < FIELD_CACHE_MS) return cached.id;
  } catch (e) {
    // Cache miss is fine.
  }
  const res = await withRetry(() =>
    api.asApp().requestJira(route`/rest/api/3/field`, { headers: { Accept: 'application/json' } })
  );
  if (!res.ok) throw new Error(`Jira ${res.status} reading fields`);
  const id = findGoalsFieldId(await res.json());
  await kvs.set(FIELD_CACHE_KEY, { id, at: Date.now() });
  return id;
};

/** Reads the Goals field for a list of issue keys in one JQL call: key -> [goal ARI]. */
export const readGoalsForKeys = async (keys, fieldId) => {
  const out = new Map();
  const validKeys = [...new Set((keys || []).filter(isValidJiraKey))].slice(0, 50);
  if (!validKeys.length || !fieldId) return out;
  const res = await withRetry(() =>
    api.asApp().requestJira(route`/rest/api/3/search/jql`, {
      method: 'POST',
      headers: { Accept: 'application/json', 'Content-Type': 'application/json' },
      body: JSON.stringify({ jql: `key in (${validKeys.join(',')})`, fields: [fieldId], maxResults: 50 }),
    })
  );
  if (!res.ok) throw new Error(`Jira ${res.status} reading goals`);
  const data = await res.json();
  for (const issue of data.issues || []) out.set(issue.key, goalAris(issue.fields[fieldId]));
  return out;
};

/** Loads directory entries for the given goal uuids: uuid -> entry. */
export const getGoalDetails = async (uuids) => {
  const out = {};
  for (const uuid of [...new Set(uuids)].slice(0, 20)) {
    const entry = await kvs.get(`${DIR_PREFIX}${uuid}`);
    if (entry) out[uuid] = entry;
  }
  return out;
};

export const listGoalDetails = async () => {
  const { results } = await kvs.query().where('key', WhereConditions.beginsWith(DIR_PREFIX)).limit(100).getMany();
  return results.map((r) => r.value);
};

/** Saves normalized entries; returns how many were stored. */
export const saveGoalDetails = async (rawEntries, source) => {
  let saved = 0;
  const skipped = [];
  for (const raw of (rawEntries || []).slice(0, 100)) {
    const entry = normalizeGoalEntry(raw, source);
    if (!entry) {
      skipped.push((raw && (raw.id || raw.key || raw.name)) || 'unknown');
      continue;
    }
    // Keep fields we already know if this source doesn't have them (Teamwork Graph may only give name + url).
    const prev = (await kvs.get(`${DIR_PREFIX}${entry.uuid}`)) || {};
    const merged = { ...prev };
    for (const [k, v] of Object.entries(entry)) if (v !== undefined && v !== '') merged[k] = v;
    await kvs.set(`${DIR_PREFIX}${entry.uuid}`, merged);
    saved += 1;
  }
  return { saved, skipped };
};

// Fields on AtlassianGoal we would like if the schema has them (scalar/enum only).
const WANTED_GOAL_FIELDS = ['id', 'key', 'name', 'url', 'status', 'state', 'targetDate', 'dueDate'];

// Teamwork Graph requires operation names shaped [company]_[operation]
// (company >= 3 chars, operation >= 4 chars, max length 100). BR_... was rejected.
export const TWG_OPERATIONS = {
  goalType: 'blastRadius_goalType',
  workItemGoals: 'blastRadius_workItemGoals',
};

const twg = async (query, variables, operationName) => {
  const res = await withRetry(() => api.asUser().requestTeamworkGraph(query, variables, operationName));
  const body = await res.json().catch(() => ({}));
  if (!res.ok || (body.errors && body.errors.length && !body.data)) {
    throw new Error(`Teamwork Graph ${res.status}: ${JSON.stringify(body.errors || body).slice(0, 300)}`);
  }
  return body;
};

/** Which scalar AtlassianGoal fields exist (introspection), falling back to name + url. */
const goalFieldSelection = async () => {
  try {
    const body = await twg(`query ${TWG_OPERATIONS.goalType} { __type(name: "AtlassianGoal") { fields { name type { kind ofType { kind } } } } }`, undefined, TWG_OPERATIONS.goalType);
    const fields = (body.data && body.data.__type && body.data.__type.fields) || [];
    const scalar = fields
      .filter((f) => ['SCALAR', 'ENUM'].includes(f.type.kind === 'NON_NULL' ? f.type.ofType && f.type.ofType.kind : f.type.kind))
      .map((f) => f.name);
    const pick = WANTED_GOAL_FIELDS.filter((f) => scalar.includes(f));
    if (pick.includes('name')) return pick;
  } catch (e) {
    console.warn('Goal type introspection failed, using name + url:', e.message);
  }
  return ['name', 'url'];
};

/**
 * Teamwork Graph sync, run as the signed-in admin from the admin page.
 * For each Jira work item that holds a goal, asks the curated query
 * jiraWorkItemGoals for the goal objects and stores what comes back.
 *   items: [{ issueId, goalIds: [ari] }]
 */
export const syncFromTeamworkGraph = async ({ cloudId, items }) => {
  const selection = await goalFieldSelection();
  const query = `query ${TWG_OPERATIONS.workItemGoals}($id: ID!) { jiraWorkItemGoals(id: $id, first: 25) { edges { node { __typename ... on AtlassianGoal { ${selection.join(
    ' '
  )} } } } } }`;
  const rows = [];
  const errors = [];
  for (const item of items.slice(0, 25)) {
    try {
      const body = await twg(query, { id: `ari:cloud:jira:${cloudId}:issue/${item.issueId}` }, TWG_OPERATIONS.workItemGoals);
      const nodes = ((body.data && body.data.jiraWorkItemGoals && body.data.jiraWorkItemGoals.edges) || []).map((e) => e.node);
      // If the type has no id field, match goals by position against the ARIs Jira gave us.
      nodes.forEach((n, i) => {
        if (!n || !n.name) return;
        const id = n.id && parseGoalAri(n.id) ? n.id : item.goalIds.length === nodes.length ? item.goalIds[i] : null;
        if (id) rows.push({ ...n, status: n.status || n.state, targetDate: n.targetDate || n.dueDate, id });
      });
    } catch (e) {
      errors.push(e.message);
    }
  }
  const result = await saveGoalDetails(rows, 'teamwork-graph');
  return { ...result, fields: selection, errors: [...new Set(errors)].slice(0, 3) };
};
