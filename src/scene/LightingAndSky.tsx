import { useEffect, useMemo } from 'react'
import { useThree } from '@react-three/fiber'
import { Environment, Lightformer, Stars } from '@react-three/drei'
import * as THREE from 'three'

export interface LightingState {
  nightFactor: number // 0 = daylight, 1 = full night
  daylight: number // 0..1
  skyColor: string
  horizonColor: string
  fogColor: string
  sunPosition: [number, number, number]
  sunColor: string
  sunIntensity: number
  ambientIntensity: number
  ambientColor: string
  hemiSkyColor: string
  hemiGroundColor: string
  hemiIntensity: number
  exposure: number
  phaseLabel: 'NIGHT' | 'EARLY MORNING' | 'MIDDAY' | 'GOLDEN HOUR' | 'SUNSET'
}

function clamp01(v: number) {
  return Math.max(0, Math.min(1, v))
}

function lerpColor(a: string, b: string, t: number): string {
  const c1 = new THREE.Color(a)
  const c2 = new THREE.Color(b)
  return '#' + c1.lerp(c2, clamp01(t)).getHexString()
}

export function computeLighting(hour: number): LightingState {
  let nightFactor = 0
  if (hour < 5.2 || hour >= 19.6) {
    nightFactor = 1
  } else if (hour < 7.4) {
    nightFactor = 1 - (hour - 5.2) / 2.2
  } else if (hour > 17.2) {
    nightFactor = (hour - 17.2) / 2.4
  }

  const daylight = 1 - nightFactor
  const isDaySun = hour >= 5.2 && hour <= 19.2

  const sunT = clamp01((hour - 5.2) / 14.0)
  const sunAngle = sunT * Math.PI
  const sunDist = 115
  const sunX = Math.cos(sunAngle) * sunDist
  const sunY = isDaySun ? Math.max(8, Math.sin(sunAngle) * 92) : 60
  const sunZ = isDaySun ? 36 - Math.sin(sunAngle) * 14 : -38

  let skyColor = '#78add4'
  let horizonColor = '#c9e0ef'
  let sunColor = '#fff4de'

  if (hour < 5.2 || hour >= 19.6) {
    skyColor = '#07111f'
    horizonColor = '#14243b'
    sunColor = '#9ebae6'
  } else if (hour < 7.5) {
    const t = (hour - 5.2) / 2.3
    skyColor =
      t < 0.5
        ? lerpColor('#07111f', '#5c7299', t * 2)
        : lerpColor('#5c7299', '#78add4', (t - 0.5) * 2)
    horizonColor =
      t < 0.5
        ? lerpColor('#14243b', '#e6a57e', t * 2)
        : lerpColor('#e6a57e', '#cfe3ef', (t - 0.5) * 2)
    sunColor = lerpColor('#ff9a59', '#ffefd0', t)
  } else if (hour > 16.5 && hour <= 18.0) {
    const t = (hour - 16.5) / 1.5
    skyColor = lerpColor('#78add4', '#6389b0', t)
    horizonColor = lerpColor('#cfe3ef', '#f0b87a', t)
    sunColor = lerpColor('#fff2d9', '#ffc778', t)
  } else if (hour > 18.0) {
    const t = (hour - 18.0) / 1.6
    skyColor =
      t < 0.5
        ? lerpColor('#6389b0', '#3d4c73', t * 2)
        : lerpColor('#3d4c73', '#07111f', (t - 0.5) * 2)
    horizonColor =
      t < 0.5
        ? lerpColor('#f0b87a', '#d96e52', t * 2)
        : lerpColor('#d96e52', '#14243b', (t - 0.5) * 2)
    sunColor = lerpColor('#ffc778', '#ff6e40', Math.min(1, t * 1.2))
  }

  const fogColor = lerpColor(horizonColor, skyColor, 0.25)

  const sunIntensity = isDaySun
    ? 0.45 + Math.sin(sunAngle) * 2.25 * daylight
    : 0.3

  const ambientIntensity = 0.24 + daylight * 0.4
  const ambientColor = lerpColor('#ffeed6', '#83a4d4', nightFactor)
  const hemiSkyColor = lerpColor('#b9dcf2', '#1b2f4d', nightFactor)
  const hemiGroundColor = lerpColor('#4f6a46', '#111a14', nightFactor)
  const hemiIntensity = 0.3 + daylight * 0.38
  const exposure = 1.0 + nightFactor * 0.14

  let phaseLabel: LightingState['phaseLabel']
  if (hour < 5.5 || hour >= 19.2) phaseLabel = 'NIGHT'
  else if (hour < 9.5) phaseLabel = 'EARLY MORNING'
  else if (hour < 16.5) phaseLabel = 'MIDDAY'
  else if (hour < 17.8) phaseLabel = 'GOLDEN HOUR'
  else phaseLabel = 'SUNSET'

  return {
    nightFactor,
    daylight,
    skyColor,
    horizonColor,
    fogColor,
    sunPosition: [sunX, sunY, sunZ],
    sunColor,
    sunIntensity,
    ambientIntensity,
    ambientColor,
    hemiSkyColor,
    hemiGroundColor,
    hemiIntensity,
    exposure,
    phaseLabel,
  }
}

