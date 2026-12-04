import React, { useEffect, useState } from 'react';
import ForgeReconciler, {
  Button,
  Heading,
  Inline,
  Lozenge,
  SectionMessage,
  Spinner,
  Stack,
  Text,
  TextArea,
} from '@forge/react';
import { invoke } from '@forge/bridge';

/**
 * Workspace settings > Forge apps > Blast Radius. Optional: the PR panel works
 * without this. Pasting the Jira connection code adds incidents, Confluence
 * decisions, and Jira-history reviewers.
 */
const App = () => {
  const [status, setStatus] = useState(null);
  const [code, setCode] = useState('');
  const [message, setMessage] = useState(null);
  const [busy, setBusy] = useState(false);

  const refresh = () => {
    setStatus(null);
    invoke('getConnectionStatus').then(setStatus).catch((e) => setStatus({ error: e.message }));
  };
  useEffect(refresh, []);

  const save = () => {
    setBusy(true);
    setMessage(null);
    invoke('saveConnectionCode', { code })
      .then((r) => {
        setMessage(r.ok ? { ok: true, text: `Connected to ${r.site || 'Jira'}.` } : { ok: false, text: r.error });
        if (r.ok) {
          setCode('');
          refresh();
        }
      })
      .finally(() => setBusy(false));
  };

  const disconnect = () => {
    setBusy(true);
    invoke('disconnect').then(refresh).finally(() => setBusy(false));
  };

  return (
    <Stack space="space.200">
      <Heading size="medium">Blast Radius</Heading>
      <Text>
        The pull request panel already works: it rates risk from the changed paths, diff size, and tests, and suggests
        reviewers from CODEOWNERS. Connect Jira to add past incidents, Confluence decisions, and reviewers from Jira history.
      </Text>
      {!status ? (
        <Spinner label="Checking connection" />
      ) : status.connected ? (
        <Inline space="space.100" alignBlock="center">
          <Lozenge appearance={status.ok ? 'success' : 'removed'}>{status.ok ? 'Connected' : 'Not responding'}</Lozenge>
          <Text>
            {status.site || 'Jira site'}
            {status.source === 'variables' ? ' (developer variables)' : ''}
            {status.error ? ` · ${status.error}` : ''}
          </Text>
        </Inline>
      ) : (
        <Lozenge>Not connected</Lozenge>
      )}
      <Heading size="small">Connect Jira</Heading>
      <Text>
        In Jira, open Settings → Apps → Blast Radius and copy the connection code. Paste it here. The Blast Radius app must
        be installed on that Jira site.
      </Text>
      <TextArea value={code} onChange={(e) => setCode(e.target.value)} placeholder="br1.…" />
      <Inline space="space.100">
        <Button appearance="primary" onClick={save} isDisabled={busy || !code.trim()}>
          Save and test
        </Button>
        {status && status.connected && status.source === 'settings' && (
          <Button appearance="subtle" onClick={disconnect} isDisabled={busy}>
            Disconnect
          </Button>
        )}
      </Inline>
      {message && (
        <SectionMessage appearance={message.ok ? 'success' : 'error'}>
          <Text>{message.text}</Text>
        </SectionMessage>
      )}
    </Stack>
  );
};

ForgeReconciler.render(
  <React.StrictMode>
    <App />
  </React.StrictMode>
);
