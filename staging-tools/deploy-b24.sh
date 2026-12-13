#!/usr/bin/env bash
set -euo pipefail
umask 077
work=$(mktemp -d /tmp/bxh-b24.XXXXXXXX)
cd "$work"
export TMPDIR="$work" CLOUDSDK_CORE_DISABLE_FILE_LOGGING=true
project=bxh-arena-staging
fn=bxh-test-member
flags=(--project="$project" --region=us-central1)
service=bxh-member-test-runtime@bxh-arena-staging.iam.gserviceaccount.com
describe(){ gcloud functions describe "$fn" --gen2 "${flags[@]}" --format='json(buildConfig.source.storageSource,buildConfig.entryPoint,buildConfig.runtime,serviceConfig.serviceAccountEmail,serviceConfig.revision,state)'; }
verify(){
 python3 -B - <<'PY'
import json,urllib.request as u,time
for i in range(6):
 try:
  with u.urlopen('https://bxh-shop.web.app/api/member?asset=barcode-version',timeout=10) as resp:
   v=json.load(resp)
   if v.get('memberProfile')=='B24' and v.get('pos')=='P1':
    print('B24 會員測試服務已就緒');break
 except OSError:pass
 time.sleep(3)
else:raise SystemExit('尚未核實 B24 服務，請回報版本，不要重複部署')
PY
}
describe > before.json
jq -e --arg sa "$service" '.state=="ACTIVE" and .buildConfig.entryPoint=="member" and .buildConfig.runtime=="nodejs22" and .serviceConfig.serviceAccountEmail==$sa' before.json >/dev/null || { echo "函式設定已變動，已停止";exit 1; }
jq -r '.serviceConfig.revision' before.json
source_url=$(jq -r '.buildConfig.source.storageSource|"gs://\(.bucket)/\(.object)#\(.generation)"' before.json)
[[ "$source_url" == gs://gcf-v2-sources-835371863784-us-central1/bxh-test-member/* ]] || { echo '來源位置已變動，已停止';exit 1; }
gcloud storage cp "$source_url" before.zip --project="$project"
mkdir app
python3 -B - <<'PY'
import zipfile,pathlib
with zipfile.ZipFile('before.zip') as z:
 for n in ['index.js','package.json','advance-pickup.cjs','product-scanner.js','package-lock.json']:
  if n=='package-lock.json' and n not in z.namelist():continue
  pathlib.Path('app',n).write_bytes(z.read(n))
PY
old=$(git hash-object app/index.js)
if [[ "$old" == 098e04bb3ee3a64a59e327fb0a9125e1eda71ed1 ]]; then verify; exit 0; fi
[[ "$old" == f3c545b1cf440887e8caa123afb89438c3b23fb0 ]] || { echo "線上原始碼與預期不同，未部署 $old";exit 1; }
gh api -H 'Accept: application/vnd.github.raw+json' 'repos/memoryalwaysbibo/BXH_ARENA_Production/contents/staging-backend/pickup/index.js?ref=4f7a7c979f1dfbb46f2cf41a100e9944792d566a' > app/index.js
test "$(git hash-object app/index.js)" = 098e04bb3ee3a64a59e327fb0a9125e1eda71ed1
node --check app/index.js
test "$(describe | jq -r '.serviceConfig.revision')" = "$(jq -r '.serviceConfig.revision' before.json)"
echo "即將更新 staging 的 bxh-test-member，原始碼暫存於 $work/before.zip"
gcloud functions deploy "$fn" --gen2 "${flags[@]}" --runtime=nodejs22 --source=app --entry-point=member --trigger-http --service-account="$service" --max-instances=1 --quiet --format='yaml(state,serviceConfig.revision,updateTime)'
verify
