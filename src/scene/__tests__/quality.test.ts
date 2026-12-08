import { describe, expect, it } from 'vitest'
import { getQualityProfile } from '../quality'

describe('quality profile lighting budgets', () => {
  it('limits interior point lights by quality tier', () => {
    expect(getQualityProfile('low').maxInteriorLights).toBe(4)
    expect(getQualityProfile('medium').maxInteriorLights).toBe(8)
    expect(getQualityProfile('high').maxInteriorLights).toBe(16)
  })
})
