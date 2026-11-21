import { fail, STUDIO_LEARNER_CAP_CENTS } from './workshopStudioPolicy.js'

// Standard self-serve 720p video-reference rate checked November 21, 2026
// against the model page AND the authenticated /estimate rate description.
// The current price is per output second; reference seconds are not added.
// Planning arithmetic ONLY: this dated rate snapshot is not a live quote,
// provider price lock, funded balance or authority to submit a generation.
export function estimateSeedanceReferenceCost({ width, height, referenceDurationMs, outputDurationMs }) {
  if (width !== 1280 || height !== 720 || !Number.isSafeInteger(referenceDurationMs) || referenceDurationMs < 1 || referenceDurationMs > 30000 ||
      !Number.isSafeInteger(outputDurationMs) || outputDurationMs < 4000 || outputDurationMs > 30000 || outputDurationMs % 1000 !== 0) {
    fail('UNSUPPORTED_PRICE_INPUT', 'Use the prepared 1280x720 shot with bounded verified durations.')
  }
  const billableOutputSeconds = outputDurationMs / 1000
  // USD0.3264/output second =3264/100 cents. Integer arithmetic rounds up
  // the reservation without binary floating-point errors.
  const estimatedCents = Number((BigInt(billableOutputSeconds) * 3264n + 99n) / 100n)
  return { billableOutputSeconds, estimatedCents, currency: 'USD', priceCheckedOn: '2026-11-21',
    fitsLearnerCap: estimatedCents <= STUDIO_LEARNER_CAP_CENTS, authoritativeQuote: false,
    source: 'https://open.higgsfield.ai/models/bytedance/seedance-2.5/reference-to-video/playground' }
}
