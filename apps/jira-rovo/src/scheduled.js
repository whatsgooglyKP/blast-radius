import { runDigest } from './lib/digest';

/**
 * Weekly scheduled trigger. The app is installed in both Jira and Confluence
 * on the same site; analyses are stored in the Jira installation (that is
 * where the analyze webtrigger lives), so only that installation writes the
 * page. Otherwise the Confluence installation would overwrite it with an
 * empty digest.
 */
export const weeklyDigest = async (event, context) => {
  const installContext = (context && context.installContext) || (event && event.context && event.context.cloudId) || '';
  if (String(installContext).includes(':confluence:')) {
    console.log('Weekly digest skipped in the Confluence installation.');
    return { statusCode: 204 };
  }
  try {
    const result = await runDigest({ skipIfEmpty: true });
    if (result.ok === false) console.warn(`Weekly digest not written: ${result.message}`);
    else if (!result.skipped) console.log(`Weekly digest done: ${result.url}`);
  } catch (e) {
    console.error('Weekly digest failed:', e.message);
  }
  return { statusCode: 204 };
};
