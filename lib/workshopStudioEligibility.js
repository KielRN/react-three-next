import { fail,requireUuid,requireTime,requireReference,checkStudioAccess } from './workshopStudioPolicy.js'
import { query,transaction } from './db.js'
import { lockStudioSeat } from './workshopStudioStore.js'
import { observeStudioStripeSeat } from './workshopStudioStripeBindings.js'
import { getStripeWorkshops } from './stripe-workshops.js'
import { getContact } from './ghl.js'
import { getWorkshop } from './workshops.js'
import { studioReadiness } from './workshopStudioFeatures.js'

const reject=()=>fail('REGISTRATION_INELIGIBLE','Current paid registration could not be verified.')

// Internal composition for acceptance tests and future deliberate activation.
// Dependencies come from server code, never request body fields or paid tags.
export function createStudioRegistrationVerifier({observeSeat=observeStudioStripeSeat,readContact=getContact,
  getStripe=getStripeWorkshops,getLocationId=()=>process.env.GHL_LOCATION_ID,clock=()=>new Date()}={}) {
  return async function verify({seatId}={}) {
    requireUuid(seatId)
    const candidate=(await query('select * from workshop_studio_seats where id=$1',[seatId])).rows[0]
    if(!candidate || candidate.registration_source!=='stripe_checkout' || candidate.registration_state!=='eligible' || candidate.revoked_at) reject()
    const scope=Object.freeze({seatId,expectedAccessVersion:candidate.access_version,expectedContactId:candidate.ghl_contact_id})
    const location=getLocationId()
    requireReference(location,'REGISTRATION_INELIGIBLE',128)
    const observed=await observeSeat({...scope,stripe:getStripe(),clock})
    const p=observed?.paymentEvidence
    const payment=Object.freeze({kind:p?.kind,livemode:p?.livemode,checkedAt:p?.checkedAt,
      workshopSlug:p?.workshopSlug,sessionStart:p?.sessionStart,amountPaidCents:p?.amountPaidCents,amountRefundedCents:p?.amountRefundedCents})
    const observation=Object.freeze({kind:observed?.kind,seatId:observed?.seatId,cohortId:observed?.cohortId,
      contactId:observed?.contactId,accessVersion:observed?.accessVersion})
    let contact
    try {contact=await readContact(scope.expectedContactId)} catch {fail('REGISTRATION_VERIFICATION_UNAVAILABLE','Current registration verification is temporarily unavailable.')}
    if(contact?.id!==scope.expectedContactId || contact.locationId!==location || contact.deleted===true) reject()
    return transaction(async client=>{
      const {seat,cohort}=await lockStudioSeat(client,seatId)
      const now=requireTime(clock()),checkedAt=Date.parse(payment.checkedAt)
      if(seat.registration_source!=='stripe_checkout' || seat.ghl_calendar_id!==null || seat.ghl_registration_id!==null ||
          seat.access_version!==scope.expectedAccessVersion || seat.ghl_contact_id!==scope.expectedContactId ||
          seat.registration_state!=='eligible' || observation.kind!=='stripe-seat-observation-v1' ||
          observation.seatId!==seatId || observation.cohortId!==cohort.id || observation.contactId!==seat.ghl_contact_id ||
          observation.accessVersion!==seat.access_version || payment.kind!=='stripe-order-evidence-v1' || payment.livemode!==true ||
          !Number.isFinite(checkedAt) || checkedAt>now.getTime() || now.getTime()-checkedAt>60000 ||
          cohort.workshop_slug!=='ai-video-editing' || payment.workshopSlug!==cohort.workshop_slug ||
          Date.parse(payment.sessionStart)!==new Date(cohort.session_starts_at).getTime() || payment.amountRefundedCents!==0 ||
          payment.amountPaidCents!==getWorkshop(cohort.workshop_slug).priceUSD*100) reject()
      checkStudioAccess(cohort,seat,now)
      return Object.freeze({kind:'stripe-registration-proof-v1',seatId,cohortId:cohort.id,accessVersion:seat.access_version,
        calendarId:null,registrationId:null,contactId:seat.ghl_contact_id,checkedAt:new Date(checkedAt).toISOString()})
    })
  }
}

// Deliberate release boundary. Registration now uses the website's Stripe
// account, not GHL calendar payments. workshopStudioStripeEvidence prepares a
// read-only payment observation; it is NOT a native access grant. Before wiring
// it here, accept persisted account/order/cohort/original-buyer bindings and
// current seat ownership/transfer/refund handling. Never grant from a GHL tag,
// email match, mutable caller binding or historical payment snapshot alone.
export async function verifyStudioRegistration({seatId}={}) {
  if(!studioReadiness().nativePaymentBindingAccepted) fail('ELIGIBILITY_NOT_ACCEPTED', 'Native registration/payment binding has not passed acceptance.')
  return createStudioRegistrationVerifier()({seatId})
}
