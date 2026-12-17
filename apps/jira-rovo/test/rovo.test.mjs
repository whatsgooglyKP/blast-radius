// Unit tests for reviewers, PR lookup, the Rovo answer, and settings. Run: npm test
import test from 'node:test';
import assert from 'node:assert/strict';
import { clip, resolverFromChangelog, suggestReviewers } from '../src/lib/reviewers.js';
import { findRecords, normalizeUrl, parsePrQuery } from '../src/lib/prLookup.js';
import { formatBlastRadius, formatNotFound } from '../src/lib/answer.js';
import { digestTitleFor, isDigestPage, isValidSpaceKey, resolveDigestSpace } from '../src/lib/settingsPure.js';

const kevin = { accountId: 'a-kevin', displayName: 'Kevin Pinard', accountType: 'atlassian' };
const maya = { accountId: 'a-maya', displayName: 'Maya Chen', accountType: 'atlassian' };
const omar = { accountId: 'a-omar', displayName: 'Omar Diaz', accountType: 'atlassian' };
const bot = { accountId: 'a-bot', displayName: 'Automation for Jira', accountType: 'app' };

test('suggestReviewers ranks incident fixers over doc owners and gives one-line reasons', () => {
  const { reviewers, authorExcluded } = suggestReviewers({
    incidents: [
      { key: 'TD-6', summary: 'Double charge when checkout retried', assignee: maya },
      { key: 'TD-7', summary: 'Declined response recorded as success', assignee: maya, resolver: omar },
    ],
    pages: [{ id: '1', title: 'Saved Cards Runbook', owner: omar, lastEditor: maya }],
    stories: [{ key: 'TD-2', summary: 'Save card at checkout', assignee: kevin }],
    author: { accountId: 'a-kevin', displayName: 'Kevin Pinard' },
  });
  assert.equal(authorExcluded, true);
  assert.deepEqual(reviewers.map((r) => r.displayName), ['Maya Chen', 'Omar Diaz']);
  assert.equal(reviewers[0].reason, 'Fixed TD-6 (Double charge when checkout retried); fixed TD-7 (Declined response recorded as success) (+1 more)');
  assert.equal(reviewers[1].reason, "Resolved TD-7 (Declined response recorded as success); owns 'Saved Cards Runbook'");
});

test('suggestReviewers de-duplicates, skips app accounts, caps at the limit', () => {
  const { reviewers } = suggestReviewers({
    incidents: [{ key: 'TD-6', summary: 'x', assignee: maya, resolver: maya }],
    pages: [{ id: '1', title: 'Doc', owner: bot, lastEditor: bot }, { id: '2', title: 'Doc 2', owner: omar }],
    stories: [{ key: 'TD-2', summary: 'y', assignee: kevin }],
    limit: 2,
  });
  assert.equal(reviewers.length, 2);
  assert.equal(reviewers[0].reasons.length, 1);
  assert.ok(!reviewers.some((r) => r.displayName === 'Automation for Jira'));
});

test('suggestReviewers returns nobody when the author is the only candidate', () => {
  const r = suggestReviewers({ incidents: [{ key: 'TD-6', assignee: kevin }], author: { accountId: 'a-kevin' } });
  assert.deepEqual(r.reviewers, []);
  assert.equal(r.authorExcluded, true);
  assert.deepEqual(r.authorHistory, { displayName: 'Kevin Pinard', reason: 'Fixed TD-6' });
});

test('suggestReviewers falls back to display name when the author has no account id', () => {
  const r = suggestReviewers({ incidents: [{ key: 'TD-6', assignee: kevin }], author: { displayName: 'kevin pinard' } });
  assert.deepEqual(r.reviewers, []);
});

test('clip shortens long titles', () => {
  assert.equal(clip('short'), 'short');
  assert.equal(clip('a'.repeat(60), 10), 'aaaaaaaaa…');
});

