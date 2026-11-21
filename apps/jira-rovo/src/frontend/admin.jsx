import React, { useEffect, useState } from 'react';
import ForgeReconciler, {
  Button,
  Code,
  Heading,
  Inline,
  Link,
  SectionMessage,
  Spinner,
  Stack,
  Text,
} from '@forge/react';
import { invoke } from '@forge/bridge';

/**
 * Blast Radius admin page (Jira settings > Apps). Shows the connection code to
 * paste into Bitbucket, and a button to build the weekly digest now.
 */
const App = () => {
  const [conn, setConn] = useState(null);
  const [digest, setDigest] = useState(null);
  const [busy, setBusy] = useState(false);

  const load = (rotate) => {
    setConn(null);
    invoke('getConnectionCode', { rotate }).then(setConn).catch((e) => setConn({ error: e.message }));
  };
  useEffect(() => load(false), []);

  const runDigest = () => {
    setBusy(true);
    invoke('runDigestNow')
      .then(setDigest)
      .catch((e) => setDigest({ error: e.message }))
      .finally(() => setBusy(false));
  };

  return (
    <Stack space="space.200">
      <Heading size="medium">Connect Bitbucket</Heading>
      <Text>
        Copy this code, then in Bitbucket open Workspace settings → Forge apps → Blast Radius and paste it. It lets the
        pull request panel show linked Jira work, past incidents, and Confluence decisions.
      </Text>
      {!conn ? (
        <Spinner label="Creating connection code" />
      ) : conn.error ? (
        <SectionMessage appearance="error">
          <Text>{conn.error}</Text>
        </SectionMessage>
      ) : (
        <Stack space="space.100">
          <Code>{conn.code}</Code>
          <Text>Site: {conn.site || 'this site'}. Treat this code like a password.</Text>
          <Inline>
            <Button appearance="subtle" onClick={() => load(true)}>
              Rotate code (disconnects existing Bitbucket workspaces)
            </Button>
          </Inline>
        </Stack>
      )}
      <Heading size="medium">Weekly risk digest</Heading>
      <Text>Runs every week. Build it now to see this week so far.</Text>
      <Inline>
        <Button onClick={runDigest} isDisabled={busy}>
          {busy ? 'Building…' : 'Build digest now'}
        </Button>
      </Inline>
      {digest &&
        (digest.error ? (
          <SectionMessage appearance="error">
            <Text>{digest.error}</Text>
          </SectionMessage>
        ) : (
          <Text>
            Updated <Link href={digest.url} openNewTab>the digest page</Link>: {digest.stats.prs} PR(s), {digest.stats.high} high risk.
          </Text>
        ))}
    </Stack>
  );
};

ForgeReconciler.render(
  <React.StrictMode>
    <App />
  </React.StrictMode>
);
