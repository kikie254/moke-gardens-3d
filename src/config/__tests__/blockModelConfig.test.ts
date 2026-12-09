import { describe, expect, it } from 'vitest'
import { BlockConfigSchema } from '../schema'

const block = {
  id: 'block-a2',
  number: '02',
  name: 'Jacaranda Residence',
  floors: 8,
  position: [0, 0, -9],
  size: { width: 16, depth: 10 },
  hasExplorableInterior: true,
}

describe('block model configuration', () => {
  it('defaults unverified building representations to concept and not approved', () => {
    const parsed = BlockConfigSchema.parse(block)

    expect(parsed.representation).toBe('concept')
    expect(parsed.architecturalApproval).toBe(false)
  })

  it('accepts an independently configured interior GLB URL', () => {
    const parsed = BlockConfigSchema.parse({
      ...block,
      modelAssets: {
        interiorUrl: '/models/moke-gardens/block-a2/interior/jacaranda-unit-101.glb',
      },
    })

    expect(parsed.modelAssets?.interiorUrl).toBe(
      '/models/moke-gardens/block-a2/interior/jacaranda-unit-101.glb',
    )
  })

  it('preserves the legacy modelUrl field', () => {
    const parsed = BlockConfigSchema.parse({
      ...block,
      modelUrl: '/models/legacy-block.glb',
    })

    expect(parsed.modelUrl).toBe('/models/legacy-block.glb')
  })

  it('rejects an empty model asset URL', () => {
    expect(() =>
      BlockConfigSchema.parse({
        ...block,
        modelAssets: { interiorUrl: '' },
      }),
    ).toThrow()
  })
})
