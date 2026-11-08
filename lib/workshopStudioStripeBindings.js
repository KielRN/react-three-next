// Unwired server-only preparation. These observations are NOT access grants.
// A future authenticated owner service must establish native contact identity and
// approved transfer evidence before using these internal persistence primitives.
import { query, transaction } from './db.js'
import { lockStudioSeat } from './workshopStudioStore.js'
import { fail, requireReference, requireTime, requireUuid } from './workshopStudioPolicy.js'
import { readStudioStripeOrderEvidence } from './workshopStudioStripeEvidence.js'

const columns = {
  accountId: 'account_id', livemode: 'livemode', checkoutSessionId: 'checkout_session_id',
  paymentIntentId: 'payment_intent_id', chargeId: 'charge_id', customerId: 'customer_id',
  purchaserContactId: 'purchaser_contact_id', workshopSlug: 'workshop_slug', sessionStart: 'session_starts_at',
  priceId: 'price_id', productId: 'product_id', veteranPromotionId: 'veteran_promotion_id', veteranCouponId: 'veteran_coupon_id',
}
const proofKeys = Object.keys(columns).filter(key => !['veteranPromotionId', 'veteranCouponId'].includes(key))
const reject = () => fail('STRIPE_BINDING_MISMATCH', 'Payment binding does not match the current studio seat.')
function snapshot(input) {
  if (!input || typeof input.livemode !== 'boolean') reject()
  const order = {}
  for (const key of Object.keys(columns)) {
    const value = input[key]
    if (key === 'livemode') order[key] = value
    else if (key === 'sessionStart') order[key] = requireTime(value).toISOString()
    else if (key.startsWith('veteran') && value == null) order[key] = null
    else { requireReference(value, 'STRIPE_BINDING_MISMATCH', 128); order[key] = value }
  }
  return Object.freeze(order)
}
function scope(input) {
  const { seatId, expectedAccessVersion, expectedContactId, clock = () => new Date(), stripe } = input
  requireUuid(seatId); requireReference(expectedContactId, 'INVALID_REFERENCE', 128)
  if (!Number.isSafeInteger(expectedAccessVersion) || expectedAccessVersion < 1 || typeof clock !== 'function') reject()
  return Object.freeze({ seatId, expectedAccessVersion, expectedContactId, clock, stripe })
}
const time = s => requireTime(s.clock())
function stored(row) {
  if (!row) reject()
  return snapshot(Object.fromEntries(Object.entries(columns).map(([key, col]) => [key, row[col]])))
}
const sameOrder = (a, b) => Object.keys(columns).every(key => a[key] === b[key])
const load = async (client, id) => (await client.query('select * from workshop_studio_stripe_bindings where seat_id=$1', [id])).rows[0]
function assertSeat(s, { seat, cohort }) {
  if (seat.registration_source !== 'stripe_checkout' || seat.ghl_calendar_id !== null || seat.ghl_registration_id !== null ||
      seat.ghl_contact_id !== s.expectedContactId || seat.access_version !== s.expectedAccessVersion || seat.revoked_at ||
      !['pending', 'eligible'].includes(seat.registration_state) || !cohort) reject()
}
function assertPayment(order, proof, cohort, now) {
  const checkedAt = Date.parse(proof?.checkedAt)
  if (proof?.kind !== 'stripe-order-evidence-v1' || !Number.isFinite(checkedAt) || checkedAt > now.getTime() || now.getTime() - checkedAt > 60000 ||
      proofKeys.some(key => key === 'sessionStart' ? Date.parse(proof[key]) !== Date.parse(order[key]) : proof[key] !== order[key]) ||
      ![2900, 4900, 9900].includes(proof.amountPaidCents) || proof.amountRefundedCents !== 0 ||
      order.workshopSlug !== cohort.workshop_slug || Date.parse(order.sessionStart) !== new Date(cohort.session_starts_at).getTime()) reject()
}
async function payment(s, order) {
  return readStudioStripeOrderEvidence({ stripe: s.stripe, binding: order, now: time(s) })
}

