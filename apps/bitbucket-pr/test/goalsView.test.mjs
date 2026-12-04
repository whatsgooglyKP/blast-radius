import test from 'node:test';
import assert from 'node:assert/strict';
import { goalStatusAppearance, goalVia, goalsForMergeCheck } from '../src/lib/goalsView.js';

test('goalsForMergeCheck names goals and status, empty when none', () => {
  assert.equal(goalsForMergeCheck([]), '');
  assert.equal(goalsForMergeCheck(undefined), '');
  assert.equal(
    goalsForMergeCheck([{ name: 'Increase sales conversion rate', status: 'On track' }]),
    'Moves goal: Increase sales conversion rate (On track).'
  );
  assert.equal(goalsForMergeCheck([{ name: 'A' }, { name: 'B', status: 'At risk' }, { name: 'C' }]), 'Moves goals: A; B (At risk) and 1 more.');
});

test('goalVia explains where the goal link came from', () => {
  assert.equal(
    goalVia({ via: [{ key: 'TD-1', relation: 'parent epic of TD-2' }, { key: 'TD-3', relation: 'linked work item' }] }),
    'TD-1 (parent epic of TD-2), TD-3'
  );
});

test('goalStatusAppearance maps statuses to lozenge colours', () => {
  assert.equal(goalStatusAppearance('On track'), 'success');
  assert.equal(goalStatusAppearance('At risk'), 'moved');
  assert.equal(goalStatusAppearance(''), 'default');
});
