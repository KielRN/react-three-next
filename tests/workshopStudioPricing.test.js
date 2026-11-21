import { describe, expect, it } from 'vitest'
import { estimateSeedanceReferenceCost } from '../lib/workshopStudioPricing.js'

describe('Seedance 2.5 standard video-reference price checked November 21, 2026', () => {
  const settings = { width: 1280, height: 720, referenceDurationMs: 10000, outputDurationMs: 10000 }

  it('keeps the approved ten-second shot within the unchanged $5 ceiling', () => {
    expect(estimateSeedanceReferenceCost(settings)).toMatchObject({
      estimatedCents: 327, currency: 'USD', fitsLearnerCap: true, authoritativeQuote: false,
    })
  })

  it('charges output duration without adding reference duration', () => {
    for (const referenceDurationMs of [1, 8000, 10000, 30000]) {
      expect(estimateSeedanceReferenceCost({ ...settings, referenceDurationMs }).estimatedCents).toBe(327)
    }
  })

  it('rounds up and flags the first whole-second request beyond the learner budget', () => {
    expect(estimateSeedanceReferenceCost({ ...settings, outputDurationMs: 4000 }).estimatedCents).toBe(131)
    expect(estimateSeedanceReferenceCost({ ...settings, outputDurationMs: 15000 })).toMatchObject({ estimatedCents: 490, fitsLearnerCap: true })
    expect(estimateSeedanceReferenceCost({ ...settings, outputDurationMs: 16000 })).toMatchObject({ estimatedCents: 523, fitsLearnerCap: false })
    expect(estimateSeedanceReferenceCost({ ...settings, outputDurationMs: 30000 }).estimatedCents).toBe(980)
  })

  it('retains the source and date without treating public rates as a live account quote', () => {
    const result = estimateSeedanceReferenceCost(settings)
    expect(result).toMatchObject({ billableOutputSeconds: 10, priceCheckedOn: '2026-11-21', authoritativeQuote: false })
    expect(result.source).toBe('https://open.higgsfield.ai/models/bytedance/seedance-2.5/reference-to-video/playground')
    expect(result).not.toHaveProperty('billableTokens')
  })

  it.each([0, -1, 10.1, Infinity, null, undefined, '10000', 30001])('rejects invalid reference duration %s', (referenceDurationMs) => {
    expect(() => estimateSeedanceReferenceCost({ ...settings, referenceDurationMs })).toThrow()
  })

  it.each([0, 3000, 4001, 31000, Infinity, '10000', null])('rejects unsupported output duration %s', (outputDurationMs) => {
    expect(() => estimateSeedanceReferenceCost({ ...settings, outputDurationMs })).toThrow()
  })

  it('does not reuse the 720p reference rate for unsupported resolutions', () => {
    expect(() => estimateSeedanceReferenceCost({ ...settings, width: 1920, height: 1080 })).toThrow()
    expect(() => estimateSeedanceReferenceCost({ ...settings, width: 854, height: 480 })).toThrow()
  })
})
