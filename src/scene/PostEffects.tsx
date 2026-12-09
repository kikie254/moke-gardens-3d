import {
  Bloom,
  EffectComposer,
  N8AO,
  SMAA,
  Vignette,
} from '@react-three/postprocessing'
import { QualityProfile } from './quality'

interface PostEffectsProps {
  profile: QualityProfile
}

export default function PostEffects({ profile }: PostEffectsProps) {
  if (!profile.enablePostprocessing) return null

  if (profile.enableAO && profile.enableBloom) {
    return (
      <EffectComposer multisampling={0}>
        <N8AO aoRadius={1.4} intensity={1.55} distanceFalloff={0.8} halfRes />
        <Bloom
          intensity={0.26}
          luminanceThreshold={1.05}
          luminanceSmoothing={0.2}
          mipmapBlur
        />
        <Vignette offset={0.22} darkness={0.36} />
        <SMAA />
      </EffectComposer>
    )
  }

  if (profile.enableAO) {
    return (
      <EffectComposer multisampling={0}>
        <N8AO aoRadius={1.4} intensity={1.55} distanceFalloff={0.8} halfRes />
        <Vignette offset={0.22} darkness={0.36} />
        <SMAA />
      </EffectComposer>
    )
  }

  if (profile.enableBloom) {
    return (
      <EffectComposer multisampling={0}>
        <Bloom
          intensity={0.22}
          luminanceThreshold={1.08}
          luminanceSmoothing={0.2}
          mipmapBlur
        />
        <Vignette offset={0.22} darkness={0.32} />
        <SMAA />
      </EffectComposer>
    )
  }

  return (
    <EffectComposer multisampling={0}>
      <Vignette offset={0.22} darkness={0.32} />
      <SMAA />
    </EffectComposer>
  )
}
