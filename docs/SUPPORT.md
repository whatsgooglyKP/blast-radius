# Blast Radius support (draft)

- Email: KP@kevinpinard.studio
- Response time: within 2 business days (ET).
- Include: Jira site URL, Bitbucket workspace, PR link, and a screenshot of the
  Blast Radius panel or merge check message.

## Common fixes
- **Panel says "Connect Jira for incident and decision context":** in Jira open
  Settings → Apps → Blast Radius, copy the connection code, and paste it in Bitbucket
  Workspace settings → Forge apps → Blast Radius.
- **"The Jira link stopped working":** the code was rotated or the Jira app was
  reinstalled. Copy a fresh code from Jira and paste it again.
- **Merge check not showing:** a workspace admin must enable Custom merge checks
  (Workspace settings → Workflow → Custom merge checks), then add "Blast Radius
  review" in the repository's Custom merge checks (Not required).
