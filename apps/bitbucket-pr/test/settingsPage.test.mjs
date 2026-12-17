// Workspace settings guard for the Bitbucket settings resolver. Run: npm test
import test from 'node:test';
import assert from 'node:assert/strict';
import { fromSettingsPage } from '../src/lib/settingsPage.js';

test('accepts Bitbucket workspace settings context shapes', () => {
  assert.equal(fromSettingsPage({ extension: { type: 'bitbucket:workspaceSettingsMenuPage' } }), true);
  assert.equal(fromSettingsPage({ moduleKey: 'blast-radius-settings' }), true);
  assert.equal(fromSettingsPage({ moduleKey: 'ari:cloud:ecosystem::extension/abc/def/static/blast-radius-settings' }), true);
  assert.equal(
    fromSettingsPage({ moduleKey: 'blast-radius-settings', extension: { type: 'bitbucket:workspaceSettingsMenuPage' } }),
    true
  );
});

test('accepts a settings call whose context carries no module identifiers', () => {
  // settings-resolver is only bound to the workspace settings page in manifest.yml.
  assert.equal(fromSettingsPage({}), true);
  assert.equal(fromSettingsPage(undefined), true);
  assert.equal(fromSettingsPage({ extension: {} }), true);
  assert.equal(fromSettingsPage({ moduleKey: '', extension: { type: '' } }), true);
});

test('rejects calls that identify another module, such as the PR panel', () => {
  assert.equal(fromSettingsPage({ moduleKey: 'blast-radius-panel' }), false);
  assert.equal(fromSettingsPage({ extension: { type: 'bitbucket:repoPullRequestOverviewPanel' } }), false);
  assert.equal(fromSettingsPage({ moduleKey: 'blast-radius-panel', extension: { type: 'bitbucket:workspaceSettingsMenuPage' } }), false);
  assert.equal(fromSettingsPage({ moduleKey: 'blast-radius-settings', extension: { type: 'bitbucket:repoPullRequestOverviewPanel' } }), false);
  assert.equal(fromSettingsPage({ extension: { type: 'bitbucket:mergeCheck' } }), false);
});
