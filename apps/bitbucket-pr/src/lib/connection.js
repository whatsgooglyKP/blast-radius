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
import { kvs } from '@forge/kvs';

const CONNECTION_KEY = 'context-connection';
const ALLOWED_HOST = /^[a-z0-9-]+\.webtrigger\.atlassian\.app$/;

export const parseConnectionCode = (code) => {
  const trimmed = String(code || '').trim();
  if (!trimmed.startsWith('br1.')) throw new Error('That is not a Blast Radius connection code (it should start with br1.).');
  let data;
  try {
    data = JSON.parse(Buffer.from(trimmed.slice(4), 'base64url').toString('utf8'));
  } catch (e) {
    throw new Error('The connection code is incomplete. Copy it again from Jira.');
  }
  let host;
  try {
    host = new URL(data.url).host;
  } catch (e) {
    throw new Error('The connection code has no valid link.');
  }
  if (!ALLOWED_HOST.test(host) || !data.url.startsWith('https://')) {
    throw new Error('The connection code points somewhere other than an Atlassian web trigger.');
  }
  if (!data.secret || String(data.secret).length < 32) throw new Error('The connection code has no secret.');
  return { url: data.url, secret: String(data.secret), site: data.site || '' };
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
  await kvs.setSecret(CONNECTION_KEY, { url: conn.url, secret: conn.secret, site: conn.site, savedAt: new Date().toISOString() });
};

export const clearConnection = async () => kvs.deleteSecret(CONNECTION_KEY);
