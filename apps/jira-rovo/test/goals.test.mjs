// Unit tests for goal tracking. Run: npm test (node --test, no extra deps).
import test from 'node:test';
import assert from 'node:assert/strict';
import {
  collectGoalLinks,
  draftGoalUpdate,
  findGoalsFieldId,
  goalAris,
  normalizeGoalEntry,
  parseGoalAri,
  prLine,
  statusLabel,
  summarizeGoals,
  suggestStatus,
  withGoalDetails,
} from '../src/lib/goals.js';

const SITE = '7029e27d-d914-4592-bd4b-be0afb94d9ae';
const UUID = '6a031950-b8fc-4a3d-9483-78841f8883c2';
const ARI = `ari:cloud:townsquare:${SITE}:goal/${UUID}`;

test('parseGoalAri accepts goal ARIs only', () => {
  assert.deepEqual(parseGoalAri(ARI), { siteId: SITE, uuid: UUID, ari: ARI });
  assert.equal(parseGoalAri(`ari:cloud:townsquare:${SITE}:project/${UUID}`), null);
  assert.equal(parseGoalAri('XXZQRPBL-27'), null);
  assert.equal(parseGoalAri(null), null);
});

test('findGoalsFieldId finds the Goals field by schema type, not by name', () => {
  const fields = [
    { id: 'summary', schema: { type: 'string' } },
    { id: 'customfield_99', name: 'Goals', schema: { custom: 'com.example:text' } },
    { id: 'customfield_10227', name: 'Objectives', schema: { custom: 'com.atlassian.jira.plugin.system.customfieldtypes:goals' } },
  ];
  assert.equal(findGoalsFieldId(fields), 'customfield_10227');
  assert.equal(findGoalsFieldId([]), null);
});

test('goalAris reads objects and strings, drops junk', () => {
  assert.deepEqual(goalAris([{ id: ARI }, ARI, { id: 'nope' }, null]), [ARI, ARI]);
  assert.deepEqual(goalAris(null), []);
});

test('collectGoalLinks inherits goals from the parent epic and de-duplicates', () => {
  const links = collectGoalLinks([
    { key: 'TD-2', summary: 'Save card', goals: [], parent: { key: 'TD-1', summary: 'Saved cards', type: 'Epic', goals: [ARI] } },
    { key: 'TD-3', summary: 'Other', goals: [ARI], parent: null },
  ]);
  assert.equal(links.length, 1);
  assert.equal(links[0].uuid, UUID);
  assert.deepEqual(
    links[0].via.map((v) => [v.key, v.relation]),
    [
      ['TD-1', 'parent epic of TD-2'],
      ['TD-3', 'linked work item'],
    ]
  );
});

test('withGoalDetails uses the directory, else links to the Jira issue', () => {
  const links = collectGoalLinks([{ key: 'TD-1', summary: 'Saved cards', goals: [ARI] }]);
  const bare = withGoalDetails(links, {}, 'https://x.atlassian.net');
  assert.equal(bare[0].url, 'https://x.atlassian.net/browse/TD-1');
  assert.equal(bare[0].detailsSource, 'jira-goals-field-only');
  const full = withGoalDetails(
    links,
    { [UUID]: { name: 'Increase sales conversion rate', status: 'on_track', targetDate: 'December 2026', url: 'https://home.atlassian.com/g', key: 'XX-27', source: 'import' } },
    'https://x.atlassian.net'
  );
  assert.equal(full[0].name, 'Increase sales conversion rate');
  assert.equal(full[0].status, 'On track');
  assert.equal(full[0].url, 'https://home.atlassian.com/g');
});

test('statusLabel normalises Goals API values', () => {
  assert.equal(statusLabel('on_track'), 'On track');
  assert.equal(statusLabel('ON_TRACK'), 'On track');
  assert.equal(statusLabel({ label: 'At risk - 0.5', value: 'at_risk' }), 'At risk');
  assert.equal(statusLabel('Off track - 0.3'), 'Off track');
  assert.equal(statusLabel(''), '');
});

