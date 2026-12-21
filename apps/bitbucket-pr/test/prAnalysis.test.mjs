import test from 'node:test';
import assert from 'node:assert/strict';
import { assessPullRequest, isTestFile } from '../src/lib/risk.js';
import { ownersForFiles, parseCodeowners, patternMatches } from '../src/lib/codeownersPure.js';
import { extractJiraKeys } from '../src/lib/jiraKeys.js';

test('isTestFile detects common test directory and filename conventions', () => {
  assert.equal(isTestFile('test/charge.test.js'), true);
  assert.equal(isTestFile('src/__tests__/card.spec.ts'), true);
  assert.equal(isTestFile('services/test_billing.py'), true);
  assert.equal(isTestFile('src/payments/charge.js'), false);
});

test('assessPullRequest scores sensitive areas, diff size, untested files, and CODEOWNERS', () => {
  const high = assessPullRequest(
    [
      { path: 'src/payments/savedCards.js', status: 'added', linesAdded: 250, linesRemoved: 10 },
      { path: 'src/auth/token.js', status: 'modified', linesAdded: 120, linesRemoved: 20 },
    ],
    { path: 'CODEOWNERS', owners: [{ owner: '@alice', files: ['src/payments/savedCards.js'] }] }
  );
  assert.equal(high.level, 'high');
  assert.ok(high.score >= 4);
  assert.deepEqual(high.signals.sensitiveAreas, ['payments', 'auth']);
  assert.equal(high.signals.untestedFiles.length, 2);
  assert.deepEqual(high.signals.unownedFiles, ['src/auth/token.js']);
});

test('assessPullRequest recognizes matching test files and removed files as not untested', () => {
  const low = assessPullRequest(
    [
      { path: 'src/utils/format.js', status: 'modified', linesAdded: 10, linesRemoved: 2 },
      { path: 'test/format.test.js', status: 'modified', linesAdded: 15, linesRemoved: 0 },
      { path: 'src/utils/legacy.js', status: 'removed', linesAdded: 0, linesRemoved: 50 },
    ],
    { path: 'CODEOWNERS', owners: [{ owner: '@bob', files: ['src/utils/format.js', 'test/format.test.js', 'src/utils/legacy.js'] }] }
  );
  assert.equal(low.level, 'low');
  assert.equal(low.score, 0);
  assert.deepEqual(low.signals.untestedFiles, []);
});

test('assessPullRequest flags very large diffs and wide changes (>20 files)', () => {
  const files = Array.from({ length: 22 }, (_, i) => ({
    path: `docs/page-${i}.md`,
    status: 'modified',
    linesAdded: 50,
    linesRemoved: 10,
  }));
  const res = assessPullRequest(files, null);
  assert.equal(res.level, 'medium');
  assert.equal(res.score, 3); // +2 (>1000 lines) + 1 (>20 files)
  assert.ok(res.reasons.some((r) => r.includes('Very large diff')));
  assert.ok(res.reasons.some((r) => r.includes('Wide change')));
  assert.ok(res.reasons.some((r) => r.includes('No CODEOWNERS file')));
});

test('parseCodeowners handles handles, emails, quoted names, comments, and blanks', () => {
  const rules = parseCodeowners(`
    # Global default
    * @global-team

    /src/payments/ @"Alice Smith" payments@example.com # inline comment
    *.sql @dba
    ignored-line-without-owner
  `);
  assert.equal(rules.length, 3);
  assert.deepEqual(rules[1], { pattern: '/src/payments/', owners: ['@"Alice Smith"', 'payments@example.com'] });
});

test('patternMatches supports wildcards, directories, anchored paths, and bare globs', () => {
  assert.equal(patternMatches('*', 'any/deep/file.js'), true);
  assert.equal(patternMatches('/*', 'root.js'), true);
  assert.equal(patternMatches('/*', 'nested/file.js'), false);
  assert.equal(patternMatches('src/payments/', 'src/payments/charge.js'), true);
  assert.equal(patternMatches('src/payments/', 'other/src/payments/charge.js'), false);
  assert.equal(patternMatches('*.sql', 'db/migrations/001.sql'), true);
  assert.equal(patternMatches('/Makefile', 'Makefile'), true);
  assert.equal(patternMatches('/Makefile', 'sub/Makefile'), false);
});

test('ownersForFiles applies last-match-wins semantics', () => {
  const rules = parseCodeowners(`
    * @default
    src/payments/ @payments-lead
    src/payments/savedCards.js @security-lead
  `);
  const owners = ownersForFiles(rules, ['README.md', 'src/payments/charge.js', 'src/payments/savedCards.js']);
  assert.deepEqual(owners, [
    { owner: '@default', files: ['README.md'] },
    { owner: '@payments-lead', files: ['src/payments/charge.js'] },
    { owner: '@security-lead', files: ['src/payments/savedCards.js'] },
  ]);
});

test('extractJiraKeys extracts unique keys in order and filters common non-Jira prefixes', () => {
  const keys = extractJiraKeys(
    'PR-1: Implement TD-2 per ADR-007 with UTF-8 and SHA-256',
    'feature/TD-2-save-card-HTTP-2',
    'Fixes CVE-2026-1234 and RFC-9110; see PAY-142 and ISO-8601, TLS-1, AES-256, BASE-64',
    'chore: TD-2 follow-up for PROJ2-99'
  );
  assert.deepEqual(keys, ['TD-2', 'PAY-142', 'PROJ2-99']);
});

test('assessPullRequest detects migrations and config sensitive categories', () => {
  const res = assessPullRequest(
    [
      { path: 'db/migrations/004_users.sql', status: 'added', linesAdded: 40, linesRemoved: 0 },
      { path: 'bitbucket-pipelines.yml', status: 'modified', linesAdded: 5, linesRemoved: 2 },
    ],
    null
  );
  assert.deepEqual(res.signals.sensitiveAreas, ['migrations', 'config']);
  assert.equal(res.level, 'medium');
  assert.equal(res.score, 3); // 2 + 1 multi-category
});

test('extractJiraKeys handles null, undefined, empty strings, and duplicates', () => {
  assert.deepEqual(extractJiraKeys(null, undefined, '', 'no keys here'), []);
  assert.deepEqual(extractJiraKeys('TD-2 and TD-2', 'feature/TD-2'), ['TD-2']);
});

test('ownersForFiles returns empty array when no rules match', () => {
  const rules = parseCodeowners('src/payments/ @pay');
  assert.deepEqual(ownersForFiles(rules, ['README.md', 'docs/guide.md']), []);
});

test('patternMatches handles double-star recursive globs and question-mark wildcards', () => {
  assert.equal(patternMatches('src/**/charge?.js', 'src/a/b/charge1.js'), true);
  assert.equal(patternMatches('src/**/charge?.js', 'src/a/b/charge12.js'), false);
});
