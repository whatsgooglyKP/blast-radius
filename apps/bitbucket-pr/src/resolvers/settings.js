import Resolver from '@forge/resolver';
import { fetchImpact } from '../lib/blastRadius';
import { clearConnection, getConnection, parseConnectionCode, saveConnection } from '../lib/connection';

/**
 * Resolver for the workspace settings page only. It is a separate function
 * from the PR panel's resolver, and every call checks that it came from the
 * settings page module (which Bitbucket only shows to workspace admins), so
 * PR viewers cannot change or remove the connection through the panel.
 */
const resolver = new Resolver();
const SETTINGS_MODULE = 'blast-radius-settings';

const fromSettingsPage = (context) => String((context && context.moduleKey) || '').endsWith(SETTINGS_MODULE);
const denied = { ok: false, error: 'Only available from workspace settings.' };

const testConnection = async (conn) => {
  await fetchImpact(conn, { jiraKeys: [], changedFiles: [], prTitle: 'Blast Radius connection test', prUrl: '' });
  return true;
};

resolver.define('getConnectionStatus', async ({ context }) => {
  if (!fromSettingsPage(context)) return denied;
  const conn = await getConnection();
  if (!conn) return { connected: false };
  try {
    await testConnection(conn);
    return { connected: true, ok: true, site: conn.site, source: conn.source };
  } catch (e) {
    return { connected: true, ok: false, site: conn.site, source: conn.source, error: e.message };
  }
});

resolver.define('saveConnectionCode', async ({ payload, context }) => {
  if (!fromSettingsPage(context)) return denied;
  let conn;
  try {
    conn = parseConnectionCode(payload && payload.code);
  } catch (e) {
    return { ok: false, error: e.message };
  }
  try {
    await testConnection(conn);
  } catch (e) {
    return { ok: false, error: `Jira did not accept the code: ${e.message}` };
  }
  await saveConnection(conn);
  console.log(`Workspace connected to Context app on ${conn.site || 'unknown site'}`);
  return { ok: true, site: conn.site };
});

resolver.define('disconnect', async ({ context }) => {
  if (!fromSettingsPage(context)) return denied;
  await clearConnection();
  return { ok: true };
});

export const settingsHandler = resolver.getDefinitions();
