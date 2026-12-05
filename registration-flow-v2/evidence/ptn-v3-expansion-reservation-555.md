# PTN V3 / #555 reservation candidate

Source: memoryalwaysbibo/BXH_ARENA_Functions_Production PR #555, commit
b60075ae66c4518de30930bd41deb6226bd8ccad, file
`design/ptn-expansion-reservation/reservation.cjs`. The vendored accounting
module is byte-for-byte identical (SHA-256
df296e39ac2c11a1c048f801029f63fa21ea24bbedd0121ed4e63e6e7091a145).
Upstream contract workflow 47529814377 passed. This does not imply this
V3 integration is deployed or has passed a Firestore emulator.

* V3 candidate: the owner can explicitly reserve capacity against actual
  waitlisted demand when the formal capacity is full, using a distinct endpoint;
  the reservation and FIFO promotion to pending review are transactional.
  Public online signup never reserves owner inventory. Delegates cannot reserve.
  This V3-specific waitlist adaptation must be reviewed with #555 owners; it
  does not implement or enable the upstream V2 onsite guest workflow.
* The existing immediate-charge endpoint rejects V3 and rejects reservation
  mode rather than silently charging. Legacy V2 without reservation mode
  remains unchanged.
* Start validates ticket and matching reservation, exact draw/roster, server
  capability and expected charge. Only then are activation consumption,
  expansion settlement, release, ledger and public/private capacity and receipt
  written together. An exact replay returns the original result.
* QR absentee roster finalization, cancellation-before-start release and legal
  restart differential settlement still require integration with #555's actual
  deployed lifecycle. Do not expose V3 reservation mode until these and source
  / rules / packaging / cross-writer checks are completed. The adapter is
  disabled by default; no live flags, inventory, orders or rooms were changed.
* Candidate tests cover 32+2 reserved, 2/33/34 actual entrants, charge/release
  0/2, 1/1, 2/0, stale confirmation rollback, duplicate receipt, legacy endpoint
  refusal, bound reservation mismatch and the room-state preview.
