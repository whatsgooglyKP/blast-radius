// Reviewer merging and connection-code parsing for the Bitbucket PR app. Run: npm test
import test from 'node:test';
import assert from 'node:assert/strict';
import { mergeReviewers, reviewersForMergeCheck } from '../src/lib/reviewersMerge.js';
import { environmentMismatch, parseConnectionCode } from '../src/lib/connectionCode.js';

const kevin = { account_id: 'a-kevin', display_name: 'Kevin Pinard', nickname: 'kevinpolymath' };
const members = [kevin, { account_id: 'a-maya', display_name: 'Maya Chen', nickname: 'maya' }];

test('mergeReviewers combines CODEOWNERS and Jira reasons, ranked, max 3', () => {
  const { reviewers, authorOnly } = mergeReviewers({
    owners: [{ owner: '@maya', files: ['src/payments/a.js', 'src/payments/b.js'] }, { owner: '@ghost', files: ['docs/x.md'] }],
    jiraReviewers: [
      { accountId: 'a-maya', displayName: 'Maya Chen', reason: 'Fixed TD-6 (Double charge)', score: 3 },
      { accountId: 'a-omar', displayName: 'Omar Diaz', reason: "Owns 'ADR-007'", score: 2 },
      { accountId: 'a-lee', displayName: 'Lee Park', reason: 'Assigned to TD-2 (Save card)', score: 1 },
    ],
    members,
    author: kevin,
  });
  assert.equal(authorOnly, false);
  assert.equal(reviewers.length, 3);
  assert.equal(reviewers[0].name, 'Maya Chen');
  assert.equal(reviewers[0].reason, 'Code owner of src/payments/a.js and 1 more file; fixed TD-6 (Double charge)');
  assert.deepEqual(reviewers[0].sources, ['CODEOWNERS', 'Jira/Confluence']);
  assert.deepEqual(reviewers.map((r) => r.name), ['Maya Chen', 'Omar Diaz', '@ghost']);
});

test('mergeReviewers always leaves out the author and flags author-only areas', () => {
  const r = mergeReviewers({
    owners: [{ owner: '@kevinpolymath', files: ['src/payments/a.js'] }],
    jiraReviewers: [{ accountId: 'a-kevin', displayName: 'Kevin Pinard', reason: 'Fixed TD-6 (x)', score: 3 }],
    members,
    author: kevin,
  });
  assert.deepEqual(r.reviewers, []);
  assert.equal(r.authorOnly, true);
  const none = mergeReviewers({ author: kevin });
  assert.deepEqual(none, { reviewers: [], authorOnly: false });
});

test('mergeReviewers understands older Context app reasons', () => {
  const r = mergeReviewers({ jiraReviewers: [{ accountId: 'a-maya', displayName: 'Maya Chen', reasons: ['fixed incident TD-6', 'assignee of linked TD-2'] }] });
  assert.equal(r.reviewers[0].reason, 'Fixed TD-6; assigned to TD-2');
});

test('merge check sentence lists reviewers', () => {
  assert.equal(reviewersForMergeCheck([{ name: 'Maya Chen' }, { name: 'Omar Diaz' }]), 'Suggested reviewers: Maya Chen, Omar Diaz.');
  assert.equal(reviewersForMergeCheck([]), '');
});

const code = (obj) => 'br1.' + Buffer.from(JSON.stringify(obj)).toString('base64url');
const good = { v: 1, url: 'https://abc-123.webtrigger.atlassian.app/x', secret: 's'.repeat(40), site: 'one.atlassian.net', env: 'development' };

test('parseConnectionCode reads the environment and rejects bad codes', () => {
  assert.equal(parseConnectionCode(code(good)).env, 'DEVELOPMENT');
  assert.equal(parseConnectionCode(code({ ...good, env: undefined })).env, '');
  assert.throws(() => parseConnectionCode('hello'), /should start with br1/);
  assert.throws(() => parseConnectionCode(code({ ...good, url: 'https://evil.example.com/x' })), /somewhere other/);
  assert.throws(() => parseConnectionCode(code({ ...good, secret: 'short' })), /no secret/);
});

test('environmentMismatch blocks dev/prod cross-linking but accepts old codes', () => {
  assert.equal(environmentMismatch('DEVELOPMENT', 'DEVELOPMENT'), '');
  assert.equal(environmentMismatch('', 'PRODUCTION'), '');
  assert.match(environmentMismatch('PRODUCTION', 'DEVELOPMENT'), /production Blast Radius install in Jira, but this Bitbucket install is development/);
});
