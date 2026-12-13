#!/usr/bin/env bash
set -euo pipefail
umask 077
repo=memoryalwaysbibo/BXH_ARENA_Production
rev=62c3284ca3b15e00ee71a1a4bd72b06d3857b7cc
work="$(mktemp -d)"
cd "$work"
mkdir -p staging-member-shop public
for f in staging-member-shop/index.html PRODUCTION_FIREBASE_WEB_CONFIG.json; do
  gh api -H 'Accept: application/vnd.github.raw+json' "repos/$repo/contents/$f?ref=$rev" > "$f"
done
test "$(git hash-object staging-member-shop/index.html)" = 45d37eaf1f26b0cd8b3d8afb6ff49bdcde33269b
cp staging-member-shop/index.html base.html
cp PRODUCTION_FIREBASE_WEB_CONFIG.json public/arena-config.json
node -e 'if(require("./public/arena-config.json").projectId!=="bxh-arena")process.exit(1)'
fb() { npx --yes firebase-tools@14.22.0 "$@" --project bxh-arena-staging --non-interactive; }
fb hosting:sites:list > /dev/null
state="$HOME/.bxh-fixed-staging-62c3284c"
mkdir -p "$state"
for role in shop staff; do
  site="bxh-$role"
  if test -s "$state/$role"; then
    site="$(cat "$state/$role")"
    [[ "$site" == "bxh-$role" || "$site" == "bxh-$role-staging-835371863784" ]] || exit 1
    if test -f "$state/$role.done"; then echo "已完成 https://$site.web.app/"; continue; fi
  else
    if ! fb hosting:sites:create "$site" --json > create.json; then
      if ! grep -Eiq 'already exists|already taken|already in use|ALREADY_EXISTS|409|not available' create.json; then cat create.json; exit 1; fi
      site="bxh-$role-staging-835371863784"
      fb hosting:sites:create "$site"
    fi
    echo "$site" > "$state/$role"
  fi
  echo "本次新建站台 $site"
  ROLE="$role" SITE="$site" node <<'NODE'
const fs=require('fs'), html=fs.readFileSync('base.html','utf8');
const anchor='const route=new URLSearchParams(location.search),';
if(html.split(anchor).length!==2) throw Error('Entry point changed');
const value=process.env.ROLE==='shop'?'view=shop':'pickup=staff';
const page=html.replace(anchor,"const route=new URLSearchParams(location.search);if(!route.has('view')&&!route.has('pickup'))route.set('"+value.split('=')[0]+"','"+value.split('=')[1]+"');const ");
fs.writeFileSync('public/index.html',page);
fs.writeFileSync('firebase.json',JSON.stringify({hosting:{site:process.env.SITE,public:'public',headers:[{source:'**',headers:[{key:'X-Robots-Tag',value:'noindex, nofollow'},{key:'Cache-Control',value:'no-store'}]}],rewrites:[{source:'/api/member',run:{serviceId:'bxh-test-member',region:'us-central1'}}]}}));
NODE
  fb deploy --only hosting
  curl --retry 4 --retry-all-errors -fsS "https://$site.web.app/" -o live.html
  cmp public/index.html live.html
  touch "$state/$role.done"
  echo "驗證成功 $role https://$site.web.app/"
done
