#!/usr/bin/env bash
# Imports goal details (name, status, target date, link) into the Blast Radius
# goal directory through the authenticated `sync-goal-details` webtrigger.
#
# Use this when the admin page's Teamwork Graph sync isn't available, e.g. if
# you already read goals with the Goals GraphQL API (API token with
# read:goal:goals) outside Forge.
#
#   BLAST_RADIUS_GOALS_URL=<sync-goal-details webtrigger URL> \
#   BLAST_RADIUS_SECRET=<connection secret> \
#   scripts/import-goal-details.sh goals.json
#
# goals.json: { "goals": [ { "id": "ari:cloud:townsquare:<site>:goal/<uuid>",
#   "key": "ABC-27", "name": "...", "status": "on_track",
#   "targetDate": "December 2026", "url": "https://home.atlassian.com/..." } ] }
# status and targetDate also accept the Goals API shapes ({ value }, { label, dateRange }).
set -euo pipefail
file="${1:?usage: import-goal-details.sh goals.json}"
: "${BLAST_RADIUS_GOALS_URL:?set BLAST_RADIUS_GOALS_URL}"
: "${BLAST_RADIUS_SECRET:?set BLAST_RADIUS_SECRET}"
curl -sS -X POST "$BLAST_RADIUS_GOALS_URL" \
  -H 'Content-Type: application/json' \
  -H "x-blast-radius-secret: $BLAST_RADIUS_SECRET" \
  --data @"$file"
echo