export async function bindStudioStripeOrder(input = {}) {
  const s = scope(input), order = snapshot(input.order)
  const proof = await payment(s, order)
  return transaction(async client => {
    const records = await lockStudioSeat(client, s.seatId)
    const now = time(s)
    assertSeat(s, records); assertPayment(order, proof, records.cohort, now)
    const existing = await load(client, s.seatId)
    if (existing) {
      if (!sameOrder(order, stored(existing)) || existing.paid_amount_cents !== proof.amountPaidCents) reject()
      return Object.freeze({ seatId: s.seatId, bound: false })
    }
    if (records.seat.ghl_contact_id !== order.purchaserContactId) reject()
    const values = [s.seatId, records.cohort.id, ...Object.keys(columns).map(key => order[key]), proof.amountPaidCents, now]
    await client.query(`insert into workshop_studio_stripe_bindings
      (seat_id,cohort_id,${Object.values(columns).join(',')},paid_amount_cents,bound_at)
      values(${values.map((_, i) => '$' + (i + 1)).join(',')})`, values)
    return Object.freeze({ seatId: s.seatId, bound: true })
  })
}

export async function observeStudioStripeSeat(input = {}) {
  const s = scope(input), order = stored(await load({ query }, s.seatId))
  const proof = await payment(s, order)
  return transaction(async client => {
    const records = await lockStudioSeat(client, s.seatId)
    assertSeat(s, records); assertPayment(order, proof, records.cohort, time(s))
    const binding = await load(client, s.seatId)
    if (!sameOrder(order, stored(binding)) || binding.cohort_id !== records.cohort.id || binding.paid_amount_cents !== proof.amountPaidCents) reject()
    return Object.freeze({ kind: 'stripe-seat-observation-v1', seatId: s.seatId, cohortId: records.cohort.id,
      contactId: records.seat.ghl_contact_id, accessVersion: records.seat.access_version,
      paymentEvidence: Object.freeze({ ...proof }) })
  })
}

function replay(receipt, s, newContactId) {
  if (receipt.from_contact_id !== s.expectedContactId || receipt.from_access_version !== s.expectedAccessVersion || receipt.to_contact_id !== newContactId) reject()
  return Object.freeze({ seatId: s.seatId, accessVersion: receipt.to_access_version, replayed: true })
}
export async function transferStudioStripeSeat(input = {}) {
  const s = scope(input), { newContactId, evidenceReference } = input
  requireReference(newContactId, 'INVALID_REFERENCE', 128); requireReference(evidenceReference, 'REGISTRATION_EVIDENCE_REQUIRED')
  if (newContactId === s.expectedContactId) reject()
  const receipt = async client => (await client.query('select * from workshop_studio_stripe_transfers where seat_id=$1 and evidence_reference=$2', [s.seatId, evidenceReference])).rows[0]
  const previous = await receipt({ query })
  if (previous) return replay(previous, s, newContactId)
  const order = stored(await load({ query }, s.seatId)), proof = await payment(s, order)
  return transaction(async client => {
    const records = await lockStudioSeat(client, s.seatId), now = time(s)
    const existing = await receipt(client)
    if (existing) return replay(existing, s, newContactId)
    assertSeat(s, records); assertPayment(order, proof, records.cohort, now)
    const binding = await load(client, s.seatId)
    if (!sameOrder(order, stored(binding)) || binding.cohort_id !== records.cohort.id || binding.paid_amount_cents !== proof.amountPaidCents || now >= new Date(records.cohort.session_starts_at)) reject()
    const version = s.expectedAccessVersion + 1
    await client.query('update workshop_studio_seats set ghl_contact_id=$2,access_version=$3 where id=$1', [s.seatId, newContactId, version])
    await client.query('update workshop_studio_sessions set revoked_at=$2 where seat_id=$1 and revoked_at is null', [s.seatId, now])
    await client.query('update workshop_studio_codes set consumed_at=$2 where seat_id=$1 and consumed_at is null', [s.seatId, now])
    await client.query(`insert into workshop_studio_stripe_transfers
      (seat_id,evidence_reference,from_contact_id,to_contact_id,from_access_version,to_access_version,transferred_at)
      values($1,$2,$3,$4,$5,$6,$7)`, [s.seatId, evidenceReference, s.expectedContactId, newContactId, s.expectedAccessVersion, version, now])
    await client.query(`insert into workshop_studio_events(cohort_id,seat_id,kind,evidence_reference,details,created_at)
      values($1,$2,'transferred',$3,$4,$5)`, [records.cohort.id, s.seatId, evidenceReference,
      JSON.stringify({ source: 'stripe_checkout', fromAccessVersion: s.expectedAccessVersion, toAccessVersion: version }), now])
    return Object.freeze({ seatId: s.seatId, accessVersion: version, replayed: false })
  })
}
