export type QualityTier = 'low' | 'medium' | 'high'
export type QualityPreference = 'auto' | QualityTier

export interface QualityProfile {
  tier: QualityTier
  dpr: [number, number]
  shadowMapSize: number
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
  if (tier === 'low') {
    return {
      tier,
      dpr: [1, 1],
      shadowMapSize: 512,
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
    dpr: [1, 1.75],
    shadowMapSize: 2048,
    enablePostprocessing: true,
    enableAO: true,
    enableBloom: !prefersReducedMotion,
    enableVignette: true,
    enableSMAA: true,
    enableReflector: true,
    maxVehicles: 99,
    maxPedestrians: 99,
    envResolution: 256,
  }
}

export function detectInitialQualityTier(): QualityTier {
  if (typeof navigator === 'undefined') return 'medium'
  const cores = navigator.hardwareConcurrency ?? 4
  const mem = (navigator as Navigator & { deviceMemory?: number }).deviceMemory ?? 4
  if (cores <= 4 || mem <= 2) return 'low'
  if (cores <= 6 || mem <= 4) return 'medium'
  return 'high'
}
