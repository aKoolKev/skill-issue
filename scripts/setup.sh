#!/usr/bin/env bash
# npm run setup: turns a fresh copy of the template into a live app, in one go.
#
#   1. Names the app (package.json, src/lib/title.js)
#   2. Neon: a new project, Neon Auth on, .env filled in
#   3. Creates the tables (npm run db:migrate)
#   4. Netlify: a new site (no Netlify builds), the env variables copied to it
#   5. GitHub: the two deploy secrets, then the first deploy on Actions
#
# Run it from the repo's folder after `gh repo create <name> --template aKoolKev/sveltekit-starter
# --private --clone` and `npm install`. Needs the gh, neon and netlify CLIs signed in (it checks).
# Safe to run again: each step skips what's already done.
#
# Usage: npm run setup -- [name]       (name defaults to the folder's name)
#        NEON_ORG_ID=<id> npm run setup  (only if you have more than one Neon org)

set -euo pipefail
cd "$(dirname "$0")/.."

NAME="${1:-$(basename "$PWD")}"
NETLIFY="npx -y netlify-cli@27"
say() { printf '\n\033[1m%s\033[0m\n' "$*"; }
fail() { printf '\n\033[31m%s\033[0m\n' "$*" >&2; exit 1; }
# Reads one value out of JSON on stdin: json 'x => x.project.id'
json() { node -e "let s='';process.stdin.on('data',d=>s+=d).on('end',()=>{const v=($1)(JSON.parse(s));if(v==null)process.exit(1);console.log(v)})"; }
# The value of KEY in .env, or nothing
envval() { grep -E "^$1=" .env 2>/dev/null | head -1 | cut -d= -f2- || true; }

say "Checking tools"
command -v gh >/dev/null || fail "Install the GitHub CLI: brew install gh"
command -v neon >/dev/null || fail "Install the Neon CLI: brew install neonctl (then: neon login)"
gh auth status >/dev/null 2>&1 || fail "Sign in to GitHub first: gh auth login"
neon me >/dev/null 2>&1 || fail "Sign in to Neon first: neon login"
# Variables already in the environment win over .env, so migrations, the dev server and sign-up
# would use another app's database or auth (e.g. left by sourcing its .env or `launchctl setenv`).
# Stop before touching anything.
LEFTOVER=""
for KEY in DATABASE_URL NEON_AUTH_BASE_URL NEON_AUTH_COOKIE_SECRET; do
	if [ -n "$(printenv "$KEY")" ] || [ -n "$(launchctl getenv "$KEY" 2>/dev/null)" ]; then
		LEFTOVER="$LEFTOVER $KEY"
	fi
done
[ -z "$LEFTOVER" ] || fail "Already set in your shell:$LEFTOVER
They'd be used instead of this app's .env (likely another app's values). Clear them, open a
new terminal, and run setup again:
  unset$LEFTOVER; for k in$LEFTOVER; do launchctl unsetenv \$k; done"
$NETLIFY status >/dev/null 2>&1 || true
[ -f "$HOME/Library/Preferences/netlify/config.json" ] || [ -n "${NETLIFY_AUTH_TOKEN:-}" ] ||
	fail "Sign in to Netlify first: npx netlify-cli login"
[ -d node_modules ] || npm install

# ── 1. Name ────────────────────────────────────────────────────────────────────────────────
say "1/5 Naming the app: $NAME"
TITLE="$(node -e "console.log(process.argv[1].split(/[-_ ]+/).map(w=>w[0].toUpperCase()+w.slice(1)).join(' '))" "$NAME")"
node -e "
const fs=require('fs');
const p=JSON.parse(fs.readFileSync('package.json'));p.name=process.argv[1];
fs.writeFileSync('package.json',JSON.stringify(p,null,'\t')+'\n');
const t='src/lib/title.js';fs.writeFileSync(t,fs.readFileSync(t,'utf8').replace(\"APP_NAME = 'My App'\",\"APP_NAME = '\"+process.argv[2]+\"'\"));
" "$NAME" "$TITLE"

# ── 2. Neon ────────────────────────────────────────────────────────────────────────────────
say "2/5 Neon: database and sign-in"
[ -f .env ] || cp .env.example .env
if [ -n "$(envval DATABASE_URL)" ] && [ -n "$(envval NEON_AUTH_BASE_URL)" ]; then
	echo "Already set in .env; skipping."
	PROJECT_ID="$(envval NEON_PROJECT_ID)"
else
	# Pick the org up front: otherwise neon asks for it in a prompt that $(...) hides
	ORG_ID="${NEON_ORG_ID:-}"
	if [ -z "$ORG_ID" ]; then
		ORGS="$(neon orgs list -o json)"
		[ "$(echo "$ORGS" | json 'x => x.length')" = 1 ] ||
			fail "More than one Neon org. Pick one: NEON_ORG_ID=<id> npm run setup
$(echo "$ORGS" | json 'x => x.map(o => "  " + o.id + "  " + o.name).join("\n")')"
		ORG_ID="$(echo "$ORGS" | json 'x => x[0].id')"
	fi
	# Reuse a project with this name (from a run that stopped part way), else make one
	PROJECT_ID="$(neon projects list --org-id "$ORG_ID" -o json |
		json "x => (x.projects ?? x).find(p => p.name === '$NAME')?.id ?? ''")"
	if [ -n "$PROJECT_ID" ]; then
		echo "Using the existing Neon project named $NAME"
	else
		PROJECT_ID="$(neon projects create --name "$NAME" --org-id "$ORG_ID" -o json |
			json 'x => x.project.id')"
	fi
	BRANCH_ID="$(neon branches list --project-id "$PROJECT_ID" -o json |
		json 'x => (x.find(b => b.default) ?? x[0]).id')"
	echo "Project $PROJECT_ID, branch $BRANCH_ID"
	neon neon-auth enable --project-id "$PROJECT_ID" --branch "$BRANCH_ID" >/dev/null
	neon env pull --project-id "$PROJECT_ID" --branch "$BRANCH_ID" --file .env \
		-e DATABASE_URL,NEON_AUTH_BASE_URL >/dev/null
	# Kept so later runs (and you) know which Neon project this app uses
	grep -q '^NEON_PROJECT_ID=' .env || printf '\n# Which Neon project this is (scripts/setup.sh)\nNEON_PROJECT_ID=%s\n' "$PROJECT_ID" >> .env
