/**
 * Pure parsing of the "br1." connection code the Context app's admin page
 * shows (no Forge imports, so it is unit-tested).
 */
const ALLOWED_HOST = /^[a-z0-9-]+\.webtrigger\.atlassian\.app$/;

export const ENV_LABELS = { PRODUCTION: 'production', DEVELOPMENT: 'development', STAGING: 'staging' };
export const envLabel = (env) => ENV_LABELS[String(env || '').toUpperCase()] || 'unknown';

const decode = (s) => {
  const b64 = s.replace(/-/g, '+').replace(/_/g, '/');
  if (typeof Buffer !== 'undefined') return Buffer.from(b64, 'base64').toString('utf8');
  return decodeURIComponent(escape(atob(b64))); // eslint-disable-line no-undef
};

export const parseConnectionCode = (code) => {
  const trimmed = String(code || '').trim();
  if (!trimmed.startsWith('br1.')) throw new Error('That is not a Blast Radius connection code (it should start with br1.).');
  let data;
  try {
    data = JSON.parse(decode(trimmed.slice(4)));
  } catch (e) {
    throw new Error('The connection code is incomplete. Copy it again from Jira.');
  }
  let host;
  try {
    host = new URL(data.url).host;
  } catch (e) {
    throw new Error('The connection code has no valid link.');
  }
  if (!ALLOWED_HOST.test(host) || !String(data.url).startsWith('https://')) {
    throw new Error('The connection code points somewhere other than an Atlassian web trigger.');
  }
  if (!data.secret || String(data.secret).length < 32) throw new Error('The connection code has no secret.');
  return { url: data.url, secret: String(data.secret), site: data.site || '', env: data.env ? String(data.env).toUpperCase() : '' };
};

/**
 * Codes from older Context app versions carry no environment and are accepted.
 * Otherwise the Jira-side environment must match this Bitbucket app's
 * environment, so a development PR panel never talks to production Jira (or
 * the reverse). Returns an error message, or '' when it is fine.
 */
export const environmentMismatch = (codeEnv, appEnv) => {
  if (!codeEnv || !appEnv) return '';
  if (String(codeEnv).toUpperCase() === String(appEnv).toUpperCase()) return '';
  return `This code comes from the ${envLabel(codeEnv)} Blast Radius install in Jira, but this Bitbucket install is ${envLabel(
    appEnv
  )}. Open Blast Radius in Jira settings for the ${envLabel(appEnv)} install and copy its code instead.`;
};
