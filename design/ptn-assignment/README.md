# PTN assignment account interface — candidate

Related backend: memoryalwaysbibo/BXH_ARENA_Functions_Production#512 and #511.
The current account management presentation remains unchanged by default;
only a strictly true BXH_PTN_DIRECT_ASSIGNMENT_V1 flag selects the replacement.
Do not enable it before backend source readback, authorization and emulator
acceptance, migration of existing grants (if appropriate), and a reviewed
release of the matching account API. No new role value or change to ticket,
room or tournament permissions is introduced by this UI.

The candidate accepts an organization name and the finite authorization end
date used by existing grant readers (Taiwan calendar). It displays existing
legacy/contract grant state without overwriting it, and the new UI hides the
old plan creation form. Existing legacy workflows remain unchanged while off.
New assign/revoke actions require explicit confirmation, a matching account
snapshot and operation replay correlation, and the existing authenticated
account service. The backend remains authoritative.

Local: `node --check modules/main-app/core.js`, `node --test tests/ptn-account-assignment.test.cjs`.
Before release, run actual browser acceptance, full regression and exact
production asset verification. The production feature flag has not been enabled.
