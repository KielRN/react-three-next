import { createHash } from 'node:crypto'
import { fail, STUDIO_LEARNER_CAP_CENTS } from './workshopStudioPolicy.js'
import { studioRequestHash } from './workshopStudioProvider.js'
import { estimateSeedanceReferenceCost } from './workshopStudioPricing.js'

// Exact authenticated account schedule independently matched to the official
// model page November21. A changed/old/ambiguous schedule requires review.
// tests/fixtures/workshop-studio-rate.json retains the public-rate-only response.
const acceptedDescription = '69e4da9c950d05a8bfdc061f718d43bf0fbfacd02206d7bf48eee0b3ce4c8d1a'
export function priceStudioRateDescription({ data, request } = {}) {
  const requestHash = studioRequestHash(request)
  if (!data || Object.keys(data).length !== 2 || data.type !== 'description' || typeof data.pricing_description !== 'string' ||
      data.pricing_description.length > 4096 || request.duration !== 10 || request.resolution !== '720p' ||
      request.aspectRatio !== '16:9' || request.outputFormat !== 'mp4' || request.generateAudio !== false) {
    fail('PROVIDER_RATE_NOT_ACCEPTED', 'This rate response or classroom request has not been accepted.')
  }
  const rateDescriptionSha256 = createHash('sha256').update(data.pricing_description.trim().replace(/\r\n/g, '\n')).digest('hex')
  if (rateDescriptionSha256 !== acceptedDescription) fail('PROVIDER_RATE_NOT_ACCEPTED', 'Provider pricing changed; refresh the accepted rate before submitting.')
  const estimate = estimateSeedanceReferenceCost({ width: 1280, height: 720, referenceDurationMs: 10000, outputDurationMs: 10000 })
  return Object.freeze({ maximumCostCents: STUDIO_LEARNER_CAP_CENTS, estimatedCostCents: estimate.estimatedCents,
    currency: 'USD', source: 'higgsfield_account_rate_description', correlationId: null,
    rateDescriptionSha256, requestHash, providerPriceLocked: false })
}

export function validateStudioRateEvidence({ estimate, request }) {
  // Reconstruct the accepted request contract and compare copied primitives.
  const requestHash=studioRequestHash(request)
  if (request.duration!==10 || request.resolution!=='720p' || request.aspectRatio!=='16:9' ||
      request.outputFormat!=='mp4' || request.generateAudio!==false ||
      estimate.source!=='higgsfield_account_rate_description' || estimate.correlationId!==null ||
      estimate.requestHash!==requestHash || estimate.rateDescriptionSha256!==acceptedDescription ||
      estimate.maximumCostCents!==STUDIO_LEARNER_CAP_CENTS || estimate.estimatedCostCents!==327 ||
      estimate.currency!=='USD' || estimate.providerPriceLocked!==false) {
    fail('INVALID_QUOTE','The authenticated rate evidence does not match the approved shot.')
  }
  return Object.freeze({source:estimate.source,correlationId:null,rateDescriptionSha256:acceptedDescription,
    maximumCostCents:STUDIO_LEARNER_CAP_CENTS,estimatedCostCents:327})
}