export default function LightingAndSky({
  hour,
  shadowMapSize = 2048,
  envResolution = 128,
  lowPower = false,
}: {
  hour: number
  shadowMapSize?: number
  envResolution?: number
  lowPower?: boolean
}) {
  const state = useMemo(() => computeLighting(hour), [hour])
  const isNight = state.nightFactor > 0.55
  const { gl } = useThree()

  useEffect(() => {
    gl.toneMappingExposure = state.exposure
  }, [gl, state.exposure])

  // Procedural gradient Sky Dome shader
  const skyShader = useMemo(
    () => ({
      uniforms: {
        uTopColor: { value: new THREE.Color('#78add4') },
        uHorizonColor: { value: new THREE.Color('#c9e0ef') },
        uSunDir: { value: new THREE.Vector3(0, 1, 0) },
        uSunColor: { value: new THREE.Color('#fff4de') },
        uDaylight: { value: 1 },
      },
      vertexShader: `
        varying vec3 vWorldPos;
        void main() {
          vec4 wp = modelMatrix * vec4(position, 1.0);
          vWorldPos = wp.xyz;
          gl_Position = projectionMatrix * viewMatrix * wp;
        }
      `,
      fragmentShader: `
        uniform vec3 uTopColor;
        uniform vec3 uHorizonColor;
        uniform vec3 uSunDir;
        uniform vec3 uSunColor;
        uniform float uDaylight;
        varying vec3 vWorldPos;
        void main() {
          vec3 dir = normalize(vWorldPos);
          float h = clamp(dir.y, 0.0, 1.0);
          vec3 col = mix(uHorizonColor, uTopColor, pow(h, 0.55));
          float sunAmt = max(dot(dir, normalize(uSunDir)), 0.0);
          col += uSunColor * pow(sunAmt, 16.0) * (0.28 + 0.35 * uDaylight);
          gl_FragColor = vec4(col, 1.0);
        }
      `,
    }),
    [],
  )

  useEffect(() => {
    skyShader.uniforms.uTopColor.value.set(state.skyColor)
    skyShader.uniforms.uHorizonColor.value.set(state.horizonColor)
    skyShader.uniforms.uSunDir.value.set(...state.sunPosition).normalize()
    skyShader.uniforms.uSunColor.value.set(state.sunColor)
    skyShader.uniforms.uDaylight.value = state.daylight
  }, [skyShader, state])

  return (
    <>
      <color attach="background" args={[state.skyColor]} />
      <fog attach="fog" args={[state.fogColor, 420, 1000]} />

      {/* Atmospheric gradient sky dome */}
      <mesh>
        <sphereGeometry args={[210, 24, 16]} />
        <shaderMaterial
          args={[skyShader]}
          side={THREE.BackSide}
          depthWrite={false}
        />
      </mesh>

      <ambientLight intensity={state.ambientIntensity} color={state.ambientColor} />
      <hemisphereLight
        args={[state.hemiSkyColor, state.hemiGroundColor, state.hemiIntensity]}
      />

      <directionalLight
        position={state.sunPosition}
        intensity={state.sunIntensity}
        color={state.sunColor}
        castShadow
        shadow-mapSize={[shadowMapSize, shadowMapSize]}
        shadow-bias={-0.00035}
        shadow-normalBias={0.025}
        shadow-camera-left={-75}
        shadow-camera-right={75}
        shadow-camera-top={75}
        shadow-camera-bottom={-75}
        shadow-camera-near={10}
        shadow-camera-far={240}
      />

      {/* Visible Sun or Moon disc */}
      <mesh position={state.sunPosition}>
        <sphereGeometry args={[isNight ? 3.2 : 4.6, 16, 16]} />
        <meshBasicMaterial
          color={isNight ? '#dce8ff' : hour > 17 || hour < 7.5 ? '#ffbd73' : '#fff7dc'}
        />
      </mesh>

      {state.nightFactor > 0.25 && (
        <Stars
          radius={140}
          depth={55}
          count={lowPower ? 600 : 2000}
          factor={3.2}
          fade
          speed={0.4}
        />
      )}

      {/* Procedural offline-safe IBL Environment tied to time of day */}
      <Environment
        resolution={envResolution}
        frames={1}
        key={`${lowPower ? (isNight ? 'night' : 'day') : state.phaseLabel}-${envResolution}`}
      >
        <Lightformer
          form="rect"
          intensity={isNight ? 0.35 : 1.55}
          color={state.skyColor}
          scale={[34, 34, 1]}
          position={[0, 16, 0]}
          rotation={[Math.PI / 2, 0, 0]}
        />
        <Lightformer
          form="rect"
          intensity={isNight ? 0.22 : state.phaseLabel === 'GOLDEN HOUR' || state.phaseLabel === 'SUNSET' ? 1.45 : 1.0}
          color={state.horizonColor}
          scale={[46, 14, 1]}
          position={[20, 4, 20]}
          rotation={[0, -Math.PI / 4, 0]}
        />
        <Lightformer
          form="circle"
          intensity={isNight ? 0.3 : 2.1}
          color={state.sunColor}
          scale={[12, 12, 1]}
          position={state.sunPosition}
        />
        <Lightformer
          form="rect"
          intensity={isNight ? 0.15 : 0.55}
          color={state.hemiGroundColor}
          scale={[40, 40, 1]}
          position={[0, -10, 0]}
          rotation={[-Math.PI / 2, 0, 0]}
        />
      </Environment>
    </>
  )
}
