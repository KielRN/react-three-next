import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest'
import { existsSync, readFileSync } from 'node:fs'
import { randomUUID } from 'node:crypto'
import { PGlite } from '@electric-sql/pglite'

const state = vi.hoisted(() => ({ db: null, blocked: false, afterRead: null }))
vi.mock('../lib/db.js', () => ({ query: (...args) => state.db.query(...args), transaction: (work) => state.db.transaction(work) }))
vi.mock('../lib/workshopStudioStripeEvidence.js', () => ({ readStudioStripeOrderEvidence: vi.fn(async ({ binding, now }) => {
  if (state.blocked) throw Object.assign(new Error('Unpaid/refunded native fixture'), { code: 'REGISTRATION_INELIGIBLE' })
  if (state.afterRead) await state.afterRead()
  return Object.freeze({ ...binding, kind: 'stripe-order-evidence-v1', amountPaidCents: 4900, amountRefundedCents: 0, checkedAt: new Date(now).toISOString() })
}) }))
import { bindStudioStripeOrder, observeStudioStripeSeat, transferStudioStripeSeat } from '../lib/workshopStudioStripeBindings.js'
import { reserveGeneration, transferStudioSeat } from '../lib/workshopStudioStore.js'
import { verifyStudioRegistration } from '../lib/workshopStudioEligibility.js'
import { checkStudioRegistrationProof } from '../lib/workshopStudioPolicy.js'

const NOW = new Date('2026-12-04T16:30:00Z')
const clock = () => new Date(NOW)
let seatId, cohortId
const order = (suffix = 'one') => ({ accountId: 'acct_fixture', livemode: false, checkoutSessionId: 'cs_test_' + suffix,
  paymentIntentId: 'pi_' + suffix, chargeId: 'ch_' + suffix, customerId: 'cus_' + suffix, purchaserContactId: 'contact-one',
  workshopSlug: 'ai-video-editing', sessionStart: '2026-12-04T11:00:00-06:00', priceId: 'price_video', productId: 'prod_video',
  veteranPromotionId: null, veteranCouponId: null })
const args = (extra = {}) => ({ seatId, expectedAccessVersion: 1, expectedContactId: 'contact-one', order: order(), clock, ...extra })
async function seat(id = seatId, contact = 'contact-one', cohort = cohortId) {
  await state.db.query(`insert into workshop_studio_seats(id,cohort_id,registration_source,ghl_contact_id)
    values($1,$2,'stripe_checkout',$3)`, [id, cohort, contact])
}
async function count(table) { return Number((await state.db.query('select count(*) as n from ' + table)).rows[0].n) }
beforeAll(async () => {
  state.db = new PGlite()
  for (const name of ['006_workshop_studio.sql','007_workshop_studio_access.sql','008_workshop_studio_submission.sql',
    '009_workshop_studio_quotes.sql','010_workshop_studio_provider.sql','011_workshop_studio_outputs.sql','013_workshop_studio_stripe_bindings.sql']) {
    const file = new URL('../db/migrations/' + name, import.meta.url)
    if (existsSync(file)) { const sql = readFileSync(file, 'utf8'); await state.db.exec(sql); await state.db.exec(sql) }
  }
}, 30000)
beforeEach(async () => {
  state.blocked = false; state.afterRead = null
  await state.db.exec('truncate workshop_studio_cohorts cascade')
  seatId = randomUUID(); cohortId = randomUUID()
  await state.db.query(`insert into workshop_studio_cohorts(id,workshop_slug,session_starts_at,session_ends_at,access_opens_at,access_expires_at,paused)
    values($1,'ai-video-editing','2026-12-04T17:00Z','2026-12-04T19:00Z','2026-12-03T17:00Z','2026-12-11T19:00Z',false)`, [cohortId])
})
afterAll(async () => { await state.db?.close() })