fi
if [ -z "$(envval NEON_AUTH_COOKIE_SECRET)" ]; then
	SECRET="$(openssl rand -base64 32)"
	node -e "
const fs=require('fs');let s=fs.readFileSync('.env','utf8');
s=/^NEON_AUTH_COOKIE_SECRET=/m.test(s)?s.replace(/^NEON_AUTH_COOKIE_SECRET=.*$/m,'NEON_AUTH_COOKIE_SECRET='+process.argv[1]):s+'\nNEON_AUTH_COOKIE_SECRET='+process.argv[1]+'\n';
fs.writeFileSync('.env',s)" "$SECRET"
fi
[ -n "$(envval DATABASE_URL)" ] || fail "DATABASE_URL didn't land in .env. Fill it in from the Neon console, then run this again."
[ -n "$(envval NEON_AUTH_BASE_URL)" ] || fail "NEON_AUTH_BASE_URL didn't land in .env. Copy it from the Neon console's Auth page, then run this again."

# ── 3. Tables ──────────────────────────────────────────────────────────────────────────────
say "3/5 Creating the tables"
npm run db:migrate

# ── 4. Netlify ─────────────────────────────────────────────────────────────────────────────
say "4/5 Netlify: the site"
if [ -f .netlify/state.json ]; then
	echo "Already linked; skipping."
else
	ACCOUNT="$($NETLIFY api listAccountsForUser | json 'x => x[0].slug')"
	# Netlify names are global: if this one's taken, add a short suffix
	$NETLIFY sites:create --name "$NAME" --account-slug "$ACCOUNT" ||
		$NETLIFY sites:create --name "$NAME-$(openssl rand -hex 2)" --account-slug "$ACCOUNT"
fi
SITE_ID="$(json 'x => x.siteId' < .netlify/state.json)"
SITE_URL="$($NETLIFY api getSite --data "{\"site_id\":\"$SITE_ID\"}" | json 'x => x.ssl_url || x.url')"
for KEY in DATABASE_URL NEON_AUTH_BASE_URL NEON_AUTH_COOKIE_SECRET; do
	$NETLIFY env:set "$KEY" "$(envval "$KEY")" --force >/dev/null
	echo "Set $KEY on Netlify"
done
# Sign-in redirects only go to trusted domains
if [ -n "${PROJECT_ID:-}" ]; then
	neon neon-auth domain add "$SITE_URL" --project-id "$PROJECT_ID" >/dev/null 2>&1 || true
fi

# ── 5. GitHub ──────────────────────────────────────────────────────────────────────────────
say "5/5 GitHub: deploy secrets and the first deploy"
# The Netlify token: from the environment, the CLI's config file, or (newer CLIs move it there)
# the macOS keychain. macOS may ask to allow access.
NCONF="$HOME/Library/Preferences/netlify/config.json"
TOKEN="${NETLIFY_AUTH_TOKEN:-$(json 'x => Object.values(x.users)[0].auth.token' < "$NCONF" 2>/dev/null || true)}"
if [ -z "$TOKEN" ]; then
	NUSER="$(json 'x => x.userId' < "$NCONF" 2>/dev/null || true)"
	TOKEN="$(security find-generic-password -s netlify-cli -a "$NUSER" -w 2>/dev/null || true)"
fi
[ -n "$TOKEN" ] || fail "Couldn't find your Netlify token. Run setup again with it set:
  NETLIFY_AUTH_TOKEN=<token> npm run setup   (make one at app.netlify.com/user/applications)"
gh secret set NETLIFY_AUTH_TOKEN --body "$TOKEN"
gh secret set NETLIFY_SITE_ID --body "$SITE_ID"
if ! git diff --quiet -- package.json src/lib/title.js; then
	git add package.json src/lib/title.js
	git commit -q -m "Name the app $TITLE"
	git push -q
fi
gh workflow run deploy.yml >/dev/null && echo "Deploy started: gh run watch"

say "Done: $TITLE"
echo "Live (in a minute or two): $SITE_URL"
echo "Run it here:               npm run dev"
echo "Next: describe the first features, then check docs/RECIPES.md for ones already built."
