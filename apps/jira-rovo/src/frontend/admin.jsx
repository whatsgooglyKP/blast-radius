import React, { useEffect, useState } from 'react';
import ForgeReconciler, {
  Button,
  Code,
  Heading,
  Inline,
  Link,
  Lozenge,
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
  const [goals, setGoals] = useState(null);
  const [goalSync, setGoalSync] = useState(null);
  const [syncing, setSyncing] = useState(false);

  const load = (rotate) => {
    setConn(null);
    invoke('getConnectionCode', { rotate }).then(setConn).catch((e) => setConn({ error: e.message }));
  };
  useEffect(() => load(false), []);
  useEffect(() => {
    invoke('listGoals').then(setGoals).catch((e) => setGoals({ error: e.message }));
  }, []);

  // Teamwork Graph runs as you (the admin), so goal names only come from goals you can see.
  const syncGoals = () => {
    setSyncing(true);
    invoke('syncGoals')
      .then((r) => {
        setGoalSync(r);
        if (r.goals) setGoals({ goals: r.goals });
      })
      .catch((e) => setGoalSync({ error: e.message }))
      .finally(() => setSyncing(false));
  };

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
      <Heading size="medium">Goals</Heading>
      <Text>
        Pull requests show the Atlassian goals their Jira work (or its epic) is linked to with the Goals field. Sync goal
        details to show goal names, status, and target dates on the pull request panel.
      </Text>
      {goals && !goals.error && goals.goals && goals.goals.length ? (
        <Stack space="space.050">
          {goals.goals.map((g) => (
            <Text key={g.uuid}>
              {g.url ? (
                <Link href={g.url} openNewTab>
                  {g.name}
                </Link>
              ) : (
                g.name
              )}{' '}
              {g.status ? <Lozenge>{g.status}</Lozenge> : null}
              {g.targetDate ? ` · target ${g.targetDate}` : ''} · from {g.source}
            </Text>
          ))}
        </Stack>
      ) : (
        <Text>{goals && goals.error ? goals.error : 'No goal details synced yet.'}</Text>
      )}
      <Inline>
        <Button onClick={syncGoals} isDisabled={syncing}>
          {syncing ? 'Syncing…' : 'Sync goal details'}
        </Button>
      </Inline>
      {goalSync &&
        (goalSync.error ? (
          <SectionMessage appearance="error">
            <Text>{goalSync.error}</Text>
          </SectionMessage>
        ) : (
          <Text>
            Synced {goalSync.saved} goal(s) from Teamwork Graph
            {goalSync.errors && goalSync.errors.length ? `. Notes: ${goalSync.errors.join(' ')}` : '.'}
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
