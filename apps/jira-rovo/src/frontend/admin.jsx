import React, { useEffect, useState } from 'react';
import ForgeReconciler, {
  Box,
  Button,
  Code,
  Heading,
  Inline,
  Link,
  Lozenge,
  SectionMessage,
  Select,
  Spinner,
  Stack,
  Strong,
  Text,
  Textfield,
  xcss,
} from '@forge/react';
import { invoke } from '@forge/bridge';

/**
 * Blast Radius admin page (Jira settings > Apps). Shows which install this is,
 * the connection code for Bitbucket, the digest space picker and a "build
 * now" button, and goal details (synced automatically from Teamwork Graph
 * when an admin opens this page).
 */

const selectWidth = xcss({ width: '320px' });

const when = (iso) => {
  if (!iso) return '';
  const d = new Date(iso);
  return Number.isNaN(d.getTime()) ? '' : d.toLocaleString(undefined, { dateStyle: 'medium', timeStyle: 'short' });
};

const safeInvoke = (name, payload) =>
  invoke(name, payload).catch((e) => ({ error: (e && e.message) || 'Something went wrong. Reload the page to try again.' }));

const ErrorNote = ({ children, title }) => (
  <SectionMessage appearance="warning" title={title}>
    <Text>{children}</Text>
  </SectionMessage>
);

const EnvironmentBanner = ({ overview }) => {
  if (!overview || overview.error) return null;
  if (overview.environment === 'PRODUCTION') {
    return (
      <Inline space="space.100" alignBlock="center">
        <Lozenge appearance="success">Production install</Lozenge>
        <Text>This is the install to connect to Bitbucket and to demo.</Text>
      </Inline>
    );
  }
  return (
    <SectionMessage appearance="information" title={`${overview.environmentLabel} install (for testing)`}>
      <Text>
        This is the {overview.environmentLabel.toLowerCase()} copy of Blast Radius. It writes its digest to "
        {overview.digestTitle}" so it never overwrites the production digest. Its connection code only works with the{' '}
        {overview.environmentLabel.toLowerCase()} Bitbucket app.
      </Text>
    </SectionMessage>
  );
};

