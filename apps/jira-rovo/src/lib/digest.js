/**
 * Weekly risk digest: reads the stored analyses and writes (or updates) the
 * Confluence page "Blast Radius weekly risk digest" in the digest space
 * (DIGEST_SPACE_KEY variable, default PAY).
 */
import api, { route } from '@forge/api';
import { summarizeGoals } from './goals';
import { listAnalyses, pruneOld } from './store';

export const DIGEST_TITLE = 'Blast Radius weekly risk digest';
const RISK_ORDER = { high: 0, medium: 1, low: 2 };
const RISK_COLOUR = { high: 'Red', medium: 'Yellow', low: 'Green' };

const esc = (s) =>
  String(s == null ? '' : s)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');

const link = (url, text) => (url ? `<a href="${esc(url)}">${esc(text)}</a>` : esc(text));
const status = (level) =>
  `<ac:structured-macro ac:name="status"><ac:parameter ac:name="colour">${RISK_COLOUR[level] || 'Grey'}</ac:parameter><ac:parameter ac:name="title">${esc(
    String(level || 'unknown').toUpperCase()
  )}</ac:parameter></ac:structured-macro>`;

const TZ = () => process.env.DIGEST_TIMEZONE || 'America/New_York';
const fmt = (d) => {
  try {
    return new Intl.DateTimeFormat('en-US', {
      timeZone: TZ(), month: '2-digit', day: '2-digit', year: 'numeric', hour: 'numeric', minute: '2-digit', timeZoneName: 'short',
    }).format(new Date(d));
  } catch (e) {
    return `${new Date(d).toISOString().replace('T', ' ').slice(0, 16)} UTC`;
  }
};

/** Pure: turn analysis records into Confluence storage-format HTML. */
export const renderDigest = (records, { now = new Date(), days = 7 } = {}) => {
  const since = new Date(now.getTime() - days * 86400000);
  const week = records
    .filter((r) => Date.parse(r.analyzedAt) >= since.getTime())
    .sort((a, b) => (RISK_ORDER[a.riskLevel] ?? 3) - (RISK_ORDER[b.riskLevel] ?? 3) || b.riskScore - a.riskScore);
  const counts = { high: 0, medium: 0, low: 0 };
  week.forEach((r) => {
    counts[r.riskLevel] = (counts[r.riskLevel] || 0) + 1;
  });
  const incidents = new Map();
  const decisions = new Map();
  for (const r of week) {
    for (const i of r.incidents || []) {
      const e = incidents.get(i.key) || { ...i, prs: 0 };
      e.prs += 1;
      incidents.set(i.key, e);
    }
    for (const d of r.decisions || []) {
      const e = decisions.get(d.id) || { ...d, prs: 0 };
      e.prs += 1;
      decisions.set(d.id, e);
    }
  }
  const day = (d) => d.toISOString().slice(0, 10);
  const top = week.filter((r) => r.riskLevel !== 'low').slice(0, 5);

  let html = `<p><em>Updated ${esc(fmt(now))} by Blast Radius. Covers pull requests analyzed ${day(
    since
  )} to ${day(now)}.</em></p>`;
  html += `<h2>Summary</h2><p>${week.length} pull request(s) analyzed: ${counts.high} high, ${counts.medium} medium, ${counts.low} low risk. ${incidents.size} past incident(s) linked, ${decisions.size} decision page(s) referenced.</p>`;

  html += '<h2>Top risky changes</h2>';
  if (top.length) {
    html += '<ol>';
    for (const r of top) {
      html += `<li>${status(r.riskLevel)} ${link(r.prUrl, r.prTitle || r.prUrl)}${
        r.jiraKeys && r.jiraKeys.length ? ` (${esc(r.jiraKeys.join(', '))})` : ''
      }<ul>${(r.riskReasons || []).slice(0, 3).map((x) => `<li>${esc(x)}</li>`).join('')}</ul></li>`;
    }
    html += '</ol>';
  } else {
    html += '<p>No medium or high risk changes this week.</p>';
  }

  html += '<h2>Pull requests analyzed this week</h2>';
  if (week.length) {
    html +=
      '<table><tbody><tr><th>Pull request</th><th>Jira</th><th>Risk</th><th>Incidents</th><th>Decisions</th><th>Last analyzed</th></tr>';
    for (const r of week) {
      html += `<tr><td>${link(r.prUrl, r.prTitle || r.prUrl)}</td><td>${esc((r.jiraKeys || []).join(', '))}</td><td>${status(
        r.riskLevel
      )}</td><td>${(r.incidents || []).length}</td><td>${(r.decisions || []).length}</td><td>${esc(fmt(r.analyzedAt))}</td></tr>`;
    }
    html += '</tbody></table>';
  } else {
    html += '<p>No pull requests were analyzed this week.</p>';
  }

  const goals = summarizeGoals(week);
  html += '<h2>Goals moved this week</h2>';
  html += goals.size
    ? `<ul>${[...goals.values()]
        .map((g) => `<li>${esc(g.name)}: ${g.prs} PR${g.prs > 1 ? 's' : ''} (${g.merged} merged)</li>`)
        .join('')}</ul><p>Ask the Blast Radius agent to "draft a goal update" for copy-ready text.</p>`
    : '<p>No analyzed pull requests are linked to an Atlassian goal.</p>';

  html += '<h2>Incidents linked</h2>';
  html += incidents.size
    ? `<ul>${[...incidents.values()]
        .map((i) => `<li>${link(i.url, i.key)} ${esc(i.summary)} (${i.prs} PR${i.prs > 1 ? 's' : ''})</li>`)
        .join('')}</ul>`
    : '<p>None.</p>';
  html += '<h2>Decisions referenced</h2>';
  html += decisions.size
    ? `<ul>${[...decisions.values()]
        .map((d) => `<li>${link(d.url, d.title)} (${d.prs} PR${d.prs > 1 ? 's' : ''})</li>`)
        .join('')}</ul>`
    : '<p>None.</p>';
  return { html, stats: { prs: week.length, ...counts, incidents: incidents.size, decisions: decisions.size, goals: goals.size } };
};