describe('prepared source-aware Stripe registry on isolated synthetic records', () => {
  it('has explicit source support without disguising Stripe orders as appointments', async () => {
    const columns = (await state.db.query("select column_name,is_nullable from information_schema.columns where table_name='workshop_studio_seats'")).rows
    expect(columns).toContainEqual(expect.objectContaining({ column_name: 'registration_source' }))
    expect(columns.find((c) => c.column_name === 'ghl_registration_id').is_nullable).toBe('YES')
  })
  it('binds an existing pending seat idempotently without opening access or creating seats', async () => {
    await seat()
    expect(await bindStudioStripeOrder(args())).toMatchObject({ seatId, bound: true })
    expect(await bindStudioStripeOrder(args())).toMatchObject({ seatId, bound: false })
    expect(await count('workshop_studio_stripe_bindings')).toBe(1)
    const s = (await state.db.query('select * from workshop_studio_seats where id=$1', [seatId])).rows[0]
    expect(s).toMatchObject({ registration_source: 'stripe_checkout', registration_state: 'pending', ghl_calendar_id: null, ghl_registration_id: null })
    expect(await count('workshop_studio_codes')).toBe(0)
    await expect(verifyStudioRegistration()).rejects.toMatchObject({ code: 'ELIGIBILITY_NOT_ACCEPTED' })
  })
  it('does not allocate the same order, payment or retired owner identity to another seat', async () => {
    await seat(); await bindStudioStripeOrder(args())
    const other = randomUUID(); await seat(other)
    await expect(bindStudioStripeOrder(args({ seatId: other }))).rejects.toBeDefined()
    await expect(bindStudioStripeOrder(args({ seatId: other, order: order('new') }))).rejects.toBeDefined()
    const third = randomUUID(); await seat(third, 'contact-three')
    const samePayment = { ...order('third'), purchaserContactId: 'contact-three', paymentIntentId: 'pi_one' }
    await expect(bindStudioStripeOrder(args({ seatId: third, expectedContactId: 'contact-three', order: samePayment }))).rejects.toBeDefined()
    expect(await count('workshop_studio_stripe_bindings')).toBe(1)
  })
  it('does not rebind, update or delete the immutable original order', async () => {
    await seat(); await bindStudioStripeOrder(args())
    await expect(bindStudioStripeOrder(args({ order: order('replacement') }))).rejects.toBeDefined()
    await expect(state.db.query("update workshop_studio_stripe_bindings set product_id='prod_other'")).rejects.toBeDefined()
    await expect(state.db.query('delete from workshop_studio_stripe_bindings')).rejects.toBeDefined()
  })
  it.each(['owner','epoch','cohort','source','revoked'])('rejects a changed %s binding under the seat lock', async (change) => {
    if (change === 'source') {
      await state.db.query("insert into workshop_studio_seats(id,cohort_id,ghl_calendar_id,ghl_registration_id,ghl_contact_id) values($1,$2,'old-calendar','old-registration','contact-one')", [seatId,cohortId])
    } else await seat()
    if (change === 'owner') await state.db.query("update workshop_studio_seats set ghl_contact_id='someone-else',access_version=2 where id=$1",[seatId])
    if (change === 'epoch') await state.db.query('update workshop_studio_seats set access_version=2 where id=$1',[seatId])
    if (change === 'cohort') await state.db.query("update workshop_studio_cohorts set session_starts_at='2026-12-04T16:00Z' where id=$1",[cohortId])
    if (change === 'revoked') await state.db.query('update workshop_studio_seats set revoked_at=$2 where id=$1',[seatId,NOW])
    await expect(bindStudioStripeOrder(args())).rejects.toBeDefined()
    expect(await count('workshop_studio_stripe_bindings')).toBe(0)
  })
  it('rechecks ownership and server time after native I/O, not only before it', async () => {
    await seat()
    state.afterRead = () => state.db.query('update workshop_studio_seats set access_version=2 where id=$1',[seatId])
    await expect(bindStudioStripeOrder(args())).rejects.toBeDefined()
    expect(await count('workshop_studio_stripe_bindings')).toBe(0)
    state.afterRead = null; let ticks = 0
    await expect(bindStudioStripeOrder(args({ expectedAccessVersion: 2, clock: () => new Date(NOW.getTime() + (ticks++ ? 61000 : 0)) }))).rejects.toBeDefined()
  })
  it('loads immutable server refs and fences the current owner/epoch while leaving the real verifier closed', async () => {
    await seat(); await bindStudioStripeOrder(args())
    const evidence = await observeStudioStripeSeat(args())
    expect(evidence).toMatchObject({ kind: 'stripe-seat-observation-v1', seatId, cohortId, contactId: 'contact-one', accessVersion: 1 })
    expect(Object.isFrozen(evidence)).toBe(true)
    const storedSeat = (await state.db.query('select * from workshop_studio_seats where id=$1',[seatId])).rows[0]
    expect(() => checkStudioRegistrationProof(evidence, storedSeat, NOW)).toThrow()
    state.blocked = true
    await expect(observeStudioStripeSeat(args())).rejects.toMatchObject({ code: 'REGISTRATION_INELIGIBLE' })
  })
  it('transfers ownership once, preserves original purchase/usage and invalidates old codes/sessions', async () => {
    await seat(); await bindStudioStripeOrder(args())
    await state.db.query("update workshop_studio_seats set registration_state='eligible' where id=$1", [seatId])
    const job = await reserveGeneration({ seatId, accessVersion: 1, requestKey: 'original-request', requestHash: 'a'.repeat(64), maximumCostCents: 472, now: NOW })
    await state.db.query("insert into workshop_studio_codes(seat_id,access_version,code_hash,expires_at) values($1,1,$2,'2026-12-04T17:00Z')",[seatId,'b'.repeat(64)])
    await state.db.query("insert into workshop_studio_sessions(token_hash,seat_id,access_version,expires_at) values($1,$2,1,'2026-12-11T19:00Z')",['c'.repeat(64),seatId])
    const transfer = args({ newContactId: 'contact-two', evidenceReference: 'approved-transfer-one' })
    expect(await transferStudioStripeSeat(transfer)).toMatchObject({ seatId, accessVersion: 2 })
    expect(await transferStudioStripeSeat(transfer)).toMatchObject({ seatId, accessVersion: 2, replayed: true })
    const binding = (await state.db.query('select * from workshop_studio_stripe_bindings')).rows[0]
    expect(binding.purchaser_contact_id).toBe('contact-one')
    const stored = (await state.db.query('select * from workshop_studio_jobs where id=$1',[job.id])).rows[0]
    expect(stored).toMatchObject({ seat_id: seatId, reserved_cents: 472, owner_access_version: 1 })
    expect((await state.db.query('select consumed_at from workshop_studio_codes')).rows[0].consumed_at).not.toBeNull()
    expect((await state.db.query('select revoked_at from workshop_studio_sessions')).rows[0].revoked_at).not.toBeNull()
    await expect(observeStudioStripeSeat(args())).rejects.toBeDefined()
    expect(await observeStudioStripeSeat(args({ expectedContactId: 'contact-two', expectedAccessVersion: 2 }))).toMatchObject({ accessVersion: 2 })
    await expect(reserveGeneration({ seatId, accessVersion: 1, requestKey: 'stale-old-request', requestHash: 'd'.repeat(64), maximumCostCents: 1, now: NOW })).rejects.toBeDefined()
    const other = randomUUID(); await seat(other)
    await expect(bindStudioStripeOrder(args({ seatId: other, order: order('new-paid-order') }))).rejects.toBeDefined()
  })
  it('rejects transfers after start, mismatched replay, refunds and the legacy transfer path', async () => {
    await seat(); await bindStudioStripeOrder(args())
    const transfer = args({ newContactId: 'contact-two', evidenceReference: 'approved-transfer-one' })
    await expect(transferStudioStripeSeat({ ...transfer, clock: () => new Date('2026-12-04T17:00Z') })).rejects.toBeDefined()
    state.blocked = true; await expect(transferStudioStripeSeat(transfer)).rejects.toBeDefined(); state.blocked = false
    await expect(transferStudioSeat({ seatId, ghlContactId: 'contact-two', ghlRegistrationId: 'fake-appointment', evidenceReference: 'wrong-source', now: NOW })).rejects.toBeDefined()
    await transferStudioStripeSeat(transfer)
    await expect(transferStudioStripeSeat({ ...transfer, newContactId: 'contact-three' })).rejects.toBeDefined()
    expect(await count('workshop_studio_stripe_transfers')).toBe(1)
  })
  it('rolls back a transfer into an identity already assigned to another allowance', async () => {
    await seat(); await bindStudioStripeOrder(args())
    const other = randomUUID(); await seat(other,'contact-two')
    await bindStudioStripeOrder(args({ seatId: other, expectedContactId: 'contact-two', order: { ...order('two'), purchaserContactId: 'contact-two' } }))
    await expect(transferStudioStripeSeat(args({ newContactId: 'contact-two', evidenceReference: 'collision' }))).rejects.toBeDefined()
    expect((await state.db.query('select ghl_contact_id,access_version from workshop_studio_seats where id=$1',[seatId])).rows[0]).toEqual({ ghl_contact_id: 'contact-one', access_version: 1 })
    expect(await count('workshop_studio_stripe_transfers')).toBe(0)
  })
  it('retains the global order identity across cohorts and prevents source/epoch rewrites', async () => {
    await seat(); await bindStudioStripeOrder(args())
    const otherCohort = randomUUID(), otherSeat = randomUUID()
    await state.db.query(`insert into workshop_studio_cohorts(id,workshop_slug,session_starts_at,session_ends_at,access_opens_at,access_expires_at)
      select $1,'synthetic-other-cohort',session_starts_at,session_ends_at,access_opens_at,access_expires_at from workshop_studio_cohorts where id=$2`,[otherCohort,cohortId])
    await seat(otherSeat,'contact-one',otherCohort)
    // The payment reader is synthetic here, deliberately allowing this distinct
    // cohort to reach the global SQL identity constraint with the same order.
    await expect(bindStudioStripeOrder(args({ seatId: otherSeat, order: { ...order(), workshopSlug: 'synthetic-other-cohort' } }))).rejects.toMatchObject({ code: '23505' })
    await expect(state.db.query("update workshop_studio_seats set registration_source='ghl_calendar',ghl_calendar_id='fake',ghl_registration_id='fake' where id=$1",[seatId])).rejects.toBeDefined()
    await state.db.query('update workshop_studio_seats set access_version=2 where id=$1',[seatId])
    await expect(state.db.query('update workshop_studio_seats set access_version=1 where id=$1',[seatId])).rejects.toBeDefined()
    await expect(state.db.query('delete from workshop_studio_stripe_owner_refs')).rejects.toBeDefined()
  })
  it('copies caller scope/order before asynchronous native reads', async () => {
    await seat()
    const input = args()
    state.afterRead = async () => { input.order.checkoutSessionId = 'cs_test_replaced'; input.seatId = randomUUID(); input.expectedContactId = 'intruder' }
    await bindStudioStripeOrder(input)
    expect((await state.db.query('select seat_id,checkout_session_id from workshop_studio_stripe_bindings')).rows[0]).toEqual({ seat_id: seatId, checkout_session_id: 'cs_test_one' })
  })
  it('blocks a legacy transfer or insertion into a retained Stripe owner identity', async () => {
    await seat(); await bindStudioStripeOrder(args())
    await transferStudioStripeSeat(args({ newContactId: 'contact-two', evidenceReference: 'approved-away' }))
    const legacy = randomUUID()
    await state.db.query("insert into workshop_studio_seats(id,cohort_id,ghl_calendar_id,ghl_registration_id,ghl_contact_id) values($1,$2,'legacy','legacy-one','legacy-owner')",[legacy,cohortId])
    await expect(transferStudioSeat({ seatId:legacy,ghlContactId:'contact-one',ghlRegistrationId:'legacy-replacement',evidenceReference:'cross-source',now:NOW })).rejects.toBeDefined()
    await expect(state.db.query("insert into workshop_studio_seats(id,cohort_id,ghl_calendar_id,ghl_registration_id,ghl_contact_id) values($1,$2,'legacy','legacy-two','contact-one')",[randomUUID(),cohortId])).rejects.toBeDefined()
    expect((await state.db.query('select ghl_contact_id,access_version from workshop_studio_seats where id=$1',[legacy])).rows[0]).toEqual({ ghl_contact_id:'legacy-owner',access_version:1 })
  })
  it.each([false,true])('rejects a Stripe binding into a current or retired legacy owner (retired=%s)', async retired => {
    const legacy = randomUUID()
    await state.db.query("insert into workshop_studio_seats(id,cohort_id,ghl_calendar_id,ghl_registration_id,ghl_contact_id) values($1,$2,'legacy','legacy-one','contact-one')",[legacy,cohortId])
    if (retired) await transferStudioSeat({ seatId:legacy,ghlContactId:'legacy-new-owner',ghlRegistrationId:'legacy-replacement',evidenceReference:'legacy-away',now:NOW })
    await seat()
    await expect(bindStudioStripeOrder(args())).rejects.toBeDefined()
    expect(await count('workshop_studio_stripe_bindings')).toBe(0)
  })
  it.each([false,true])('backfills pre-migration legacy ownership and fails closed on ambiguous seats (ambiguous=%s)', async ambiguous => {
    const old = new PGlite()
    try {
      for (const name of ['006_workshop_studio.sql','007_workshop_studio_access.sql']) await old.exec(readFileSync(new URL('../db/migrations/'+name,import.meta.url),'utf8'))
      await old.query(`insert into workshop_studio_cohorts(id,workshop_slug,session_starts_at,session_ends_at,access_opens_at,access_expires_at)
        values($1,'synthetic-legacy','2026-12-04T17:00Z','2026-12-04T19:00Z','2026-12-03T17:00Z','2026-12-11T19:00Z')`,[cohortId])
      await old.query("insert into workshop_studio_seats(id,cohort_id,ghl_calendar_id,ghl_registration_id,ghl_contact_id) values($1,$2,'legacy','one','prior-contact')",[seatId,cohortId])
      if (ambiguous) await old.query("insert into workshop_studio_seats(id,cohort_id,ghl_calendar_id,ghl_registration_id,ghl_contact_id) values($1,$2,'legacy','two','prior-contact')",[randomUUID(),cohortId])
      const sql = readFileSync(new URL('../db/migrations/013_workshop_studio_stripe_bindings.sql',import.meta.url),'utf8')
      if (ambiguous) await expect(old.exec(sql)).rejects.toMatchObject({ code:'23505' })
      else {
        await old.exec(sql); await old.exec(sql)
        expect((await old.query('select contact_id,seat_id from workshop_studio_stripe_owner_refs')).rows).toEqual([{ contact_id:'prior-contact',seat_id:seatId }])
      }
    } finally { await old.close() }
  })
})