test('resolverFromChangelog prefers who set the resolution, then who moved it to Done', () => {
  const h = [
    { created: '2026-11-01T00:00:00Z', author: omar, items: [{ field: 'status', toString: 'Done' }] },
    { created: '2026-10-01T00:00:00Z', author: maya, items: [{ field: 'resolution', to: '10000', toString: 'Fixed' }] },
  ];
  assert.equal(resolverFromChangelog(h).displayName, 'Maya Chen');
  assert.equal(resolverFromChangelog([h[0]]).displayName, 'Omar Diaz');
  assert.equal(resolverFromChangelog([]), null);
});

test('parsePrQuery understands numbers, links, Jira keys and titles', () => {
  assert.equal(parsePrQuery("what's the blast radius of PR 1?").prId, 1);
  assert.equal(parsePrQuery('pull request #12').prId, 12);
  assert.equal(parsePrQuery('#7').prId, 7);
  assert.equal(parsePrQuery('3').prId, 3);
  const u = parsePrQuery('https://bitbucket.org/Blast-Radius-KP/blast-radius-demo/pull-requests/1/overview');
  assert.equal(u.url, 'https://bitbucket.org/blast-radius-kp/blast-radius-demo/pull-requests/1');
  assert.equal(u.prId, 1);
  assert.deepEqual(parsePrQuery('blast radius for TD-2').jiraKeys, ['TD-2']);
  assert.deepEqual(parsePrQuery('PR-1').jiraKeys, []);
  assert.ok(parsePrQuery('save card at checkout').words.includes('checkout'));
  assert.equal(normalizeUrl('nope'), '');
});

const records = [
  { prUrl: 'https://bitbucket.org/blast-radius-kp/blast-radius-demo/pull-requests/1', prTitle: 'TD-2: Save card at checkout', prId: 1, jiraKeys: ['TD-2'], analyzedAt: '2026-12-16T10:00:00Z' },
  { prUrl: 'https://bitbucket.org/blast-radius-kp/other/pull-requests/1', prTitle: 'OPS-9: Rotate keys', prId: 1, jiraKeys: ['OPS-9'], analyzedAt: '2026-12-15T10:00:00Z' },
  { prUrl: 'https://bitbucket.org/blast-radius-kp/blast-radius-demo/pull-requests/4', prTitle: 'Refund flow', jiraKeys: [], analyzedAt: '2026-12-14T10:00:00Z' },
];

test('findRecords matches by link, then PR number (newest first), then Jira key, then title', () => {
  const byUrl = findRecords(records, parsePrQuery('https://bitbucket.org/blast-radius-kp/other/pull-requests/1'));
  assert.equal(byUrl.by, 'url');
  assert.equal(byUrl.matches[0].prTitle, 'OPS-9: Rotate keys');
  const byId = findRecords(records, parsePrQuery('PR 1'));
  assert.equal(byId.by, 'prId');
  assert.equal(byId.matches.length, 2);
  assert.equal(byId.matches[0].prTitle, 'TD-2: Save card at checkout');
  assert.equal(findRecords(records, parsePrQuery('PR 4')).matches[0].prTitle, 'Refund flow'); // id from the URL
  assert.equal(findRecords(records, parsePrQuery('TD-2')).by, 'jiraKey');
  assert.equal(findRecords(records, parsePrQuery('the save card checkout change')).by, 'title');
  assert.equal(findRecords(records, parsePrQuery('PR 99')).by, 'none');
  assert.equal(findRecords([], parsePrQuery('PR 1')).matches.length, 0);
});

const result = {
  pullRequest: { title: 'TD-2: Save card at checkout', url: 'https://bitbucket.org/w/r/pull-requests/1' },
  linkedIssues: [{ key: 'TD-2', summary: 'Save card at checkout', status: 'To Do', url: 'https://x/browse/TD-2' }],
  openBlockers: [{ key: 'TD-4', summary: 'PCI review of card storage', status: 'To Do', url: 'https://x/browse/TD-4' }],
  relatedIncidents: [{ key: 'TD-6', summary: 'Double charge when checkout retried', url: 'https://x/browse/TD-6' }],
  confluenceDecisions: [{ id: '1', title: 'ADR-007: Never store raw card numbers', url: 'https://x/wiki/1', space: 'Payments' }],
  riskLevel: 'high',
  riskScore: 6,
  riskReasons: ['Touches payments code (src/payments).'],
  goals: [
    {
      name: 'Increase sales conversion rate',
      status: 'On track',
      targetDate: 'December 2026',
      url: 'https://home/g',
      via: [{ key: 'TD-1', relation: 'parent epic of TD-2' }],
      draftUpdate: { text: 'Engineering update ...', suggestedStatus: 'At risk' },
    },
  ],
  suggestedReviewers: [{ displayName: 'Maya Chen', reason: 'Fixed TD-6 (Double charge when checkout retried)' }],
};

