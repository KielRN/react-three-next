import { beforeAll,beforeEach,afterAll,expect,it,vi } from 'vitest'
import { readFileSync } from 'node:fs'
import { randomUUID } from 'node:crypto'
import { PGlite } from '@electric-sql/pglite'
const state=vi.hoisted(()=>({db:null,failAudit:false}))
vi.mock('../lib/db.js',()=>({transaction:work=>state.db.transaction(client=>work({query:(sql,values)=>{
  if(state.failAudit && sql.includes('insert into workshop_studio_events')) {state.failAudit=false;throw new Error('audit unavailable')}
  return client.query(sql,values)
}}))}))
import { revokeStudioSeat } from '../lib/workshopStudioRevocation.js'
const now=new Date('2026-12-04T18:00:00Z')
let seatId,cohortId,jobId
const revoke=(changes={})=>revokeStudioSeat({seatId,expectedAccessVersion:1,expectedContactId:'contact-one',
  reason:'refunded',evidenceReference:'stripe-refund-event-one',clock:()=>now,...changes})
async function row(table){return (await state.db.query(`select * from ${table}`)).rows[0]}
beforeAll(async()=>{
  state.db=new PGlite()
  for(const name of ['006_workshop_studio.sql','007_workshop_studio_access.sql','008_workshop_studio_submission.sql','009_workshop_studio_quotes.sql','015_workshop_studio_revocations.sql']) {
    const sql=readFileSync(new URL('../db/migrations/'+name,import.meta.url),'utf8');await state.db.exec(sql);await state.db.exec(sql)
  }
},30000)
beforeEach(async()=>{
  state.failAudit=false
  await state.db.exec('truncate workshop_studio_cohorts cascade')
  seatId=randomUUID();cohortId=randomUUID();jobId=randomUUID()
  await state.db.query(`insert into workshop_studio_cohorts(id,workshop_slug,session_starts_at,session_ends_at,access_opens_at,access_expires_at,paused)
    values($1,'ai-video-editing','2026-12-04T17:00Z','2026-12-04T19:00Z','2026-12-04T17:00Z','2026-12-11T19:00Z',false)`,[cohortId])
  await state.db.query(`insert into workshop_studio_seats(id,cohort_id,ghl_calendar_id,ghl_registration_id,ghl_contact_id,registration_state)
    values($1,$2,'legacy-calendar','legacy-registration','contact-one','eligible')`,[seatId,cohortId])
  await state.db.query(`insert into workshop_studio_jobs(id,cohort_id,seat_id,request_key,request_hash,reserved_cents,state,submission_claimed_at)
    values($1,$2,$3,'unknown-request',$4,400,'unknown',$5)`,[jobId,cohortId,seatId,'a'.repeat(64),now])
  await state.db.query(`insert into workshop_studio_codes(seat_id,access_version,code_hash,expires_at) values($1,1,$2,'2026-12-11T19:00Z')`,[seatId,'b'.repeat(64)])
  await state.db.query(`insert into workshop_studio_sessions(token_hash,seat_id,access_version,expires_at) values($1,$2,1,'2026-12-11T19:00Z')`,['c'.repeat(64),seatId])
})
afterAll(async()=>{await state.db?.close()})
it('atomically revokes access while retaining the exact unknown charge and original registration',async()=>{
  const job=await row('workshop_studio_jobs')
  expect(await revoke()).toMatchObject({seatId,accessVersion:2,replayed:false})
  expect(await row('workshop_studio_seats')).toMatchObject({registration_state:'refunded',access_version:2,ghl_registration_id:'legacy-registration',ghl_contact_id:'contact-one',revoked_at:now})
  expect((await row('workshop_studio_codes')).consumed_at).toEqual(now)
  expect((await row('workshop_studio_sessions')).revoked_at).toEqual(now)
  expect(await row('workshop_studio_jobs')).toEqual(job)
})
it('acknowledges the same historical event without incrementing an epoch or minting allowance',async()=>{
  await revoke()
  expect(await revoke()).toMatchObject({seatId,accessVersion:2,replayed:true})
  expect((await row('workshop_studio_seats')).access_version).toBe(2)
  expect((await state.db.query('select count(*)::int as n from workshop_studio_revocations')).rows[0].n).toBe(1)
  expect((await state.db.query('select count(*)::int as n from workshop_studio_seats')).rows[0].n).toBe(1)
})
it.each([{expectedAccessVersion:2},{expectedContactId:'other-contact'},{reason:'credit-redeemed'}])('rejects stale ownership or unsupported state %s',async(change)=>{
  await expect(revoke(change)).rejects.toBeDefined()
  expect((await row('workshop_studio_seats')).access_version).toBe(1)
  expect((await row('workshop_studio_sessions')).revoked_at).toBeNull()
})
it('rejects reuse of one evidence reference for a different revocation reason',async()=>{
  await revoke()
  await expect(revoke({reason:'cancelled'})).rejects.toMatchObject({code:'REVOCATION_CONFLICT'})
})
it('rolls back state, credentials and receipt if the audit cannot be saved',async()=>{
  state.failAudit=true
  await expect(revoke()).rejects.toThrow()
  expect((await row('workshop_studio_seats')).access_version).toBe(1)
  expect((await row('workshop_studio_sessions')).revoked_at).toBeNull()
  expect((await state.db.query('select count(*)::int as n from workshop_studio_revocations')).rows[0].n).toBe(0)
})
it('retains an append-only revocation receipt',async()=>{
  await revoke()
  await expect(state.db.query('delete from workshop_studio_revocations')).rejects.toThrow()
  await expect(state.db.query("update workshop_studio_revocations set reason='cancelled'")).rejects.toThrow()
})
it('never changes a refunded registration back to a cancellation',async()=>{
  await revoke()
  await expect(revoke({expectedAccessVersion:2,reason:'cancelled',evidenceReference:'different-cancellation'})).rejects.toMatchObject({code:'REVOCATION_CONFLICT'})
  expect((await row('workshop_studio_seats')).registration_state).toBe('refunded')
})
