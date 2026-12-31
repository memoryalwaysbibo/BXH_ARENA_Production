#!/usr/bin/env bash
# Offline V1 candidate and existing regression tests; browser fixtures mock
# their transport and never contact production Firebase.
set -euo pipefail
cd "$(dirname "$0")/.."
for suite in admin-roster roster-sync-race roster-recovery community-host-roster-sync module-seam-contracts v1-onsite-operation v1-roster-commit-fence registration-feedback; do
  node "tests/$suite.test.cjs"
done
if [[ "${1:-}" == "--browser" ]]; then
  node tests/v1-roster-reconnect.browser.cjs
  node tests/registration-feedback.browser.cjs
fi
