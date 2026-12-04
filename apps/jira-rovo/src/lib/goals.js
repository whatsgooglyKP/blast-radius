/**
 * Goal tracking helpers (pure functions, no Forge imports, so they can be
 * unit tested with `node --test`).
 *
 * How a pull request is tied to an Atlassian goal:
 *   PR  ->  Jira work item key (title/branch/commits)  ->  that work item's
 *   "Goals" field, or the Goals field of its parent (usually the epic).
 *
 * Jira stores linked goals in a system-provided custom field whose schema is
 * `com.atlassian.jira.plugin.system.customfieldtypes:goals`. The Jira REST API
 * returns it as a list of goal ARIs, for example
 *   [{ "id": "ari:cloud:townsquare:<siteId>:goal/<goalUuid>" }]
 * The ARI alone has no name, status or target date. Those come from the goal
 * directory (see goalStore.js), which is filled from Teamwork Graph (as the
 * signed-in admin) or from an authenticated import.
 */

export const GOALS_FIELD_TYPE = 'com.atlassian.jira.plugin.system.customfieldtypes:goals';
const GOAL_ARI = /^ari:cloud:townsquare:([0-9a-f-]+):goal\/([0-9a-f-]+)$/i;

/** Splits a goal ARI into site id and goal uuid, or returns null. */
export const parseGoalAri = (ari) => {
  const m = GOAL_ARI.exec(String(ari || '').trim());
  return m ? { siteId: m[1], uuid: m[2].toLowerCase(), ari: String(ari).trim() } : null;
};

/** Finds the id of Jira's Goals field (e.g. customfield_10227) in /rest/api/3/field output. */
export const findGoalsFieldId = (fields) => {
  const match = (fields || []).find((f) => f && f.schema && f.schema.custom === GOALS_FIELD_TYPE);
  return match ? match.id : null;
};

/** Reads goal ARIs out of a Goals field value (objects with id, or bare strings). */
export const goalAris = (value) =>
  (Array.isArray(value) ? value : [])
    .map((v) => (typeof v === 'string' ? v : v && v.id))
    .filter((id) => parseGoalAri(id));

/**
 * Collects the goals a PR moves.
 *   issues:  [{ key, summary, goals: [ari], parent?: { key, summary, type, goals: [ari] } }]
 * Returns one entry per goal: { id, uuid, via: [{ key, summary, relation }] }
 * where relation is 'linked' (the PR's own work item) or 'parent of TD-2'.
 */
export const collectGoalLinks = (issues) => {
  const byUuid = new Map();
  const add = (ari, via) => {
    const parsed = parseGoalAri(ari);
    if (!parsed) return;
    const entry = byUuid.get(parsed.uuid) || { id: parsed.ari, uuid: parsed.uuid, via: [] };
    if (!entry.via.some((v) => v.key === via.key)) entry.via.push(via);
    byUuid.set(parsed.uuid, entry);
  };
  for (const issue of issues || []) {
    for (const ari of issue.goals || []) add(ari, { key: issue.key, summary: issue.summary, relation: 'linked work item' });
    const p = issue.parent;
    if (p) {
      for (const ari of p.goals || []) {
        add(ari, { key: p.key, summary: p.summary, relation: `parent${p.type ? ` ${String(p.type).toLowerCase()}` : ''} of ${issue.key}` });
      }
    }
  }
  return [...byUuid.values()];
};

const STATUS_LABELS = {
  on_track: 'On track',
  at_risk: 'At risk',
  off_track: 'Off track',
  pending: 'Pending',
  done: 'Done',
  completed: 'Completed',
  paused: 'Paused',
  cancelled: 'Cancelled',
  archived: 'Archived',
};

/** "on_track" / "ON_TRACK" / "On track - 0.7" -> "On track". */
export const statusLabel = (status) => {
  if (!status) return '';
  const raw = typeof status === 'object' ? status.label || status.value || '' : String(status);
  const key = raw.toLowerCase().replace(/\s*-\s*[\d.]+$/, '').trim().replace(/[\s-]+/g, '_');
  return STATUS_LABELS[key] || raw.replace(/\s*-\s*[\d.]+$/, '').trim();
};