test('normalizeGoalEntry flattens Goals API target dates and rejects bad input', () => {
  const e = normalizeGoalEntry(
    { id: ARI, key: 'XX-27', name: 'Goal', status: { value: 'on_track' }, targetDate: { label: 'December', dateRange: { end: '2026-12-31T00:00:00Z' } }, url: 'javascript:alert(1)' },
    'import'
  );
  assert.equal(e.uuid, UUID);
  assert.equal(e.status, 'On track');
  assert.equal(e.targetDate, 'December 2026');
  assert.equal(e.url, '');
  assert.equal(normalizeGoalEntry({ id: 'bad', name: 'x' }), null);
  assert.equal(normalizeGoalEntry({ id: ARI }), null);
});

const base = {
  jiraKeys: ['TD-2'],
  workSummary: 'Save a card at checkout',
  prId: 1,
  riskLevel: 'high',
  goals: [{ id: ARI, uuid: UUID }],
  incidents: [{ key: 'TD-6' }, { key: 'TD-7' }],
};

test('prLine phrases merged and open pull requests', () => {
  assert.equal(
    prLine({ ...base, prState: 'MERGED', approvedBy: ['Kevin Pinard'] }),
    'TD-2 merged: Save a card at checkout shipped (PR #1); risk HIGH, reviewed by Kevin.'
  );
  assert.match(
    prLine({ ...base, prState: 'OPEN', approvedBy: [], openBlockers: [{ key: 'TD-4', summary: 'PCI review' }] }),
    /^TD-2 in review: .*PR #1 open\); risk HIGH, no approvals yet; blocked by TD-4 PCI review\.$/
  );
});

test('suggestStatus flags blocked high-risk work as At risk', () => {
  assert.equal(suggestStatus([{ ...base, prState: 'OPEN', openBlockers: [{ key: 'TD-4' }] }], 'On track').label, 'At risk');
  assert.equal(suggestStatus([{ ...base, prState: 'MERGED' }], 'On track').label, 'On track');
});

test('draftGoalUpdate builds copy-ready text from records linked to the goal only', () => {
  const now = new Date('2026-12-04T15:00:00Z');
  const records = [
    { ...base, prState: 'OPEN', analyzedAt: '2026-12-04T14:00:00Z', openBlockers: [{ key: 'TD-4', summary: 'PCI review' }] },
    { ...base, jiraKeys: ['TD-9'], workSummary: 'Card brand icons', prId: 2, prState: 'MERGED', riskLevel: 'low', approvedBy: ['Kevin Pinard'], analyzedAt: '2026-12-03T14:00:00Z', incidents: [] },
    { ...base, jiraKeys: ['ZZ-1'], goals: [], analyzedAt: '2026-12-04T14:00:00Z' },
    { ...base, jiraKeys: ['OLD-1'], analyzedAt: '2026-10-01T00:00:00Z' },
  ];
  const d = draftGoalUpdate({ uuid: UUID, name: 'Increase sales conversion rate', status: 'On track' }, records, { now });
  assert.equal(d.prs, 2);
  assert.equal(d.merged, 1);
  assert.equal(d.open, 1);
  assert.equal(d.suggestedStatus, 'At risk');
  assert.match(d.text, /^Engineering update for "Increase sales conversion rate" \(11\/20\/2026 to 12\/04\/2026/);
  assert.match(d.text, /TD-9 merged: Card brand icons shipped \(PR #2\); risk LOW, reviewed by Kevin\./);
  assert.match(d.text, /TD-4 PCI review is still open/);
  assert.match(d.text, /Suggested status: At risk \(currently On track\)/);
  assert.doesNotMatch(d.text, /ZZ-1|OLD-1/);
});

test('summarizeGoals counts PRs and merges per goal for the digest', () => {
  const g = summarizeGoals([
    { ...base, prState: 'OPEN', goals: [{ id: ARI, uuid: UUID, name: 'Increase sales conversion rate' }] },
    { ...base, prState: 'MERGED', goals: [{ id: ARI, uuid: UUID, name: 'Increase sales conversion rate' }] },
    { ...base, goals: [] },
  ]);
  assert.deepEqual([...g.values()], [{ name: 'Increase sales conversion rate', prs: 2, merged: 1 }]);
});
