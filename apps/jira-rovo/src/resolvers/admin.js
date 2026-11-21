import Resolver from '@forge/resolver';
import { getConnectionCode } from '../lib/connection';
import { runDigest } from '../lib/digest';

const resolver = new Resolver();
const fromAdminPage = (context) => String((context && context.moduleKey) || '').endsWith('blast-radius-admin');

// Jira admin page only: Forge shows jira:adminPage to Jira admins.
resolver.define('getConnectionCode', async ({ payload, context }) => {
  if (!fromAdminPage(context)) return { error: 'Only available from the Jira admin page.' };
  try {
    return await getConnectionCode({ rotate: Boolean(payload && payload.rotate) });
  } catch (e) {
    console.error('Connection code failed:', e.message);
    return { error: 'Could not create a connection code.' };
  }
});

resolver.define('runDigestNow', async () => {
  try {
    return await runDigest();
  } catch (e) {
    console.error('Digest failed:', e.message);
    return { error: e.message };
  }
});

export const adminHandler = resolver.getDefinitions();