/**
 * Merges goal links with directory details ({ name, status, targetDate, url, key }).
 * Unknown goals still show up, linking to the Jira work item that holds them.
 */
export const withGoalDetails = (links, directory, jiraBase = '') =>
  links.map((g) => {
    const d = (directory && directory[g.uuid]) || null;
    const fallbackUrl = jiraBase && g.via[0] ? `${jiraBase}/browse/${g.via[0].key}` : '';
    return {
      id: g.id,
      uuid: g.uuid,
      key: d && d.key ? d.key : undefined,
      name: d && d.name ? d.name : 'Linked goal (details not synced yet)',
      status: d ? statusLabel(d.status) : '',
      targetDate: d && d.targetDate ? String(d.targetDate) : '',
      url: d && d.url ? d.url : fallbackUrl,
      detailsSource: d ? d.source || 'directory' : 'jira-goals-field-only',
      via: g.via,
    };
  });

const fmtDate = (d) => {
  const x = new Date(d);
  if (Number.isNaN(x.getTime())) return '';
  return `${String(x.getUTCMonth() + 1).padStart(2, '0')}/${String(x.getUTCDate()).padStart(2, '0')}/${x.getUTCFullYear()}`;
};

const firstName = (name) => String(name || '').split(/\s+/)[0];
const listNames = (names) => {
  const n = [...new Set(names.filter(Boolean))];
  if (n.length <= 1) return n.join('');
  return `${n.slice(0, -1).join(', ')} and ${n[n.length - 1]}`;
};

/** One bullet for one pull request in a goal update. */
export const prLine = (r) => {
  const keys = (r.jiraKeys || []).join(', ') || 'Untracked work';
  const what = r.workSummary || r.prTitle || r.prUrl;
  const state = String(r.prState || 'OPEN').toUpperCase();
  const risk = String(r.riskLevel || 'unknown').toUpperCase();
  const approvers = listNames((r.approvedBy || []).map(firstName));
  const pr = r.prId ? `PR #${r.prId}` : 'PR';
  if (state === 'MERGED') {
    return `${keys} merged: ${what} shipped (${pr}); risk ${risk}${approvers ? `, reviewed by ${approvers}` : ''}.`;
  }
  if (state === 'DECLINED' || state === 'SUPERSEDED') return `${keys}: ${pr} for ${what} was ${state.toLowerCase()}.`;
  const blockers = (r.openBlockers || []).map((b) => `${b.key}${b.summary ? ` ${b.summary}` : ''}`);
  return `${keys} in review: ${what} (${pr} open); risk ${risk}${approvers ? `, approved by ${approvers}` : ', no approvals yet'}${
    blockers.length ? `; blocked by ${blockers.join('; ')}` : ''
  }.`;
};

/**
 * Suggests a goal status from the work linked to it. This is only a hint for
 * the goal owner; Blast Radius never posts or changes goal status itself.
 */
export const suggestStatus = (records, current) => {
  const open = records.filter((r) => !['MERGED', 'DECLINED', 'SUPERSEDED'].includes(String(r.prState || 'OPEN').toUpperCase()));
  const blockedHigh = open.filter((r) => r.riskLevel === 'high' && (r.openBlockers || []).length);
  if (blockedHigh.length) {
    return { label: 'At risk', why: `${blockedHigh.length} high-risk change(s) are blocked by unfinished work.` };
  }
  if (open.some((r) => r.riskLevel === 'high')) {
    return { label: current || 'On track', why: 'High-risk work is in review; keep an eye on it.' };
  }
  return { label: current || 'On track', why: 'Linked work is moving with no open blockers.' };
};

/**
 * Drafts the text for the goal's "Write update" box from analyzed pull
 * requests linked to the goal. Returns plain text the owner copies; nothing
 * is posted automatically.
 */
