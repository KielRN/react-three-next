// Privileged internal primitive. Its future caller must independently verify
// the native refund or instructor cancellation first. An evidence string alone
// is not that verification. No route/webhook/access gate invokes this module.
import { transaction } from './db.js'
import { lockStudioSeat } from './workshopStudioStore.js'
import { fail,requireReference,requireTime,requireUuid } from './workshopStudioPolicy.js'

export async function revokeStudioSeat({seatId,expectedAccessVersion,expectedContactId,reason,evidenceReference,clock=()=>new Date()}={}) {
  requireUuid(seatId)
  requireReference(expectedContactId,'INVALID_REFERENCE',128)
  requireReference(evidenceReference,'REGISTRATION_EVIDENCE_REQUIRED')
  if(!Number.isSafeInteger(expectedAccessVersion) || expectedAccessVersion<1 || expectedAccessVersion>=2147483647 ||
      !['cancelled','refunded'].includes(reason) || typeof clock!=='function') fail('INVALID_REVOCATION','A supported current registration transition is required.')
  // Copy caller primitives before asynchronous work; retain global event identity.
  const scope=Object.freeze({seatId,expectedAccessVersion,expectedContactId,reason,evidenceReference})
  return transaction(async client=>{
    const {seat,cohort}=await lockStudioSeat(client,scope.seatId)
    const prior=(await client.query('select * from workshop_studio_revocations where evidence_reference=$1',[scope.evidenceReference])).rows[0]
    if(prior) {
      if(prior.seat_id!==scope.seatId || prior.contact_id!==scope.expectedContactId || prior.from_access_version!==scope.expectedAccessVersion || prior.reason!==scope.reason) {
        fail('REVOCATION_CONFLICT','This event already describes a different registration transition.')
      }
      return Object.freeze({seatId:scope.seatId,accessVersion:prior.to_access_version,replayed:true,historical:true})
    }
    if(seat.access_version!==scope.expectedAccessVersion || seat.ghl_contact_id!==scope.expectedContactId) {
      fail('INVALID_ACCESS','Registration ownership changed; reload the current evidence.')
    }
    if(seat.registration_state==='refunded' && scope.reason!=='refunded') fail('REVOCATION_CONFLICT','A refunded registration cannot be downgraded to a cancellation.')
    const time=requireTime(clock())
    const next=scope.expectedAccessVersion+1
    await client.query('update workshop_studio_seats set registration_state=$2,revoked_at=coalesce(revoked_at,$3),access_version=$4 where id=$1',
      [scope.seatId,scope.reason,time,next])
    await client.query('update workshop_studio_codes set consumed_at=$2 where seat_id=$1 and consumed_at is null',[scope.seatId,time])
    await client.query('update workshop_studio_sessions set revoked_at=$2 where seat_id=$1 and revoked_at is null',[scope.seatId,time])
    await client.query(`insert into workshop_studio_revocations(seat_id,evidence_reference,contact_id,from_access_version,to_access_version,reason,recorded_at)
      values($1,$2,$3,$4,$5,$6,$7)`,[scope.seatId,scope.evidenceReference,scope.expectedContactId,scope.expectedAccessVersion,next,scope.reason,time])
    await client.query(`insert into workshop_studio_events(cohort_id,seat_id,kind,evidence_reference,details,created_at)
      values($1,$2,'registration_revoked',$3,$4,$5)`,[cohort.id,scope.seatId,scope.evidenceReference,
      JSON.stringify({reason:scope.reason,fromAccessVersion:scope.expectedAccessVersion,toAccessVersion:next}),time])
    // Orders, jobs, holds, spent amounts and cohort/access dates are untouched.
    return Object.freeze({seatId:scope.seatId,accessVersion:next,replayed:false,historical:false})
  })
}
