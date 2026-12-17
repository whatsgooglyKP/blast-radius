/**
 * Connection between this Context app and the Bitbucket PR app.
 *
 * No per-customer environment variables: a random shared secret is generated
 * once per installation and kept in Forge secret storage, and the webtrigger
 * URL comes from webTrigger.getUrl() at runtime (Atlassian documents it as
 * stable per app + site + product + environment, so it does not expire and
 * survives redeploys). A Jira admin copies a single "connection code" from
 * the Blast Radius admin page and pastes it into the Bitbucket workspace
 * settings page of the PR app.
 *
 * BLAST_RADIUS_SECRET (Forge variable) is still accepted as a developer
 * override so existing dev setups keep working.
 */
import crypto from 'node:crypto';
import api, { route, webTrigger } from '@forge/api';
import { kvs } from '@forge/kvs';
import { environmentType } from './settings';

const SECRET_KEY = 'connection-secret';
export const ANALYZE_TRIGGER = 'analyze-pull-request';

const getOrCreateSecret = async () => {
  let secret = await kvs.getSecret(SECRET_KEY);
  if (!secret) {
    secret = crypto.randomBytes(32).toString('hex');
    await kvs.setSecret(SECRET_KEY, secret);
  }
  return secret;
};

const safeEqual = (a, b) => {
  if (!a || !b) return false;
  const x = Buffer.from(String(a));
  const y = Buffer.from(String(b));
  return x.length === y.length && crypto.timingSafeEqual(x, y);
};

export const isAuthorized = async (given) => {
  if (!given) return false;
  if (safeEqual(given, process.env.BLAST_RADIUS_SECRET)) return true;
  const stored = await kvs.getSecret(SECRET_KEY);
  return safeEqual(given, stored);
};

/** Builds the code the Bitbucket admin pastes. Format: br1.<base64url JSON>. */
export const getConnectionCode = async ({ rotate = false } = {}) => {
  if (rotate) await kvs.deleteSecret(SECRET_KEY);
  const secret = await getOrCreateSecret();
  const url = await webTrigger.getUrl(ANALYZE_TRIGGER);
  let site = '';
  try {
    const res = await api.asApp().requestJira(route`/rest/api/3/serverInfo`);
    if (res.ok) site = (await res.json()).baseUrl;
  } catch (e) {
    // Site name is only a label for the Bitbucket side.
  }
  const env = environmentType();
  const payload = Buffer.from(JSON.stringify({ v: 1, url, secret, site, env })).toString('base64url');
  return { code: `br1.${payload}`, site, env };
};
