/**
 * How the PR app finds the Context app (Jira/Confluence side).
 *
 * Zero setup: with no connection the PR app still works (PR-only analysis +
 * CODEOWNERS). A workspace admin can link Jira by pasting the connection code
 * from Jira settings > Apps > Blast Radius into Bitbucket workspace settings >
 * Forge apps > Blast Radius. The code holds the Context app's webtrigger URL
 * (stable per site/product/environment) and a per-installation secret; it is
 * stored with Forge secret storage, never in code or variables.
 *
 * BLAST_RADIUS_URL / BLAST_RADIUS_SECRET Forge variables remain as a
 * developer override and are used only when no code has been saved.
 */
import { getAppContext } from '@forge/api';
import { kvs } from '@forge/kvs';

export { environmentMismatch, envLabel, parseConnectionCode } from './connectionCode';

const CONNECTION_KEY = 'context-connection';

/** PRODUCTION, DEVELOPMENT or STAGING for this Bitbucket install ('' if unknown). */
export const appEnvironment = () => {
  try {
    return String(getAppContext().environmentType || '').toUpperCase();
  } catch (e) {
    return '';
  }
};

export const getConnection = async () => {
  try {
    const saved = await kvs.getSecret(CONNECTION_KEY);
    if (saved && saved.url && saved.secret) return { ...saved, source: 'settings' };
  } catch (e) {
    console.warn('Could not read saved connection:', e.message);
  }
  if (process.env.BLAST_RADIUS_URL && process.env.BLAST_RADIUS_SECRET) {
    return { url: process.env.BLAST_RADIUS_URL, secret: process.env.BLAST_RADIUS_SECRET, site: '', source: 'variables' };
  }
  return null;
};

export const saveConnection = async (conn) => {
  await kvs.setSecret(CONNECTION_KEY, { url: conn.url, secret: conn.secret, site: conn.site, env: conn.env || '', savedAt: new Date().toISOString() });
};

export const clearConnection = async () => kvs.deleteSecret(CONNECTION_KEY);