test('formatBlastRadius covers risk, incidents, docs, goal with draft, and reviewers', () => {
  const text = formatBlastRadius(result, { source: 'stored', record: { prId: 1, analyzedAt: '2026-12-16T10:00:00Z' } });
  assert.match(text, /### Blast radius of \[PR #1: TD-2: Save card at checkout\]\(https:\/\/bitbucket.org\/w\/r\/pull-requests\/1\)/);
  assert.match(text, /\*\*Risk: HIGH\*\* \(score 6\)/);
  assert.match(text, /Blocked by \[TD-4\]/);
  assert.match(text, /\[TD-6\]\(https:\/\/x\/browse\/TD-6\) Double charge/);
  assert.match(text, /\[ADR-007: Never store raw card numbers\]\(https:\/\/x\/wiki\/1\) \(Payments\)/);
  assert.match(text, /currently On track · target December 2026 · \*\*suggested: At risk\*\*/);
  assert.match(text, /```text\nEngineering update/);
  assert.match(text, /\*\*Maya Chen\*\*: Fixed TD-6/);
  assert.match(text, /never adds reviewers/);
});

test('formatBlastRadius explains Jira-only answers and empty sections', () => {
  const text = formatBlastRadius(
    { ...result, pullRequest: {}, relatedIncidents: [], confluenceDecisions: [], goals: [], suggestedReviewers: [], reviewerNotes: { authorExcluded: true } },
    { source: 'jira' }
  );
  const named = formatBlastRadius(
    { ...result, suggestedReviewers: [], reviewerNotes: { authorExcluded: true, author: { displayName: 'Kevin Pinard', reason: 'Fixed TD-6 (x)' }, ownerDocs: [{ title: 'Payments ownership', url: 'https://x/p' }] } },
    { source: 'stored', record: { prId: 1 } }
  );
  assert.match(named, /Only \*\*Kevin Pinard\*\* \(the pull request author\) has history here: fixed TD-6 \(x\)/);
  assert.match(named, /ask an owner listed in \[Payments ownership\]\(https:\/\/x\/p\)/);
  assert.match(text, /### Blast radius of TD-2/);
  assert.match(text, /Past incidents in this area\*\*\n- None found/);
  assert.match(text, /besides the pull request author/);
  assert.match(text, /Analyzed from Jira only/);
});

test('formatNotFound lists recent pull requests or explains the first step', () => {
  assert.match(formatNotFound('PR 99', records), /PR #1: TD-2: Save card at checkout/);
  assert.match(formatNotFound('PR 99', []), /No pull requests have been analyzed/);
});

test('digest settings: admin choice > variable > PAY, and dev gets its own page', () => {
  assert.deepEqual(resolveDigestSpace({ stored: 'eng', variable: 'OPS' }), { key: 'ENG', source: 'admin setting' });
  assert.deepEqual(resolveDigestSpace({ variable: 'OPS' }), { key: 'OPS', source: 'DIGEST_SPACE_KEY variable' });
  assert.deepEqual(resolveDigestSpace({ stored: 'bad key!' }), { key: 'PAY', source: 'default' });
  assert.equal(digestTitleFor('PRODUCTION'), 'Blast Radius weekly risk digest');
  assert.equal(digestTitleFor('DEVELOPMENT'), 'Blast Radius weekly risk digest (development)');
  assert.ok(isDigestPage('Blast Radius weekly risk digest (development)'));
  assert.ok(!isDigestPage('ADR-007'));
  assert.ok(isValidSpaceKey('~5f0a'));
  assert.ok(!isValidSpaceKey(''));
});
