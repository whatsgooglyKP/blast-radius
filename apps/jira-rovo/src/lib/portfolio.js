/**
 * Portfolio helpers over stored pull request analyses (pure, unit tested):
 *   - Command Center health summary and recent-PR rows
 *   - Jira issue panel: which analyzed PRs touch a Jira work item
 *   - Rovo check-release-readiness: GO / CAUTION / HOLD brief
 */

const RISK_ORDER = { high: 0, medium: 1, low: 2 };
const levelOf = (r) => String((r && r.riskLevel) || '').toLowerCase();
const newestFirst = (a, b) => Date.parse(b.analyzedAt || 0) - Date.parse(a.analyzedAt || 0);
const byRisk = (a, b) =>
  (RISK_ORDER[levelOf(a)] ?? 3) - (RISK_ORDER[levelOf(b)] ?? 3) || (b.riskScore || 0) - (a.riskScore || 0) || newestFirst(a, b);
const isClosed = (r) => ['MERGED', 'DECLINED', 'SUPERSEDED'].includes(String(r.prState || 'OPEN').toUpperCase());
const prLabel = (r) => (r.prId ? `PR #${r.prId}` : 'PR');
const md = (s) => String(s == null ? '' : s).replace(/([\[\]])/g, '\\$1');
const safeUrl = (u) => (/^https?:\/\//i.test(String(u || '').trim()) ? String(u).trim().replace(/[()\s]/g, (c) => encodeURIComponent(c)) : '');
const link = (text, url) => (safeUrl(url) ? `[${md(text)}](${safeUrl(url)})` : md(text));

const validRecords = (records) => (records || []).filter((r) => r && (r.prUrl || r.prTitle));

/** Command Center: counts + most recent analysis time. */
export const summarizeHealth = (records) => {
  const all = validRecords(records);
  const counts = { high: 0, medium: 0, low: 0 };
  for (const r of all) if (counts[levelOf(r)] !== undefined) counts[levelOf(r)] += 1;
  const last = [...all].sort(newestFirst)[0];
  return {
    analyzedPrs: all.length,
    high: counts.high,
    medium: counts.medium,
    low: counts.low,
    openPrs: all.filter((r) => !isClosed(r)).length,
    blockedPrs: all.filter((r) => (r.openBlockers || []).length && !isClosed(r)).length,
    lastAnalyzedAt: last ? last.analyzedAt || null : null,
  };
};

/** Command Center: compact rows for the recent PR risk table, riskiest first. */
export const recentPrRows = (records, limit = 25) =>
  validRecords(records)
    .slice()
    .sort(byRisk)
    .slice(0, limit)
    .map((r) => ({
      prId: r.prId || null,
      title: r.prTitle || r.prUrl || 'Untitled pull request',
      url: safeUrl(r.prUrl),
      state: String(r.prState || 'OPEN').toUpperCase(),
      riskLevel: levelOf(r) || 'unknown',
      riskScore: typeof r.riskScore === 'number' ? r.riskScore : null,
      jiraKeys: r.jiraKeys || [],
      incidents: (r.incidents || []).length,
      blockers: (r.openBlockers || []).length,
      goals: (r.goals || []).map((g) => g.name).filter(Boolean),
      analyzedAt: r.analyzedAt || null,
    }));

/**
 * Jira issue panel: analyzed PRs that touch issueKey.
 *   direct  - the PR's linked Jira work
 *   epic    - a parent (usually the epic) of the PR's linked work
 *   related - linked/related Jira work
 *   blocker - the issue blocks the PR's linked work
 *   incident- the issue is a past incident related to the PR
 */
export const matchPrsForIssue = (records, issueKey) => {
  const key = String(issueKey || '').trim().toUpperCase();
  if (!key) return [];
  const out = [];
  for (const r of validRecords(records)) {
    const relations = [];
    if ((r.jiraKeys || []).map((k) => String(k).toUpperCase()).includes(key)) relations.push('direct');
    if ((r.parentKeys || []).map((k) => String(k).toUpperCase()).includes(key)) relations.push('epic');
    if ((r.relatedKeys || []).map((k) => String(k).toUpperCase()).includes(key)) relations.push('related');
    if ((r.openBlockers || []).some((b) => String(b.key || '').toUpperCase() === key)) relations.push('blocker');
    if ((r.incidents || []).some((i) => String(i.key || '').toUpperCase() === key)) relations.push('incident');
    if (!relations.length && (r.goalSources || []).some((s) => String(s.key || '').toUpperCase() === key)) relations.push('epic');
    if (relations.length) out.push({ record: r, relations });
  }
  return out.sort((a, b) => byRisk(a.record, b.record));
};

const RELATION_LABEL = {
  direct: 'linked work',
  epic: 'parent epic',
  related: 'related work',
  blocker: 'blocks this work',
  incident: 'past incident',
};

/** Shapes matched PRs for the issue panel UI. */
export const issuePanelView = (records, issueKey) => {
  const matches = matchPrsForIssue(records, issueKey);
  const prs = matches.map(({ record: r, relations }) => ({
    prId: r.prId || null,
    title: r.prTitle || r.prUrl || 'Untitled pull request',
    url: safeUrl(r.prUrl),
    state: String(r.prState || 'OPEN').toUpperCase(),
    riskLevel: levelOf(r) || 'unknown',
    riskScore: typeof r.riskScore === 'number' ? r.riskScore : null,
    riskReasons: (r.riskReasons || []).slice(0, 4),
    relations,
    relationLabel: relations.map((x) => RELATION_LABEL[x] || x).join(', '),
    jiraKeys: r.jiraKeys || [],
    incidents: (r.incidents || []).map(({ key, summary, url }) => ({ key, summary, url: safeUrl(url) })),
    blockers: (r.openBlockers || []).map(({ key, summary }) => ({ key, summary })),
    decisions: (r.decisions || []).map(({ id, title, url }) => ({ id, title, url: safeUrl(url) })),
    goals: (r.goals || []).map(({ name, uuid }) => ({ name, uuid })),
    reviewers: (r.reviewers || []).map(({ displayName, reason }) => ({ displayName, reason })),
    analyzedAt: r.analyzedAt || null,
  }));
  const overall = prs.length ? prs.map((p) => p.riskLevel).sort((a, b) => (RISK_ORDER[a] ?? 3) - (RISK_ORDER[b] ?? 3))[0] : null;
  return { issueKey: String(issueKey || '').toUpperCase(), overallRisk: overall, prs };
};

const JIRA_KEY = /\b[A-Z][A-Z0-9]{1,9}-\d+\b/;

/** Picks the analyzed PRs in scope: a Jira key, a goal name, text from titles, or everything. */
export const scopeRecords = (records, scope) => {
  const all = validRecords(records);
  const s = String(scope || '').trim();
  if (!s || /^(all|everything|recent|release)$/i.test(s)) return { records: all, label: 'all recently analyzed pull requests' };
  const keyMatch = s.toUpperCase().match(JIRA_KEY);
  if (keyMatch) {
    const key = keyMatch[0];
    return { records: matchPrsForIssue(all, key).map((m) => m.record), label: `Jira work item ${key}` };
  }
  const q = s.toLowerCase();
  const byGoal = all.filter((r) => (r.goals || []).some((g) => String(g.name || '').toLowerCase().includes(q) || String(g.key || '').toLowerCase() === q));
  if (byGoal.length) return { records: byGoal, label: `goal matching "${s}"` };
  const byText = all.filter((r) => `${r.prTitle || ''} ${r.prUrl || ''}`.toLowerCase().includes(q));
  return { records: byText, label: `pull requests matching "${s}"` };
};

/**
 * Release readiness brief. Verdict rules (open = not merged/declined):
 *   HOLD    - any open PR is HIGH risk, or any open PR has an open blocker
 *   CAUTION - otherwise, any open PR is MEDIUM risk
 *   GO      - all open PRs are LOW risk with no open blockers
 */
export const releaseReadiness = (records, scope = '') => {
  const { records: scoped, label } = scopeRecords(records, scope);
  if (!validRecords(records).length) {
    return 'No pull requests have been analyzed on this site yet, so there is nothing to assess. Open a pull request in Bitbucket with the Blast Radius PR app installed, then ask again.';
  }
  if (!scoped.length) {
    return `I couldn't find any analyzed pull requests for ${md(label)}. Try an epic or work item key such as TD-1, a goal name, or leave the scope empty to assess every recent pull request.`;
  }
  const sorted = scoped.slice().sort(byRisk);
  const open = sorted.filter((r) => !isClosed(r));
  const counts = { high: 0, medium: 0, low: 0 };
  for (const r of open) if (counts[levelOf(r)] !== undefined) counts[levelOf(r)] += 1;
  const blocked = open.filter((r) => (r.openBlockers || []).length);
  const blockers = new Map();
  for (const r of blocked) for (const b of r.openBlockers) blockers.set(b.key, b);
  const incidents = new Set(sorted.flatMap((r) => (r.incidents || []).map((i) => i.key)));
  const decisions = new Map();
  for (const r of sorted) for (const d of r.decisions || []) decisions.set(d.id || d.title, d);
  const goals = new Map();
  for (const r of sorted) for (const g of r.goals || []) goals.set(g.uuid || g.name, g);

  let verdict;
  let why;
  if (!open.length) {
    verdict = 'GO';
    why = 'Every analyzed pull request in this scope is already merged or closed.';
  } else if (counts.high || blocked.length) {
    verdict = 'HOLD';
    const parts = [];
    if (counts.high) parts.push(`${counts.high} open pull request${counts.high > 1 ? 's are' : ' is'} HIGH risk`);
    if (blocked.length) parts.push(`${blocked.length} open pull request${blocked.length > 1 ? 's are' : ' is'} blocked by unfinished work (${[...blockers.keys()].join(', ')})`);
    why = `${parts.join(', and ')}.`;
  } else if (counts.medium) {
    verdict = 'CAUTION';
    why = `${counts.medium} open pull request${counts.medium > 1 ? 's are' : ' is'} MEDIUM risk and should get a careful review before release.`;
  } else {
    verdict = 'GO';
    why = 'All open pull requests in this scope are LOW risk with no open blockers.';
  }
  const icon = { GO: '🟢', CAUTION: '🟠', HOLD: '🔴' }[verdict];

  const out = [];
  out.push(`### Release readiness: ${icon} **${verdict}**`);
  out.push('');
  out.push(`Scope: ${md(label)} — ${sorted.length} analyzed pull request${sorted.length === 1 ? '' : 's'} (${open.length} open).`);
  out.push('');
  out.push(`**Why:** ${why}`);
  out.push('');
  out.push(`**Open PR risk:** 🔴 ${counts.high} high · 🟠 ${counts.medium} medium · 🟢 ${counts.low} low`);
  out.push(`**Open blockers:** ${blockers.size ? [...blockers.values()].map((b) => `${b.key}${b.summary ? ` ${md(b.summary)}` : ''}`).join('; ') : 'none'}`);
  out.push(`**Past incidents in touched areas:** ${incidents.size ? [...incidents].join(', ') : 'none'}`);
  out.push(`**Confluence decisions to check:** ${decisions.size ? [...decisions.values()].slice(0, 5).map((d) => link(d.title, d.url)).join('; ') : 'none'}`);
  out.push(`**Atlassian goals affected:** ${goals.size ? [...goals.values()].map((g) => md(g.name)).join('; ') : 'none'}`);
  out.push('');
  out.push('**Pull requests**');
  for (const r of sorted.slice(0, 10)) {
    const lv = levelOf(r) || 'unknown';
    const bits = [];
    if ((r.openBlockers || []).length) bits.push(`blocked by ${r.openBlockers.map((b) => b.key).join(', ')}`);
    if ((r.incidents || []).length) bits.push(`${r.incidents.length} past incident${r.incidents.length > 1 ? 's' : ''}`);
    out.push(`- **${lv.toUpperCase()}** ${link(`${prLabel(r)}: ${r.prTitle || r.prUrl}`, r.prUrl)} · ${String(r.prState || 'OPEN').toUpperCase()}${bits.length ? ` — ${bits.join(' · ')}` : ''}`);
  }
  out.push('');
  out.push('_Verdict rules: HOLD = an open HIGH-risk PR or an open blocker; CAUTION = an open MEDIUM-risk PR; GO = all open PRs LOW risk with no blockers. Based only on pull requests Blast Radius has analyzed._');
  return out.join('\n');
};

/** Dedicated reviewer recommendation brief for one stored pull request. */
export const formatReviewerBrief = (record, { reviewers = null, matches = 1 } = {}) => {
  if (!record) return '';
  const list = reviewers || record.reviewers || [];
  const lv = levelOf(record) || 'unknown';
  const out = [];
  out.push(`### Suggested reviewers for ${link(`${prLabel(record)}: ${record.prTitle || record.prUrl}`, record.prUrl)}`);
  out.push('');
  out.push(`Risk: **${lv.toUpperCase()}**${(record.jiraKeys || []).length ? ` · linked Jira work: ${record.jiraKeys.join(', ')}` : ''}`);
  out.push('');
  if (list.length) {
    list.slice(0, 3).forEach((r, i) => {
      out.push(`${i + 1}. **${md(r.displayName || r.name)}** — ${md(r.reason || (r.reasons || []).join('; ') || 'related history')}`);
    });
  } else {
    out.push('- No reviewer could be suggested from incident history, Confluence doc ownership, or the linked Jira work.');
  }
  out.push('');
  const evidence = [];
  if ((record.incidents || []).length) evidence.push(`past incidents ${record.incidents.map((i) => i.key).join(', ')}`);
  if ((record.decisions || []).length) evidence.push(`Confluence pages ${record.decisions.slice(0, 3).map((d) => md(d.title)).join('; ')}`);
  if (evidence.length) out.push(`Evidence considered: ${evidence.join(' · ')}.`);
  if (matches > 1) out.push(`_${matches - 1} other pull request(s) also matched; this is the most recent._`);
  out.push('_Suggestions only. Blast Radius never adds reviewers to the pull request._');
  return out.join('\n');
};
