#!/usr/bin/env bash
# App Store screenshots with made-up demo data. Needs, already running:
#   1. emulators:  (cd scripts/screenshots && cp ../../firestore.rules ../../firestore.indexes.json . &&
#                   npx firebase-tools emulators:start --only firestore,auth --project demo-interski --config firebase.json)
#                  (Java 21+: JAVA_HOME=/c/Program Files/Microsoft/jdk-21.*)
#   2. a demo web build: EXPO_PUBLIC_USE_EMULATORS=1 EXPO_PUBLIC_FIREBASE_PROJECT_ID=demo-interski \
#                   npx expo export -p web --output-dir <dist>  &&  node scripts/screenshots/serve.mjs <dist>
# Usage: scripts/screenshots/run.sh <out_dir> [en|ro]
set -euo pipefail
cd "$(dirname "$0")/../.."
OUT="$1"
LANG_CODE="${2:-en}"
export DEMO_DAY="${DEMO_DAY:-$(date +%F)}" MSYS_NO_PATHCONV=1
export FIRESTORE_EMULATOR_HOST=127.0.0.1:8080 FIREBASE_AUTH_EMULATOR_HOST=127.0.0.1:9099 DEMO_LANG="$LANG_CODE"

curl -s -X DELETE "http://127.0.0.1:8080/emulator/v1/projects/demo-interski/databases/(default)/documents" >/dev/null
curl -s -X DELETE "http://127.0.0.1:9099/emulator/v1/projects/demo-interski/accounts" >/dev/null
node scripts/screenshots/seed.js

# Staff first: signing in writes the user's own (real-time) presence, which would make the
# instructor look offline in Team.
# Short sessions: after a few page loads the shifted clock makes the web SDK drop the profile.
node scripts/screenshots/shoot.mjs "$OUT" ana "03-staff-schedule=/@470" "04-staff-requests=/requests"
node scripts/screenshots/shoot.mjs "$OUT" ana "05-staff-statistics=/stats" "06-staff-team=/team@${TEAM_SCROLL:-1900}"
node scripts/screenshots/shoot.mjs "$OUT" andrei \
  "01-instructor-next-lesson=/my-schedule" "02-instructor-weather=/weather"
