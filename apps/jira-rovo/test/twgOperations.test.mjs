// Teamwork Graph rejects operation names that are not shaped [company]_[operation]
// (company >= 3 chars, operation >= 4 chars, max length 100).
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const TWG_NAME = /^[A-Za-z0-9]{3,}_[A-Za-z0-9]{4,}$/;
const src = readFileSync(new URL('../src/lib/goalStore.js', import.meta.url), 'utf8');
const ops = Object.fromEntries([...src.matchAll(/(\w+): '(blastRadius_[A-Za-z0-9]+)'/g)].map((m) => [m[1], m[2]]));
const isValid = (name) => TWG_NAME.test(name) && name.length <= 100;

test('Teamwork Graph operation names match [company]_[operation]', () => {
  const names = [...src.matchAll(/'(blastRadius_[A-Za-z0-9]+)'/g)].map((m) => m[1]);
  assert.ok(names.length >= 2, 'expected the TWG operation name constants');
  for (const n of names) assert.ok(isValid(n), 'invalid operation name: ' + n);
  assert.ok(!isValid('BR_goalType'), 'the old BR_ names must be rejected by the rule');
});

test('every GraphQL query in goalStore.js has a named operation', () => {
  const queries = [...src.matchAll(/[`'"]\s*query\b/g)].map((m) => m.index);
  assert.ok(queries.length >= 2, 'expected the Teamwork Graph queries');
  for (const i of queries) {
    const rest = src.slice(i).replace(/^[`'"]\s*query/, '');
    const m = rest.match(/^\s+(\$\{[^}]+\}|[A-Za-z0-9_]+)/);
    assert.ok(m, 'anonymous Teamwork Graph query');
    const tok = m[1];
    const ref = tok.match(/^\$\{TWG_OPERATIONS\.([A-Za-z0-9_]+)\}$/);
    if (ref) {
      assert.ok(Object.prototype.hasOwnProperty.call(ops, ref[1]), 'unknown TWG_OPERATIONS key: ' + ref[1]);
      assert.ok(isValid(ops[ref[1]]), 'invalid operation name: ' + ops[ref[1]]);
    } else {
      assert.ok(isValid(tok), 'invalid operation name: ' + tok);
    }
  }
  assert.ok(!/\bBR_[A-Za-z]/.test(src), 'old BR_ operation names remain');
});

test('operationName is passed to requestTeamworkGraph', () => {
  assert.match(src, /requestTeamworkGraph\(query, variables, operationName\)/);
  assert.match(src, /TWG_OPERATIONS\.goalType\)/);
  assert.match(src, /TWG_OPERATIONS\.workItemGoals\)/);
});
