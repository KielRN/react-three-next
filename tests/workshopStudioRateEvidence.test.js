import { describe, expect, it } from 'vitest'
import { readFileSync } from 'node:fs'
import { priceStudioRateDescription } from '../lib/workshopStudioRateEvidence.js'

const description = 'Standard self-serve rates in USD per second of generated video.\n\n- Without video input: 480p: $0.1177; 720p: $0.2647; 1080p: $0.6518.\n- With video input: 480p: $0.1387; 720p: $0.3264; 1080p: $0.7858.\n\nTotal price = selected rate × output duration in seconds. Input video duration is not added to the billed duration. Image or audio references alone use the rate without video input.'
const data = { type: 'description', pricing_description: description }
const request = { model: 'bytedance/seedance-2.5/reference-to-video', prompt: 'One corridor shot.', duration: 10,
  resolution: '720p', aspectRatio: '16:9', outputFormat: 'mp4', generateAudio: false,
  reference: { assetId: 'reference-one', sha256: 'a'.repeat(64) } }

describe('authenticated account rate-description adapter', () => {
  it('separates the expected327cents from the conservative full500cent reservation', () => {
    const result = priceStudioRateDescription({ data, request })
    expect(result).toMatchObject({ maximumCostCents: 500, estimatedCostCents: 327, currency: 'USD',
      source: 'higgsfield_account_rate_description', correlationId: null, providerPriceLocked: false })
    expect(result.rateDescriptionSha256).toMatch(/^[a-f0-9]{64}$/)
    expect(result.requestHash).toMatch(/^[a-f0-9]{64}$/)
  })
  it('accepts the actual captured authenticated response without inventing a provider receipt', () => {
    const record=JSON.parse(readFileSync(new URL('./fixtures/workshop-studio-rate.json',import.meta.url),'utf8'))
    expect(priceStudioRateDescription({ data:record,request }).estimatedCostCents).toBe(327)
  })
  it.each([
    description.replace('$0.3264','$0.5264'), description.replace('USD','EUR'),
    description.replace('is not added','is added'), description+' Fees may apply.',
    '$0.01284 per 1,000 tokens at 480p or 720p', '',
  ])('rejects an unaccepted or ambiguous schedule', (pricing_description) => {
    expect(() => priceStudioRateDescription({ data:{type:'description',pricing_description},request })).toThrow()
  })
  it.each([{ duration: 8 },{resolution:'480p'},{aspectRatio:'9:16'},{outputFormat:'mov'},{generateAudio:true}])('rejects unsupported classroom settings %s', (change) => {
    expect(() => priceStudioRateDescription({ data,request:{...request,...change} })).toThrow()
  })
  it('binds the evidence to exact content rather than accepting a caller quote or added amount', () => {
    expect(priceStudioRateDescription({data,request}).requestHash).not.toBe(priceStudioRateDescription({data,request:{...request,prompt:'Different content'}}).requestHash)
    expect(() => priceStudioRateDescription({data:{...data,usd:'0.01'},request})).toThrow()
    expect(() => priceStudioRateDescription({data:{...data,type:'text'},request})).toThrow()
  })
})
