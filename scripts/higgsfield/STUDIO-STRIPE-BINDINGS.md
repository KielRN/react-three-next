# Prepared Stripe seat bindings — no access release

`lib/workshopStudioStripeBindings.js` is an internal, unwired persistence layer.
It is not imported by any route, access issuer, scheduler, worker or the actual
registration verifier. The verifier still denies every grant; immutable access,
provisioning and provider gates remain false. No production studio DDL is applied.

## Contract and retained identity

Migration `013_workshop_studio_stripe_bindings.sql` follows main's existing
`012_caller_pay`. It changes no production data and creates no cohorts or seats.
The binder only accepts an **existing** Stripe-source seat. Its legacy calendar
and appointment columns must be null. Legacy calendar-source seats retain their
own required appointment references and cannot use the Stripe transfer path.

The trusted caller supplies a pinned server order, current contact and expected
access version. Never pass browser fields, email matches or GHL paid tags as
proof. The prepared reader observes current native payment evidence, then the
binder locks cohort -> seat and checks source, cohort/date, current owner, access
version, revocation/state and a maximum 60-second proof age again. Clock time is
read **after** acquiring the lock, so blocked requests can expire. Inputs are
copied before asynchronous reads. Bind/observe/transfer never mark a seat eligible.

The immutable registry separates original purchaser/Stripe Customer from current
seat owner. Account + mode + Checkout Session, PaymentIntent and Charge identities
are globally unique across cohorts. Original bindings cannot be updated/deleted.
Retained cohort/contact history prevents a past owner using a different paid
order to mint another allowance in that cohort. This is a **contact-ID** fence;
it does not establish person identity across duplicate GHL contacts. Canonical
native contact/paid order/approved transfer acceptance remains required.
The shared fence also covers legacy insertion, binding into legacy identities,
and current/retired legacy transfers, including contact-only updates. Migration
013 backfills existing legacy current owners and fails closed if those records
already assign one cohort/contact to different seats. It never resolves such
ambiguity by deleting/merging records. Earlier departed legacy contact identities
cannot be reconstructed from absent history; native reconciliation remains a
release prerequisite. Pending, unbound Stripe placeholders carry no allowance
grant and cannot acquire a conflicting binding.

The observer loads the registry on the server, reads payment evidence and rechecks
it under the locks. Its frozen `stripe-seat-observation-v1` is deliberately distinct
from an access proof and cannot satisfy the existing registration-proof policy.
Test-mode bindings support isolated fixtures only; a future accepted production
issuer must require the pinned live account and mode.

## Internal transfers

The future privileged owner service must independently verify the replacement
contact and the instructor's approved transfer before calling this primitive.
An arbitrary evidence string is not that external approval. No such service is
wired here. A transfer checks fresh payment evidence and current ownership/epoch
under the same locks and rejects at/after the class start, cancelled/refunded or
revoked seats. It does not unpause/unrevoke seats, move cohorts, or issue access.

Exactly one version increment, code consumption, session revocation, immutable
transfer receipt and audit event commit together. Repeating the same evidence
with identical payload acknowledges the historical transfer without new payment
I/O or mutation; different payload is rejected. A historical acknowledgment is
not proof that the recipient still owns the seat. Concurrent conflicting
transfers cannot both win. Prior purchaser refs and every learner identity remain
retained. Jobs, holds, spent amounts, limits and old-job ownership epochs remain
on the original seat; transfers cannot reset usage or expose prior-epoch files.

## Acceptance still open

Payment observations do not lock Stripe against later refunds/disputes. Refund
revocation/event reconciliation, actual paid-order/contact/session/transfer
acceptance, reschedule and 90-day-credit attendance mappings remain open. Never
rewrite the original order or silently allocate a second seat to resolve these.
Deployed database/runtime, live-mode issuance, private-cache/storage, trusted
provider pricing and classroom/material acceptance also remain open. Do not run
the generic migration script or release this older-base feature branch wholesale.

## November 7 execution ledger

- Reused the accepted November 6 payment reader and the existing transaction,
  ledger, transfer isolation and private document foundations. No new service,
  page, API, credentials, learner or production write.
- Pre-flight: main `677c44e65cf9053681c4958d58780094e8a6cf99` includes caller-pay
  migration 012 and concurrent government/site work. Preserved without merging.
- Ruling: retain explicit `ghl_calendar` legacy source and use null appointment
  fields for Stripe seats; native Stripe order identity is not a GHL appointment.
- Ruling: the binder/observer support pending seats without changing eligibility,
  allowing preparation before the access window; this is not access acceptance.
- Ruling: same-evidence transfer retries return a historical receipt; they cannot
  authorize another mutation or claim current ownership. Fresh actions reverify.
- RED: missing source schema, then the binder's empty implementation failed
  before implementation. GREEN: isolated schema and binder tests pass.
- Local synthetic PGlite tests cover immutable/global identity, duplicate orders
  and owners, source/owner/cohort/epoch/state mismatches, post-I/O freshness,
  copied caller scope, retained usage, rollback and old session/code isolation.
- Real isolated PostgreSQL tests add concurrent binding retries, duplicate order
  allocation, actually lock-blocked epoch/freshness failures and conflicting
  transfers with unchanged holds. The owned launcher never loads .env or the
  application DATABASE_URL, and stops only its marked disposable cluster.

Final verification/review and commit evidence are saved in the existing project
plan and `GHL/Plans/workshop-studio-bindings-2026-11-07/`.

Final review: one Important cross-source ownership bypass reproduced: a legacy
seat could transfer into a retired Stripe owner, and Stripe could bind into a
current/retired legacy owner. Three regression cases failed RED, then passed
after the shared SQL ownership fence and legacy history retention were added.
Real PostgreSQL additionally races legacy insertion against Stripe binding.
No Critical/Minor findings; native and deployed acceptance explicitly deferred.

Final verification: 21 new isolated unit/database cases; 476 regular suite tests
PASS, with 17 conditional cases skipped in that run. The dedicated real local
PostgreSQL17 launcher separately passes all 16 contention cases (five new), with
independent connections and owned-cluster cleanup confirmed. Legacy migration
backfill/replay and ambiguous-ownership rejection also pass. Focused lint has no
warnings/errors. Build and exact commit/receipt are recorded in the saved handoff.
Existing browser/cache checks and successful paid pilots were not repeated.