export const draftGoalUpdate = (goal, records, { now = new Date(), days = 14 } = {}) => {
  const since = now.getTime() - days * 86400000;
  const recent = (records || [])
    .filter((r) => (r.goals || []).some((g) => (g.uuid || (parseGoalAri(g.id) || {}).uuid) === goal.uuid))
    .filter((r) => !r.analyzedAt || Date.parse(r.analyzedAt) >= since)
    .sort((a, b) => Date.parse(b.analyzedAt || 0) - Date.parse(a.analyzedAt || 0));
  const merged = recent.filter((r) => String(r.prState).toUpperCase() === 'MERGED');
  const open = recent.filter((r) => !['MERGED', 'DECLINED', 'SUPERSEDED'].includes(String(r.prState || 'OPEN').toUpperCase()));
  const blockers = new Map();
  for (const r of open) for (const b of r.openBlockers || []) blockers.set(b.key, b);
  const incidents = new Set(recent.flatMap((r) => (r.incidents || []).map((i) => i.key)));
  const suggestion = suggestStatus(recent, goal.status);

  const lines = [];
  lines.push(`Engineering update for "${goal.name}" (${fmtDate(since)} to ${fmtDate(now)}, drafted by Blast Radius)`);
  lines.push('');
  lines.push('Shipped');
  lines.push(...(merged.length ? merged.map((r) => `- ${prLine(r)}`) : ['- Nothing merged yet in this period.']));
  lines.push('');
  lines.push('In review');
  lines.push(...(open.length ? open.map((r) => `- ${prLine(r)}`) : ['- No open pull requests linked to this goal.']));
  if (blockers.size || incidents.size) {
    lines.push('');
    lines.push('Risks to watch');
    for (const b of blockers.values()) lines.push(`- ${b.key} ${b.summary || ''} is still open and blocks linked work.`.replace(/\s+/g, ' '));
    if (incidents.size) lines.push(`- This code has incident history (${[...incidents].slice(0, 4).join(', ')}); review carefully.`);
  }
  lines.push('');
  lines.push(
    `Suggested status: ${suggestion.label}${goal.status && goal.status !== suggestion.label ? ` (currently ${goal.status})` : ''}. ${suggestion.why}`
  );
  return { text: lines.join('\n'), prs: recent.length, merged: merged.length, open: open.length, suggestedStatus: suggestion.label };
};

/**
 * Normalises one goal directory entry from an import or Teamwork Graph row.
 * Accepts { id|ari, key, name, status, targetDate, url }. targetDate may be a
 * string or the Goals API shape { label, dateRange: { start, end } }.
 */
export const normalizeGoalEntry = (raw, source) => {
  const parsed = parseGoalAri(raw && (raw.id || raw.ari));
  if (!parsed || !raw.name) return null;
  let target = raw.targetDate;
  if (target && typeof target === 'object') {
    target = target.label && target.dateRange && target.dateRange.end
      ? `${target.label} ${String(target.dateRange.end).slice(0, 4)}`
      : target.label || (target.dateRange && target.dateRange.end) || '';
  }
  const url = typeof raw.url === 'string' && /^https:\/\/[^\s]+$/.test(raw.url) ? raw.url : '';
  return {
    id: parsed.ari,
    uuid: parsed.uuid,
    key: raw.key ? String(raw.key).slice(0, 40) : undefined,
    name: String(raw.name).slice(0, 300),
    status: statusLabel(raw.status) || undefined,
    targetDate: target ? String(target).slice(0, 40) : undefined,
    url,
    source: source || 'import',
    syncedAt: new Date().toISOString(),
  };
};

/** For the weekly digest: goal key -> { name, prs, merged } across records. */
export const summarizeGoals = (records) => {
  const goals = new Map();
  for (const r of records || []) {
    for (const g of r.goals || []) {
      const k = g.uuid || g.id;
      const e = goals.get(k) || { name: g.name || 'Linked goal', prs: 0, merged: 0 };
      e.prs += 1;
      if (String(r.prState).toUpperCase() === 'MERGED') e.merged += 1;
      goals.set(k, e);
    }
  }
  return goals;
};
