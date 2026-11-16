# Blast Radius

Blast Radius shows software teams what a Bitbucket pull request actually touches — and who should review it — before it is merged. It traces a change through Jira work, Confluence decisions, related incidents, and the people who own the code, then surfaces a short, trustworthy summary in the PR, in Rovo, and in the editor via MCP.

This is Kevin's entry for [Codegeist 2026](https://codegeist2026.devpost.com/) in the Apps for Software Teams category. It is a two-app Atlassian Forge project designed to compete for the main prize and the Rovo, Teamwork Graph, MCP, and Marketplace bonus prizes.

**Submission deadline:** Tuesday, December 22, 2026, 3:00 PM ET (12:00 PM PT). Target submit-by date is Friday, December 18, 2026.

The full product and technical spec is in [docs/SPEC.md](docs/SPEC.md).

## Planned two-app layout

A single Forge app cannot mix Bitbucket workspace scopes with Jira or Confluence site scopes, so the product is split across two apps that talk over a webtrigger:

- **Context app** — installed on the Jira and Confluence site. Owns Teamwork Graph reads, the Rovo agent, actions and skill, and the MCP server.
- **PR app** — installed on a Bitbucket Cloud team workspace. Owns the pull request overview panel, the merge check, and PR comment posting.

The PR app sends pull request metadata to the Context app and stores the summary it gets back. Forge storage is per installation, so the apps cannot share a key-value store.
