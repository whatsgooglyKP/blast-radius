/**
 * Is this resolver call coming from the workspace settings page?
 *
 * The settings resolver (settings-resolver) is only bound to the
 * bitbucket:workspaceSettingsMenuPage module in manifest.yml; the PR panel uses
 * a separate function. This check is defense in depth so PR viewers cannot
 * change or remove the connection.
 *
 * On Bitbucket Forge the context may not carry moduleKey, so accept when:
 *  - extension.type is bitbucket:workspaceSettingsMenuPage, or
 *  - moduleKey ends with blast-radius-settings, or
 *  - neither moduleKey nor extension.type is present.
 * Reject when moduleKey or extension.type is present and names another module.
 */
export const SETTINGS_MODULE = 'blast-radius-settings';
export const SETTINGS_TYPE = 'bitbucket:workspaceSettingsMenuPage';

export const fromSettingsPage = (context) => {
  const ctx = context || {};
  const moduleKey = typeof ctx.moduleKey === 'string' ? ctx.moduleKey.trim() : '';
  const extType =
    ctx.extension && typeof ctx.extension.type === 'string' ? ctx.extension.type.trim() : '';
  if (moduleKey && !moduleKey.endsWith(SETTINGS_MODULE)) return false;
  if (extType && extType !== SETTINGS_TYPE) return false;
  return true;
};
