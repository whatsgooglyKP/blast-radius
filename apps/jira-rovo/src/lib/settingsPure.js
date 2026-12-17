/** Pure helpers for settings.js (no Forge imports, unit tested). */

export const DIGEST_BASE_TITLE = 'Blast Radius weekly risk digest';
const SPACE_KEY_RE = /^[A-Za-z0-9~_]{1,255}$/;

export const isValidSpaceKey = (k) => SPACE_KEY_RE.test(String(k || '').trim());

/** Admin choice > DIGEST_SPACE_KEY variable > PAY. */
export const resolveDigestSpace = ({ stored, variable } = {}) => {
  if (stored && isValidSpaceKey(stored)) return { key: String(stored).trim().toUpperCase(), source: 'admin setting' };
  if (variable && isValidSpaceKey(variable)) return { key: String(variable).trim().toUpperCase(), source: 'DIGEST_SPACE_KEY variable' };
  return { key: 'PAY', source: 'default' };
};

export const envLabel = (env) => {
  const e = String(env || 'PRODUCTION').toUpperCase();
  return e === 'PRODUCTION' ? 'Production' : e === 'STAGING' ? 'Staging' : 'Development';
};

/** Production keeps the plain title; other environments get their own page. */
export const digestTitleFor = (env) => {
  const e = String(env || 'PRODUCTION').toUpperCase();
  return e === 'PRODUCTION' ? DIGEST_BASE_TITLE : `${DIGEST_BASE_TITLE} (${envLabel(e).toLowerCase()})`;
};

/** True for any Blast Radius digest page, so analyses don't cite the digest itself. */
export const isDigestPage = (title) => String(title || '').startsWith(DIGEST_BASE_TITLE);
