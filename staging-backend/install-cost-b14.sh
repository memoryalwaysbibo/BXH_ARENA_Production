#!/usr/bin/env bash
set -euo pipefail
PROJECT=bxh-arena-staging
REV=6954b08fa52997b2bba24e72ed4a8c75af779071
ROOT="repos/memoryalwaysbibo/BXH_ARENA_Production/contents/staging-backend/pickup"
WORK="$(mktemp -d)"
cd "$WORK"
mkdir fn
for file in index.js package.json advance-pickup.cjs product-scanner.js; do
  gh api "$ROOT/$file?ref=$REV" --jq .content | base64 -d > "$file"
done
verify(){
  if [ "$(git hash-object "$1")" != "$2" ]; then echo "驗證未通過 $1" >&2; exit 1; fi
}
verify index.js e797cb7a246c8693be13b8cb7ad727c8d37b4b64
verify package.json d8e25ab861daf3c61a5921f98d38880a8302cb99
verify advance-pickup.cjs 47854d0931d0e7f47d9c9022516b4e47a4638fb8
verify product-scanner.js 41d940d7e14267c49f1df8902a3912464f368c20
mv index.js package.json advance-pickup.cjs product-scanner.js fn/
node --check fn/index.js
cd fn
npm install --package-lock-only --ignore-scripts --no-audit --no-fund
gcloud functions deploy bxh-test-member --gen2 --project="$PROJECT" --region=us-central1 \
  --runtime=nodejs22 --source=. --entry-point=member --trigger-http \
  --service-account=bxh-member-test-runtime@bxh-arena-staging.iam.gserviceaccount.com \
  --max-instances=1 --quiet --format='yaml(state,serviceConfig.revision)'
curl -fsS 'https://bxh-arena-staging--member-shop-lbtpk4qc.web.app/api/member?asset=barcode-version'
echo