const ConnectionSection = () => {
  const [conn, setConn] = useState(null);
  const load = (rotate) => {
    setConn(null);
    safeInvoke('getConnectionCode', { rotate }).then(setConn);
  };
  useEffect(() => load(false), []);
  return (
    <Stack space="space.100">
      <Heading size="medium">Connect Bitbucket</Heading>
      <Text>
        Copy this code, then in Bitbucket open Workspace settings → Forge apps → Blast Radius and paste it. It lets the
        pull request panel show linked Jira work, past incidents, Confluence docs, goals and suggested reviewers.
      </Text>
      {!conn ? (
        <Spinner label="Creating connection code" />
      ) : conn.error ? (
        <ErrorNote title="No connection code">{conn.error}</ErrorNote>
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
    </Stack>
  );
};

const DigestSection = ({ overview }) => {
  const [spaces, setSpaces] = useState(null);
  const [choice, setChoice] = useState(null);
  const [saving, setSaving] = useState(false);
  const [saveMsg, setSaveMsg] = useState(null);
  const [digest, setDigest] = useState(null);
  const [busy, setBusy] = useState(false);

  const loadSpaces = () => {
    setSpaces(null);
    safeInvoke('listSpaces').then((r) => {
      setSpaces(r);
      if (r && r.current) setChoice({ label: r.current.key, value: r.current.key });
    });
  };
  useEffect(loadSpaces, []);

  const options = spaces && spaces.spaces ? spaces.spaces.map((s) => ({ label: `${s.name} (${s.key})`, value: s.key })) : [];
  const selected = choice ? options.find((o) => o.value === choice.value) || choice : null;

  const save = () => {
    if (!choice) return;
    setSaving(true);
    setSaveMsg(null);
    safeInvoke('saveDigestSpace', { key: choice.value })
      .then((r) => {
        setSaveMsg(r.ok ? { ok: true, text: `Digest space set to ${r.name || r.current.key}.` } : { ok: false, text: r.message || r.error });
        if (r.ok) loadSpaces();
      })
      .finally(() => setSaving(false));
  };

  const build = () => {
    setBusy(true);
    setDigest(null);
    safeInvoke('runDigestNow')
      .then(setDigest)
      .finally(() => setBusy(false));
  };

  return (
    <Stack space="space.100">
      <Heading size="medium">Weekly risk digest</Heading>
      <Text>
        Every week Blast Radius writes "{overview && overview.digestTitle ? overview.digestTitle : 'Blast Radius weekly risk digest'}"
        to a Confluence space. Pick the space, or build the digest now to see this week so far.
      </Text>
      {!spaces ? (
        <Spinner label="Loading Confluence spaces" />
      ) : spaces.error ? (
        <ErrorNote title="Confluence spaces unavailable">{spaces.error}</ErrorNote>
      ) : (
        <Stack space="space.100">
          {!spaces.currentExists && (
            <SectionMessage appearance="warning" title={`Space "${spaces.current.key}" not found`}>
              <Text>
                The digest is set to space {spaces.current.key} ({spaces.current.source}), which doesn't exist or isn't
                visible to Blast Radius. Pick another space below.
              </Text>
            </SectionMessage>
          )}
          {options.length ? (
            <Inline space="space.100" alignBlock="center">
              <Box xcss={selectWidth}>
                <Select options={options} value={selected} onChange={(o) => setChoice(o)} placeholder="Choose a space" />
              </Box>
              <Button onClick={save} isDisabled={saving || !choice || (spaces.current && choice.value === spaces.current.key)}>
                {saving ? 'Saving…' : 'Save space'}
              </Button>
            </Inline>
          ) : (
            <Text>No Confluence spaces are visible to Blast Radius yet. Create a space, then reload this page.</Text>
          )}
          <Text>
            Current space: {spaces.current.key} · from {spaces.current.source}
          </Text>
        </Stack>
      )}
      {saveMsg && (
        <SectionMessage appearance={saveMsg.ok ? 'success' : 'warning'}>
          <Text>{saveMsg.text}</Text>
        </SectionMessage>
      )}
      <Inline>
        <Button onClick={build} isDisabled={busy}>
          {busy ? 'Building…' : 'Build digest now'}
        </Button>
      </Inline>
      {digest &&
        (digest.ok === false || digest.error ? (
          <SectionMessage appearance="warning" title="Digest not written">
            <Text>{digest.message || digest.error}</Text>
          </SectionMessage>
        ) : (
          <SectionMessage appearance="success">
            <Text>
              Updated <Link href={digest.url} openNewTab>{digest.title || 'the digest page'}</Link> in {digest.spaceKey}:{' '}
              {digest.stats.prs} pull request(s), {digest.stats.high} high risk.
            </Text>
          </SectionMessage>
        ))}
    </Stack>
  );
};

const GoalsSection = () => {
  const [view, setView] = useState(null);
  const [syncing, setSyncing] = useState(true);
  const [lastResult, setLastResult] = useState(null);

  const sync = (auto) => {
    setSyncing(true);
    safeInvoke('syncGoals', { auto })
      .then((r) => {
        setView(r);
        if (r && r.result) setLastResult(r.result);
      })
      .finally(() => setSyncing(false));
  };
  // Teamwork Graph needs a signed-in user, so goal details sync automatically when an admin opens this page.
  useEffect(() => sync(true), []);

  const last = view && view.lastSync;
  const goals = (view && view.goals) || [];

  return (
    <Stack space="space.100">
      <Heading size="medium">Goals</Heading>
      <Text>
        Pull requests show the Atlassian goal their Jira work (or its epic) is linked to in the Goals field. Goal names,
        status and target dates sync from Teamwork Graph automatically when you open this page.
      </Text>
      {!view ? (
        <Spinner label="Syncing goal details" />
      ) : view.error ? (
        <ErrorNote title="Goals unavailable">{view.error}</ErrorNote>
      ) : (
        <Stack space="space.100">
          <Inline space="space.100" alignBlock="center">
            {syncing ? <Spinner size="small" label="Syncing" /> : null}
            <Text>
              {last
                ? last.failed || (last.saved === 0 && last.errors && last.errors.length)
                  ? `Last sync ${when(last.at)} could not read goal details from Teamwork Graph.`
                  : `Last synced ${when(last.at)}${last.auto ? ' (automatic)' : ''}: ${last.saved} goal(s) found.`
                : view.linkedCount
                  ? 'Goal details have not been synced yet.'
                  : 'No sync needed yet.'}{' '}
              {view.linkedCount ? `${view.linkedCount} goal(s) linked from analyzed pull requests${view.missingDetails ? `, ${view.missingDetails} still without details` : ''}.` : ''}
            </Text>
          </Inline>
          {goals.length ? (
            <Stack space="space.050">
              {goals.map((g) => (
                <Text key={g.uuid}>
                  {g.url ? (
                    <Link href={g.url} openNewTab>
                      {g.name}
                    </Link>
                  ) : (
                    g.name
                  )}{' '}
                  {g.status ? <Lozenge>{g.status}</Lozenge> : null}
                  {g.targetDate ? ` · target ${g.targetDate}` : ''} · from {g.source === 'teamwork-graph' ? 'Teamwork Graph' : g.source}
                  {g.syncedAt ? ` · ${when(g.syncedAt)}` : ''}
                </Text>
              ))}
            </Stack>
          ) : view.linkedCount ? null : (
            <SectionMessage appearance="information" title="No goals linked yet">
              <Text>
                When a pull request's Jira work item (or its epic) has an Atlassian goal in its Goals field, the goal shows
                up here and on the pull request panel after the pull request is opened in Bitbucket.
              </Text>
            </SectionMessage>
          )}
          {lastResult && lastResult.errors && lastResult.errors.length ? (
            <SectionMessage appearance="warning" title="Teamwork Graph didn't return goal details">
              <Text>
                {lastResult.errors[0]} Goal links still show on pull requests; names and status appear once Teamwork Graph
                answers, or after an import with scripts/import-goal-details.sh.
              </Text>
            </SectionMessage>
          ) : null}
          <Inline>
            <Button onClick={() => sync(false)} isDisabled={syncing}>
              {syncing ? 'Syncing…' : 'Sync goal details now'}
            </Button>
          </Inline>
        </Stack>
      )}
    </Stack>
  );
};


const RISK_LOZENGE = { high: 'removed', medium: 'moved', low: 'success' };

const HealthSection = () => {
  const [data, setData] = useState(null);
  const load = () => {
    setData(null);
    safeInvoke('getCommandCenter').then(setData);
  };
  useEffect(load, []);
  const h = data && data.health;
  return (
    <Stack space="space.100">
      <Inline space="space.100" alignBlock="center">
        <Heading size="medium">Health & diagnostics</Heading>
        <Button appearance="subtle" onClick={load}>
          Refresh
        </Button>
      </Inline>
      {!data ? (
        <Spinner label="Loading diagnostics" />
      ) : data.error ? (
        <ErrorNote title="Diagnostics unavailable">{data.error}</ErrorNote>
      ) : (
        <Stack space="space.100">
          <Inline space="space.200" shouldWrap>
            <Text>
              <Strong>Analyzed PRs cached:</Strong> {h.analyzedPrs}
            </Text>
            <Text>
              <Lozenge appearance="removed">High {h.high}</Lozenge> <Lozenge appearance="moved">Medium {h.medium}</Lozenge>{' '}
              <Lozenge appearance="success">Low {h.low}</Lozenge>
            </Text>
            <Text>
              <Strong>Open:</Strong> {h.openPrs} · <Strong>Blocked:</Strong> {h.blockedPrs}
            </Text>
          </Inline>
          <Text>
            <Strong>Last analysis:</Strong> {h.lastAnalyzedAt ? when(h.lastAnalyzedAt) : 'none yet'} ·{' '}
            <Strong>Digest space:</Strong> {data.digestSpace.key} ({data.digestSpace.source}){' '}
            {data.digestSpaceExists === false ? <Lozenge appearance="moved">not found</Lozenge> : null}
            {data.digestSpaceExists === true ? <Lozenge appearance="success">ready</Lozenge> : null}
          </Text>
          <Text>Analyses are kept for {data.retentionDays} days. Bitbucket connection status is shown in Bitbucket workspace settings → Forge apps → Blast Radius.</Text>
        </Stack>
      )}
    </Stack>
  );
};

const RecentPrsSection = () => {
  const [data, setData] = useState(null);
  useEffect(() => {
    safeInvoke('getCommandCenter').then(setData);
  }, []);
  const rows = (data && data.rows) || [];
  return (
    <Stack space="space.100">
      <Heading size="medium">Recent pull request risk</Heading>
      {!data ? (
        <Spinner label="Loading pull requests" />
      ) : data.error ? (
        <ErrorNote title="Pull requests unavailable">{data.error}</ErrorNote>
      ) : !rows.length ? (
        <Text>No pull requests have been analyzed yet. Open a pull request in Bitbucket with Blast Radius installed.</Text>
      ) : (
        <Stack space="space.075">
          {rows.map((r) => (
            <Inline key={r.url || r.title} space="space.100" alignBlock="center" shouldWrap>
              <Lozenge appearance={RISK_LOZENGE[r.riskLevel] || 'default'}>{String(r.riskLevel).toUpperCase()}</Lozenge>
              {r.url ? (
                <Link href={r.url} openNewTab>
                  {r.prId ? `PR #${r.prId}: ` : ''}
                  {r.title}
                </Link>
              ) : (
                <Text>{r.title}</Text>
              )}
              <Lozenge>{r.state}</Lozenge>
              <Text>
                {r.jiraKeys.length ? `Jira: ${r.jiraKeys.join(', ')} · ` : ''}
                Incidents: {r.incidents} · Blockers: {r.blockers}
                {r.goals.length ? ` · Goals: ${r.goals.join('; ')}` : ''}
                {r.analyzedAt ? ` · ${when(r.analyzedAt)}` : ''}
              </Text>
            </Inline>
          ))}
        </Stack>
      )}
    </Stack>
  );
};

const RiskPolicySection = () => {
  const [policy, setPolicy] = useState(null);
  const [patterns, setPatterns] = useState('');
  const [threshold, setThreshold] = useState('');
  const [msg, setMsg] = useState(null);
  const [busy, setBusy] = useState(false);

  const apply = (p) => {
    setPolicy(p);
    if (p && !p.error) {
      setPatterns((p.sensitivePatterns || []).join(', '));
      setThreshold(String(p.fileThreshold));
    }
  };
  useEffect(() => {
    safeInvoke('getRiskPolicy').then(apply);
  }, []);

  const save = () => {
    setBusy(true);
    setMsg(null);
    safeInvoke('saveRiskPolicy', { sensitivePatterns: patterns, fileThreshold: Number(threshold) })
      .then((r) => {
        setMsg({ ok: Boolean(r.ok), text: r.message || r.error || 'Could not save the risk policy.' });
        if (r.ok) apply(r);
      })
      .finally(() => setBusy(false));
  };
  const reset = () => {
    setBusy(true);
    setMsg(null);
    safeInvoke('resetRiskPolicy')
      .then((r) => {
        setMsg({ ok: Boolean(r.ok), text: r.message || r.error || 'Could not reset the risk policy.' });
        if (r.ok) apply(r);
      })
      .finally(() => setBusy(false));
  };

  return (
    <Stack space="space.100">
      <Inline space="space.100" alignBlock="center">
        <Heading size="medium">Risk policy</Heading>
        {policy && !policy.error ? (
          <Lozenge appearance={policy.custom ? 'inprogress' : 'default'}>{policy.custom ? 'Custom' : 'Defaults'}</Lozenge>
        ) : null}
      </Inline>
      <Text>
        Choose which changed paths count as sensitive (comma-separated, matched anywhere in the path) and how many changed
        files count as a wide change. Changes apply the next time a pull request is analyzed.
      </Text>
      {!policy ? (
        <Spinner label="Loading risk policy" />
      ) : policy.error ? (
        <ErrorNote title="Risk policy unavailable">{policy.error}</ErrorNote>
      ) : (
        <Stack space="space.100">
          <Text>
            <Strong>Sensitive path patterns</Strong>
          </Text>
          <Textfield value={patterns} onChange={(e) => setPatterns(e.target.value)} placeholder="payments, auth, billing" />
          <Text>
            <Strong>Wide-change threshold (files)</Strong>
          </Text>
          <Box xcss={selectWidth}>
            <Textfield type="number" value={threshold} onChange={(e) => setThreshold(e.target.value)} />
          </Box>
          {policy.updatedAt ? <Text>Last updated {when(policy.updatedAt)}</Text> : null}
          <Inline space="space.100">
            <Button appearance="primary" onClick={save} isDisabled={busy}>
              Save policy
            </Button>
            <Button onClick={reset} isDisabled={busy}>
              Reset to defaults
            </Button>
          </Inline>
        </Stack>
      )}
      {msg ? (
        <SectionMessage appearance={msg.ok ? 'success' : 'warning'}>
          <Text>{msg.text}</Text>
        </SectionMessage>
      ) : null}
    </Stack>
  );
};

const App = () => {
  const [overview, setOverview] = useState(null);
  useEffect(() => {
    safeInvoke('getOverview').then(setOverview);
  }, []);
  return (
    <Stack space="space.300">
      <EnvironmentBanner overview={overview} />
      <Heading size="large">Blast Radius Command Center</Heading>
      <HealthSection />
      <RecentPrsSection />
      <ConnectionSection />
      <DigestSection overview={overview} />
      <GoalsSection />
      <RiskPolicySection />
    </Stack>
  );
};

ForgeReconciler.render(
  <React.StrictMode>
    <App />
  </React.StrictMode>
);
