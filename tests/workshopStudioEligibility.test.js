import { beforeAll,beforeEach,afterAll,expect,it,vi } from 'vitest'
import { PGlite } from '@electric-sql/pglite'
import { readFileSync } from 'node:fs'
import { randomUUID } from 'node:crypto'
const state=vi.hoisted(()=>({db:null}))
vi.mock('../lib/db.js',()=>({query:(...args)=>state.db.query(...args),transaction:work=>state.db.transaction(client=>work(client))}))
import { createStudioRegistrationVerifier,verifyStudioRegistration } from '../lib/workshopStudioEligibility.js'
import { checkStudioRegistrationProof } from '../lib/workshopStudioPolicy.js'
const NOW=new Date('2026-12-04T18:00:00Z')
let seatId,cohortId,readContact,observe,verify
beforeAll(async()=>{
  state.db=new PGlite()
  for(const file of ['006_workshop_studio.sql','007_workshop_studio_access.sql','008_workshop_studio_submission.sql','009_workshop_studio_quotes.sql','010_workshop_studio_provider.sql','011_workshop_studio_outputs.sql','013_workshop_studio_stripe_bindings.sql']) {
    await state.db.exec(readFileSync(new URL('../db/migrations/'+file,import.meta.url),'utf8'))
  }
},30000)
beforeEach(async()=>{
  await state.db.exec('truncate workshop_studio_cohorts cascade')
  seatId=randomUUID();cohortId=randomUUID()
  await state.db.query(`insert into workshop_studio_cohorts(id,workshop_slug,session_starts_at,session_ends_at,access_opens_at,access_expires_at,paused)
    values($1,'ai-video-editing','2026-12-04T17:00Z','2026-12-04T19:00Z','2026-12-04T17:00Z','2026-12-11T19:00Z',false)`,[cohortId])
  await state.db.query("insert into workshop_studio_seats(id,cohort_id,registration_source,ghl_contact_id,registration_state) values($1,$2,'stripe_checkout','current-owner','eligible')",[seatId,cohortId])
  readContact=vi.fn(async()=>({id:'current-owner',locationId:'expected-location'}))
  observe=vi.fn(async()=>({kind:'stripe-seat-observation-v1',seatId,cohortId,contactId:'current-owner',accessVersion:1,
    paymentEvidence:{kind:'stripe-order-evidence-v1',livemode:true,checkedAt:NOW.toISOString(),workshopSlug:'ai-video-editing',sessionStart:'2026-12-04T17:00Z',amountPaidCents:4900,amountRefundedCents:0}}))
  verify=createStudioRegistrationVerifier({observeSeat:observe,readContact,getStripe:()=>({synthetic:true}),getLocationId:()=> 'expected-location',clock:()=>NOW})
})
afterAll(async()=>{await state.db?.close()})
it('prepares a proof only from a live verified order and native current owner, not caller paid fields',async()=>{
  expect(await verify({seatId,paid:false,contactId:'forged'})).toMatchObject({kind:'stripe-registration-proof-v1',seatId,cohortId,accessVersion:1,contactId:'current-owner',calendarId:null,registrationId:null})
  expect(observe).toHaveBeenCalledWith(expect.objectContaining({seatId,expectedAccessVersion:1,expectedContactId:'current-owner'}))
  expect(readContact).toHaveBeenCalledWith('current-owner')
})
it('retains the actual production deny-all release boundary',async()=>{
  await expect(verifyStudioRegistration({seatId,paid:true})).rejects.toMatchObject({code:'ELIGIBILITY_NOT_ACCEPTED'})
  expect(observe).not.toHaveBeenCalled()
})
it.each([null,{id:'different',locationId:'expected-location'},{id:'current-owner',locationId:'other-location'},{id:'current-owner',locationId:'expected-location',deleted:true}])('rejects missing/deleted/cross-location contacts',async(contact)=>{
  readContact.mockResolvedValueOnce(contact)
  await expect(verify({seatId})).rejects.toMatchObject({code:'REGISTRATION_INELIGIBLE'})
})
it.each([{livemode:false},{checkedAt:'2026-12-04T17:58Z'},{amountRefundedCents:1},{workshopSlug:'ai-marketing'}])('rejects unsuitable payment observations %s',async(change)=>{
  const original=await observe();observe.mockResolvedValueOnce({...original,paymentEvidence:{...original.paymentEvidence,...change}})
  await expect(verify({seatId})).rejects.toMatchObject({code:'REGISTRATION_INELIGIBLE'})
})
it('rechecks ownership after contact I/O and refuses an old epoch',async()=>{
  readContact.mockImplementationOnce(async()=>{
    await state.db.query('update workshop_studio_seats set access_version=2 where id=$1',[seatId])
    return{id:'current-owner',locationId:'expected-location'}
  })
  await expect(verify({seatId})).rejects.toMatchObject({code:'REGISTRATION_INELIGIBLE'})
})
it('refuses pending seats before native reads',async()=>{
  await state.db.query("update workshop_studio_seats set registration_state='pending' where id=$1",[seatId])
  await expect(verify({seatId})).rejects.toMatchObject({code:'REGISTRATION_INELIGIBLE'})
  expect(observe).not.toHaveBeenCalled();expect(readContact).not.toHaveBeenCalled()
})
it('does not reuse a prior contact result after a contact is removed',async()=>{
  await verify({seatId})
  readContact.mockResolvedValueOnce(null)
  await expect(verify({seatId})).rejects.toMatchObject({code:'REGISTRATION_INELIGIBLE'})
  expect(readContact).toHaveBeenCalledTimes(2)
})
it('does not turn an observation or caller-supplied paid flag into a Stripe access proof',async()=>{
  const proof=await verify({seatId})
  const seat=(await state.db.query('select * from workshop_studio_seats where id=$1',[seatId])).rows[0]
  expect(()=>checkStudioRegistrationProof(proof,seat,NOW)).not.toThrow()
  expect(()=>checkStudioRegistrationProof({...proof,kind:'stripe-seat-observation-v1'},seat,NOW)).toThrow()
})
it('rejects a proof that expires while the contact service is slow',async()=>{
  let time=NOW
  const verifier=createStudioRegistrationVerifier({observeSeat:observe,readContact:async()=>{
    time=new Date(NOW.getTime()+61000);return{id:'current-owner',locationId:'expected-location'}
  },getStripe:()=>({synthetic:true}),getLocationId:()=> 'expected-location',clock:()=>time})
  await expect(verifier({seatId})).rejects.toMatchObject({code:'REGISTRATION_INELIGIBLE'})
})
