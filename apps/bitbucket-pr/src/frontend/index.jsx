import React, { useEffect, useState } from 'react';
import ForgeReconciler, {
  Button,
  CodeBlock,
  Heading,
  Inline,
  Link,
  Lozenge,
  SectionMessage,
  Spinner,
  Stack,
  Strong,
  Tag,
  TagGroup,
  Text,
} from '@forge/react';
import { invoke } from '@forge/bridge';
import { goalStatusAppearance, goalVia } from '../lib/goalsView';

const RISK_APPEARANCE = { high: 'removed', medium: 'moved', low: 'success' };

const Section = ({ title, children }) => (
  <Stack space="space.075">
    <Heading size="xsmall">{title}</Heading>
    {children}
  </Stack>
);

const Empty = ({ children }) => <Text>{children}</Text>;

const IssueLine = ({ issue, extra }) => (
  <Text>
    <Link href={issue.url} openNewTab>
      {issue.key}
    </Link>{' '}
    {issue.summary} <Lozenge appearance={issue.status === 'Done' ? 'success' : 'default'}>{issue.status}</Lozenge>
    {extra ? ` (${extra})` : ''}
  </Text>
);

/**
 * Blast Radius overview panel: linked Jira work, related past incidents,
 * Confluence decisions, the Atlassian goals the work moves (with a drafted
 * goal update), suggested reviewers, and a risk level with reasons.
 */
