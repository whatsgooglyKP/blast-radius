#!/usr/bin/env bash
# Seeds blast-radius-demo with the sample service and opens the PAY-142 demo PR.
# Needs BB_EMAIL and BB_TOKEN (an Atlassian API token WITH Bitbucket scopes:
# read:repository, write:repository, read:pullrequest, write:pullrequest) in the env.
# Never echoes the token.
set -euo pipefail
: "${BB_EMAIL:?}"; : "${BB_TOKEN:?}"
HERE="$(cd "$(dirname "$0")" && pwd)"
WORK="$(mktemp -d)"
NETRC="$WORK/.netrc"; umask 077
printf 'machine bitbucket.org login %s password %s\nmachine api.bitbucket.org login %s password %s\n' "$BB_EMAIL" "$BB_TOKEN" "$BB_EMAIL" "$BB_TOKEN" > "$NETRC"
export GIT_TERMINAL_PROMPT=0
# Git reads credentials from netrc through curl when HOME points at it.
HOME="$WORK" git clone -q https://bitbucket.org/blast-radius-kp/blast-radius-demo.git "$WORK/repo"
cd "$WORK/repo"
git config user.name "Kevin Pinard"; git config user.email "$BB_EMAIL"
cp -r "$HERE/base/." .
git add -A && git commit -qm "Add sample checkout and payments service with CODEOWNERS"
HOME="$WORK" git push -q origin main
git checkout -qb feature/PAY-142-save-card-checkout
cp -r "$HERE/feature/." .
git add -A && git commit -qm "PAY-142 add save-card endpoint"
HOME="$WORK" git push -q -u origin feature/PAY-142-save-card-checkout
curl -s --netrc-file "$NETRC" -H 'Content-Type: application/json' \
  -X POST https://api.bitbucket.org/2.0/repositories/blast-radius-kp/blast-radius-demo/pullrequests \
  -d '{"title":"PAY-142: Save card at checkout","description":"Lets customers save a tokenized card at checkout (PAY-142). Adds src/payments/savedCards.js, a POST /cards endpoint, and a saveCard option on POST /checkout.","source":{"branch":{"name":"feature/PAY-142-save-card-checkout"}},"destination":{"branch":{"name":"main"}},"close_source_branch":true}' \
  | python3 -c "import json,sys;d=json.load(sys.stdin);print(d.get('links',{}).get('html',{}).get('href') or d)"
rm -rf "$WORK"