const confluence = async (path, options = {}) => {
  const res = await api.asApp().requestConfluence(path, {
    ...options,
    headers: { Accept: 'application/json', 'Content-Type': 'application/json' },
  });
  if (!res.ok) throw new Error(`Confluence ${res.status}: ${(await res.text()).slice(0, 300)}`);
  return res.status === 204 ? null : res.json();
};

export const runDigest = async ({ now = new Date(), skipIfEmpty = false } = {}) => {
  const spaceKey = process.env.DIGEST_SPACE_KEY || 'PAY';
  const entries = await listAnalyses();
  if (skipIfEmpty && !entries.length) {
    // Scheduled runs in an installation with no stored analyses (for example
    // the Confluence installation) must not overwrite the real digest.
    console.log('Digest skipped: no stored analyses in this installation.');
    return { skipped: true };
  }
  const pruned = await pruneOld(entries, now.getTime());
  const { html, stats } = renderDigest(entries.map((e) => e.value), { now });

  const spaces = await confluence(route`/wiki/api/v2/spaces?keys=${spaceKey}&limit=${1}`);
  const space = spaces.results && spaces.results[0];
  if (!space) throw new Error(`Confluence space ${spaceKey} not found or not visible to the app.`);

  const existing = await confluence(
    route`/wiki/api/v2/spaces/${space.id}/pages?title=${DIGEST_TITLE}&status=current&limit=${1}`
  );
  let page;
  if (existing.results && existing.results.length) {
    const current = await confluence(route`/wiki/api/v2/pages/${existing.results[0].id}`);
    page = await confluence(route`/wiki/api/v2/pages/${current.id}`, {
      method: 'PUT',
      body: JSON.stringify({
        id: current.id,
        status: 'current',
        title: DIGEST_TITLE,
        body: { representation: 'storage', value: html },
        version: { number: current.version.number + 1, message: 'Weekly digest update' },
      }),
    });
  } else {
    page = await confluence(route`/wiki/api/v2/pages`, {
      method: 'POST',
      body: JSON.stringify({
        spaceId: space.id,
        status: 'current',
        title: DIGEST_TITLE,
        body: { representation: 'storage', value: html },
      }),
    });
  }
  const base = page._links && page._links.base ? page._links.base : '';
  const url = `${base}${page._links ? page._links.webui : ''}`;
  console.log(`Digest written: ${url} (version ${page.version && page.version.number}); stats=${JSON.stringify(stats)} pruned=${pruned}`);
  return { url, pageId: page.id, version: page.version && page.version.number, stats, pruned };
};