const App = () => {
  const [result, setResult] = useState(null);
  const [showBrief, setShowBrief] = useState(false);

  const load = () => {
    setResult(null);
    invoke('getPullRequestSummary')
      .then((r) => setResult(r || { error: 'No response from Blast Radius.' }))
      .catch((error) => setResult({ error: error.message || String(error) }));
  };
  useEffect(load, []);

  if (!result) {
    return (
      <Inline space="space.100" alignBlock="center">
        <Spinner label="Analyzing this pull request" />
        <Text>Checking Jira work, past incidents, Confluence decisions, and goals…</Text>
      </Inline>
    );
  }

  if (result.error) {
    return (
      <SectionMessage
        appearance="warning"
        title="Blast Radius could not analyze this pull request"
        actions={[<Button key="retry" onClick={load}>Try again</Button>]}
      >
        <Text>
          {result.error === 'Missing pull request context.'
            ? 'Open this panel from a pull request page.'
            : `Bitbucket did not return the pull request details (${result.error}). This is usually temporary.`}
        </Text>
      </SectionMessage>
    );
  }

  const { summary, impact, impactError, risk, reviewers = [], authorOnly, connected, reconnect, environment, riskBreakdown, reviewBrief } = result;
  const nonProd = environment && environment !== 'PRODUCTION';
  const added = summary.files.reduce((sum, f) => sum + f.linesAdded, 0);
  const removed = summary.files.reduce((sum, f) => sum + f.linesRemoved, 0);
  const linked = impact ? impact.linkedIssues : [];
  const relatedWork = impact ? impact.relatedWork || [] : [];
  const incidents = impact ? impact.relatedIncidents : [];
  const decisions = impact ? impact.confluenceDecisions : [];
  const goals = impact ? impact.goals || [] : [];
  const reviewerNotes = impact ? impact.reviewerNotes || null : null;
  const ownerDocs = (reviewerNotes && reviewerNotes.ownerDocs) || [];
  const settingsUrl = summary.url ? `${summary.url.split('/').slice(0, 4).join('/')}/workspace/settings` : null;

  return (
    <Stack space="space.200">
      {nonProd && (
        <Text>
          <Lozenge appearance="new">{environment.toLowerCase()} build</Lozenge> This is the {environment.toLowerCase()}{' '}
          install of Blast Radius, linked to its own Jira install.
        </Text>
      )}
      <SectionMessage
        appearance={risk.level === 'high' ? 'error' : risk.level === 'medium' ? 'warning' : 'success'}
        title={`Risk: ${risk.level.toUpperCase()}`}
      >
        <Stack space="space.050">
          {risk.reasons.map((reason) => (
            <Text key={reason}>• {reason}</Text>
          ))}
          <Text>Based on {risk.source}.</Text>
        </Stack>
      </SectionMessage>

      {riskBreakdown && (
        <Section title={`Risk score breakdown: ${riskBreakdown.score}/100`}>
          {riskBreakdown.factors.length ? (
            riskBreakdown.factors.map((f) => (
              <Text key={f.label}>
                <Strong>+${f.points}</Strong> {f.label}
                {f.informational ? ' · review note' : ''}
              </Text>
            ))
          ) : (
            <Empty>No risk factors found.</Empty>
          )}
          <Text>
            Total <Strong>{riskBreakdown.score}/100</Strong>
            {riskBreakdown.capped ? ' (capped at 100)' : ''} · {riskBreakdown.thresholds}. The badge above uses the same
            signals.
          </Text>
        </Section>
      )}

      {!impact && (
        <Text>
          {connected ? (
            <Lozenge appearance="moved">{reconnect ? 'Reconnect Jira' : 'Jira unavailable'}</Lozenge>
          ) : (
            <Lozenge appearance="new">Tip</Lozenge>
          )}{' '}
          {connected ? impactError : 'Connect Jira for incident and decision context'}
          {settingsUrl ? (
            <>
              {' '}
              (<Link href={settingsUrl} openNewTab>workspace settings → Forge apps → Blast Radius</Link>).
            </>
          ) : (
            '.'
          )}
        </Text>
      )}

      <Text>
        <Strong>Branch:</Strong> {summary.sourceBranch} → {summary.destinationBranch} · {summary.files.length}{summary.filesTruncated ? '+' : ''} file(s)
        changed (+{added} / -{removed}) across {summary.commits.length} commit(s)
      </Text>

      <Section title="Linked Jira work">
        {linked.length ? (
          linked.map((issue) => <IssueLine key={issue.key} issue={issue} extra={issue.type} />)
        ) : summary.jiraKeys.length ? (
          <TagGroup>
            {summary.jiraKeys.map((key) => (
              <Tag key={key} text={key} color="blueLight" />
            ))}
          </TagGroup>
        ) : (
          <Empty>No Jira key found in the title, branch, or commits.</Empty>
        )}
        {relatedWork.map((issue) => (
          <IssueLine key={issue.key} issue={issue} extra={`${issue.via} ${issue.relation} this`} />
        ))}
      </Section>

      {impact && (
        <Section title="Related past incidents">
          {incidents.length ? (
            incidents.map((issue) => <IssueLine key={issue.key} issue={issue} extra={issue.matchedBy} />)
          ) : (
            <Empty>No past incidents found for these files or work items.</Empty>
          )}
        </Section>
      )}

      {impact && (
        <Section title="Decisions to read (Confluence)">
          {decisions.length ? (
            decisions.map((page) => (
              <Text key={page.id}>
                <Link href={page.url} openNewTab>
                  {page.title}
                </Link>
                {page.space ? ` · ${page.space}` : ''}
              </Text>
            ))
          ) : (
            <Empty>No related Confluence pages found.</Empty>
          )}
        </Section>
      )}

      {impact && (
        <Section title="Goals this PR moves">
          {goals.length ? (
            goals.map((goal) => (
              <Stack key={goal.uuid} space="space.050">
                <Text>
                  {goal.url ? (
                    <Link href={goal.url} openNewTab>
                      {goal.name}
                    </Link>
                  ) : (
                    goal.name
                  )}{' '}
                  {goal.status ? <Lozenge appearance={goalStatusAppearance(goal.status)}>{goal.status}</Lozenge> : null}
                  {goal.targetDate ? ` · target ${goal.targetDate}` : ''} · via {goalVia(goal)}
                </Text>
                {goal.draftUpdate && (
                  <Stack space="space.050">
                    <Text>
                      <Strong>Draft goal update</Strong> (from {goal.draftUpdate.prs} linked PR
                      {goal.draftUpdate.prs === 1 ? '' : 's'}; copy it into the goal's Write update box, nothing is posted
                      for you)
                    </Text>
                    <CodeBlock language="text" text={goal.draftUpdate.text} shouldWrapLongLines />
                  </Stack>
                )}
              </Stack>
            ))
          ) : (
            <Empty>
              No Atlassian goal is linked to this work. Add one in the Goals field on the Jira work item or its epic.
            </Empty>
          )}
        </Section>
      )}

      <Section title="Suggested reviewers">
        {reviewers.length ? (
          reviewers.map((r) => (
            <Text key={r.accountId || r.name}>
              <Strong>{r.name}</Strong> · {r.reason}
            </Text>
          ))
        ) : authorOnly || (reviewerNotes && reviewerNotes.authorExcluded) ? (
          <Text>
            Only <Strong>{summary.author}</Strong> (the author) has history here
            {reviewerNotes && reviewerNotes.author && reviewerNotes.author.reason
              ? `: ${reviewerNotes.author.reason.charAt(0).toLowerCase()}${reviewerNotes.author.reason.slice(1)}`
              : ''}
            . Nobody else fixed the related incidents, owns the related docs, or owns this code, so there is no second
            reviewer to suggest. Consider adding a second owner to CODEOWNERS.
          </Text>
        ) : (
          <Empty>No CODEOWNERS rules{impact ? ', incident fixers, or doc owners' : ''} matched this change.</Empty>
        )}
        {!reviewers.length &&
          ownerDocs.map((d) => (
            <Text key={d.url || d.title}>
              For a second pair of eyes, ask an owner listed in{' '}
              {d.url ? (
                <Link href={d.url} openNewTab>
                  {d.title}
                </Link>
              ) : (
                d.title
              )}
              .
            </Text>
          ))}
        <Text>Suggestions only: Blast Radius never adds reviewers to the pull request.</Text>
      </Section>

      {reviewBrief && (
        <Section title="Copyable review summary">
          <Inline>
            <Button onClick={() => setShowBrief((v) => !v)}>
              {showBrief ? 'Hide review summary' : 'Show copyable review summary'}
            </Button>
          </Inline>
          {showBrief && (
            <Stack space="space.050">
              <Text>Select the text below and copy it into a pull request comment. Nothing is posted for you.</Text>
              <CodeBlock language="markdown" text={reviewBrief} shouldWrapLongLines />
            </Stack>
          )}
        </Section>
      )}
    </Stack>
  );
};

ForgeReconciler.render(
  <React.StrictMode>
    <App />
  </React.StrictMode>
);
