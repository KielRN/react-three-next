# Current-main studio integration — November 21

This is a tested preparation checkpoint. The production learner, provisioning,
payment-acceptance and provider gates remain false. No production migration or
deployment occurred. Current registration/site files were preserved; only the
native contact GET gained explicit no-store caching.

## Pricing and dispatch

The exact authenticated description in tests/fixtures/workshop-studio-rate.json
matches the official current720p video-reference schedule. Only the adopted10s,
720p,16:9,MP4,no-audio request is accepted through the description adapter.
Its expected327cents is distinct from the conservative500cent allowance hold.
Source, expected amount and SHA256 of the rate description are persisted under
migration014. There is no invented provider correlation or provider price lock.
Mixed/unknown numeric response shapes and changed schedules fail closed.

The worker validates a reservation and rechecks pricing BEFORE acquiring its
one-shot submission claim. It then verifies ownership/payment again and reads
server time AFTER every lock, including quote. Locked pricing metadata must
still match the previously checked claim.

Migration016 persists a dispatch-attempt fence in that final locked transaction,
before a possible paid POST. Only a job with no attempt marker and no provider
identity may be cancelled as definitively unsent. Its hold is released atomically
with an internal never-submitted audit record. A timeout, lost acceptance receipt
or any attempted POST retains the hold and cannot be automatically retried or
zero-settled. Historical claims are conservatively backfilled as attempted;
repeating the migration does not change new unsent claims.

## Registration and revocation

The internal future verifier composes the immutable Stripe-seat observation with
a fresh native current-contact/location read and a final locked seat/cohort check.
It accepts only live-mode Video payments for the actual dated class and full
adopted price; refunded/pending/wrong-owner/stale/wrong-location observations deny.
It does not provision or mark a pending seat eligible. The actual public verifier
still stops before credentials/network/database while its immutable release gate
is false. Composition tests are synthetic local evidence, not native paid-order
acceptance or proof of a live student flow.

The internal cancellation/refund primitive requires an independently authorized
and verified caller. Migration015 retains append-only global event receipts.
Current ownership/epoch, state, code/session invalidation, event and audit commit
together under cohort->seat locks. It preserves original orders, limits, held and
spent amounts, and original job ownership. Same-event replay is historical only.
A refunded registration cannot be downgraded to cancellation. No credit redemption
or second allowance is created. No webhook/owner POST invokes this primitive yet.

## Verification and remaining acceptance

Final test/build/PG/browser receipts are in
G:/My Drive/Texas AI Consulting/GHL/Plans/workshop-video-2026-11-21/.
The real PostgreSQL launcher owns a fresh disposable loopback cluster; it never
loads application DATABASE_URL. Browser checks use synthetic local fixtures and
the closed production build, never real student data or provider calls.

Still required: trusted canonical reference lifecycle/resolver, code issuer and
registration provisioning, quote/generation/polling UI and HTTP orchestration,
actual positive native payment/contact/refund/transfer acceptance, deployed
private storage/cache/download/expiry/purge/capacity, and a controlled complete
student-flow test. Do not flip gates or run the generic production migration
command merely because local tests pass. Inspect current main before release.
Elliott plans the actual classroom rehearsal this week; no completed rehearsal
is recorded. Preserve the approved example, adopted participant terms, current
November21 teaching bundle and existing successful instructor pilots.
