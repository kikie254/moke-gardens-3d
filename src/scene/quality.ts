export type QualityTier = 'low' | 'medium' | 'high'
export type QualityPreference = 'auto' | QualityTier

export interface QualityProfile {
  tier: QualityTier
  dpr: [number, number]
  shadowMapSize: number
  textureSize: number
  anisotropy: number
  castDetailShadows: boolean
  usePhysicalGlass: boolean
  maxPointLights: number
  maxInteriorLights: number
  enablePostprocessing: boolean
  enableAO: boolean
  enableBloom: boolean
  enableVignette: boolean
  enableSMAA: boolean
  enableReflector: boolean
  maxVehicles: number
  maxPedestrians: number
  envResolution: number
}

export function getQualityProfile(
  tier: QualityTier,
  prefersReducedMotion = false,
): QualityProfile {
  const isCoarsePointer =
    typeof window !== 'undefined' && Boolean(window.matchMedia?.('(pointer: coarse)').matches)
  if (tier === 'low') {
    return {
      tier,
      dpr: [1, 1],
      shadowMapSize: 512,
      textureSize: 128,
      anisotropy: 2,
      castDetailShadows: false,
      usePhysicalGlass: false,
      maxPointLights: 4,
      maxInteriorLights: 4,
      enablePostprocessing: false,
      enableAO: false,
      enableBloom: false,
      enableVignette: false,
      enableSMAA: false,
      enableReflector: false,
      maxVehicles: 4,
      maxPedestrians: 4,
      envResolution: 64,
    }
  }

  if (tier === 'medium') {
    return {
      tier,
      dpr: [1, 1.35],
      shadowMapSize: 1024,
      textureSize: 256,
      anisotropy: 4,
      castDetailShadows: true,
      usePhysicalGlass: false,
      maxPointLights: 8,
      maxInteriorLights: 8,
      enablePostprocessing: true,
      enableAO: false,
      enableBloom: !prefersReducedMotion,
      enableVignette: true,
      enableSMAA: true,
      enableReflector: false,
      maxVehicles: 8,
      maxPedestrians: 8,
      envResolution: 128,
    }
  }

  return {
    tier,
    dpr: [1, isCoarsePointer ? 1.5 : 1.75],
    shadowMapSize: 2048,
    textureSize: 256,
    anisotropy: 8,
    castDetailShadows: true,
    usePhysicalGlass: true,
    maxPointLights: 16,
    maxInteriorLights: 16,
    enablePostprocessing: true,
    enableAO: true,
    enableBloom: !prefersReducedMotion,
    enableVignette: true,
    enableSMAA: true,
    enableReflector: !isCoarsePointer,
    maxVehicles: 99,
    maxPedestrians: 99,
    envResolution: 256,
  }
}

export function detectInitialQualityTier(): QualityTier {
  if (typeof navigator === 'undefined') return 'medium'
  const cores = navigator.hardwareConcurrency ?? 4
  const mem = (navigator as Navigator & { deviceMemory?: number }).deviceMemory ?? 4
  const isCoarsePointer =
    typeof window !== 'undefined' &&
    Boolean(window.matchMedia?.('(pointer: coarse)').matches)
  const isNarrowScreen =
    typeof window !== 'undefined' && window.innerWidth > 0 && window.innerWidth < 768
  const isMobile = isCoarsePointer || isNarrowScreen

  if (cores <= 4 || mem <= 2 || (isMobile && mem <= 4)) return 'low'
  if (isMobile || cores <= 6 || mem <= 4) return 'medium'
  return 'high'
}
