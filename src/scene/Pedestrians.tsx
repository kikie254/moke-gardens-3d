import { useEffect, useMemo, useRef } from 'react'
import { useFrame } from '@react-three/fiber'
import * as THREE from 'three'
import { EstateLayoutData, PedestrianRoute } from './estateLayout'
import { simulationStore } from './simulationStore'

interface SampledPedPath {
  points: THREE.Vector3[]
  cumLen: number[]
  totalLen: number
}

function buildPedPath(route: PedestrianRoute): SampledPedPath {
  const raw = route.waypoints.map((p) => new THREE.Vector3(...p))
  const points: THREE.Vector3[] = []
  const n = raw.length

  for (let i = 0; i < n; i++) {
    const prev = raw[(i - 1 + n) % n]
    const curr = raw[i]
    const next = raw[(i + 1) % n]
    const r = Math.min(0.9, curr.distanceTo(prev) * 0.3, curr.distanceTo(next) * 0.3)

    const dirIn = new THREE.Vector3().subVectors(curr, prev).normalize()
    const dirOut = new THREE.Vector3().subVectors(next, curr).normalize()
    const pStart = curr.clone().addScaledVector(dirIn, -r)
    const pEnd = curr.clone().addScaledVector(dirOut, r)

    for (let s = 0; s <= 4; s++) {
      const t = s / 4
      const omt = 1 - t
      points.push(
        new THREE.Vector3()
          .addScaledVector(pStart, omt * omt)
          .addScaledVector(curr, 2 * omt * t)
          .addScaledVector(pEnd, t * t),
      )
    }
  }

  const cumLen: number[] = [0]
  let totalLen = 0
  for (let i = 0; i < points.length; i++) {
    const a = points[i]
    const b = points[(i + 1) % points.length]
    totalLen += a.distanceTo(b)
    cumLen.push(totalLen)
  }

  return { points, cumLen, totalLen }
}

function samplePedPath(
  path: SampledPedPath,
  dist: number,
  reverse: boolean,
  outPos: THREE.Vector3,
  outDir: THREE.Vector3,
) {
  const { points, cumLen, totalLen } = path
  const d = ((dist % totalLen) + totalLen) % totalLen

  let lo = 0
  let hi = cumLen.length - 2
  while (lo < hi) {
    const mid = (lo + hi + 1) >> 1
    if (cumLen[mid] <= d) lo = mid
    else hi = mid - 1
  }

  const segStart = cumLen[lo]
  const segLen = Math.max(0.0001, cumLen[lo + 1] - segStart)
  const alpha = (d - segStart) / segLen
  const pA = points[lo]
  const pB = points[(lo + 1) % points.length]
  outPos.lerpVectors(pA, pB, alpha)

  const lookStep = reverse ? -0.6 : 0.6
  const lookD = ((d + lookStep) % totalLen + totalLen) % totalLen
  let lLo = 0
  let lHi = cumLen.length - 2
  while (lLo < lHi) {
    const mid = (lLo + lHi + 1) >> 1
    if (cumLen[mid] <= lookD) lLo = mid
    else lHi = mid - 1
  }
  const lAlpha =
    (lookD - cumLen[lLo]) / Math.max(0.0001, cumLen[lLo + 1] - cumLen[lLo])
  const pAhead = new THREE.Vector3().lerpVectors(
    points[lLo],
    points[(lLo + 1) % points.length],
    lAlpha,
  )

  outDir.subVectors(pAhead, outPos)
  if (outDir.lengthSq() < 1e-6) {
    outDir.subVectors(pB, pA)
    if (reverse) outDir.negate()
  }
  outDir.normalize()
}

interface PedestrianSpec {
  id: string
  routeIndex: number
  initialDist: number
  speed: number
  reverse: boolean
  scale: number
  shirtColor: string
  pantsColor: string
  skinColor: string
  hairColor: string
  hasBag: boolean
}

const PEDESTRIANS: PedestrianSpec[] = [
  { id: 'ped-1', routeIndex: 0, initialDist: 5, speed: 1.35, reverse: false, scale: 1.0, shirtColor: '#c95f44', pantsColor: '#2c3d4f', skinColor: '#8d5b3e', hairColor: '#1d1b1b', hasBag: true },
  { id: 'ped-2', routeIndex: 0, initialDist: 28, speed: 1.18, reverse: true, scale: 0.96, shirtColor: '#e4dfd3', pantsColor: '#353e45', skinColor: '#6d442d', hairColor: '#241c17', hasBag: false },
  { id: 'ped-3', routeIndex: 0, initialDist: 56, speed: 1.48, reverse: false, scale: 1.03, shirtColor: '#3e7366', pantsColor: '#262b30', skinColor: '#b5815d', hairColor: '#2d231b', hasBag: false },
  { id: 'ped-4', routeIndex: 0, initialDist: 92, speed: 1.28, reverse: true, scale: 0.98, shirtColor: '#d9a441', pantsColor: '#2e3a47', skinColor: '#7a4b32', hairColor: '#171515', hasBag: true },
  { id: 'ped-5', routeIndex: 0, initialDist: 126, speed: 1.42, reverse: false, scale: 1.01, shirtColor: '#486a8a', pantsColor: '#403b36', skinColor: '#9c6a49', hairColor: '#221d1a', hasBag: false },
  { id: 'ped-6', routeIndex: 1, initialDist: 12, speed: 1.52, reverse: false, scale: 1.02, shirtColor: '#d6784e', pantsColor: '#252c34', skinColor: '#75462e', hairColor: '#1b1817', hasBag: true },
  { id: 'ped-7', routeIndex: 1, initialDist: 65, speed: 1.3, reverse: true, scale: 0.95, shirtColor: '#6e8c73', pantsColor: '#363b40', skinColor: '#a67452', hairColor: '#32261e', hasBag: false },
  { id: 'ped-8', routeIndex: 1, initialDist: 118, speed: 1.45, reverse: false, scale: 1.0, shirtColor: '#dfd9cc', pantsColor: '#2a3744', skinColor: '#693f28', hairColor: '#191716', hasBag: false },
  { id: 'ped-9', routeIndex: 1, initialDist: 175, speed: 1.24, reverse: true, scale: 0.97, shirtColor: '#945263', pantsColor: '#282d33', skinColor: '#8d5b3e', hairColor: '#1f1c1c', hasBag: true },
  { id: 'ped-10', routeIndex: 1, initialDist: 218, speed: 1.56, reverse: false, scale: 1.04, shirtColor: '#3b647d', pantsColor: '#33383d', skinColor: '#ba8866', hairColor: '#2b221a', hasBag: false },
  { id: 'ped-11', routeIndex: 2, initialDist: 10, speed: 1.32, reverse: false, scale: 0.99, shirtColor: '#c29248', pantsColor: '#2d353e', skinColor: '#7e4e34', hairColor: '#1c1a19', hasBag: false },
  { id: 'ped-12', routeIndex: 2, initialDist: 52, speed: 1.22, reverse: true, scale: 0.96, shirtColor: '#507c70', pantsColor: '#272c31', skinColor: '#9d6b4b', hairColor: '#26201c', hasBag: true },
  { id: 'ped-13', routeIndex: 3, initialDist: 18, speed: 1.38, reverse: false, scale: 1.02, shirtColor: '#b95547', pantsColor: '#303942', skinColor: '#6f452d', hairColor: '#1a1817', hasBag: false },
  { id: 'ped-14', routeIndex: 3, initialDist: 64, speed: 1.26, reverse: true, scale: 0.98, shirtColor: '#e0d8c8', pantsColor: '#353c42', skinColor: '#8a583c', hairColor: '#29211b', hasBag: false },
]

interface PedRigRefs {
  root: THREE.Group | null
  body: THREE.Group | null
  leftArm: THREE.Group | null
  rightArm: THREE.Group | null
  leftForearm: THREE.Group | null
  rightForearm: THREE.Group | null
  leftLeg: THREE.Group | null
  rightLeg: THREE.Group | null
  leftShin: THREE.Group | null
  rightShin: THREE.Group | null
}

export default function Pedestrians({
  layout,
  maxPedestrians = 99,
}: {
  layout: EstateLayoutData
  maxPedestrians?: number
}) {
  const paths = useMemo(
    () => layout.pedestrianRoutes.map(buildPedPath),
    [layout.pedestrianRoutes],
  )
  const activePedestrians = useMemo(
    () =>
      PEDESTRIANS.filter((p) => p.routeIndex < layout.pedestrianRoutes.length).slice(
        0,
        maxPedestrians,
      ),
    [layout.pedestrianRoutes.length, maxPedestrians],
  )
  const rigRefs = useRef<PedRigRefs[]>(
    PEDESTRIANS.map(() => ({
      root: null,
      body: null,
      leftArm: null,
      rightArm: null,
      leftForearm: null,
      rightForearm: null,
      leftLeg: null,
      rightLeg: null,
      leftShin: null,
      rightShin: null,
    })),
  )

  const simState = useRef(
    PEDESTRIANS.map((p, idx) => ({
      dist: p.initialDist,
      phase: idx * 1.37,
      curSpeed: p.speed,
    })),
  )

  const tempPos = useMemo(() => new THREE.Vector3(), [])
  const tempDir = useMemo(() => new THREE.Vector3(), [])

  useEffect(() => {
    simulationStore.pedestrians = activePedestrians.map((p) => ({
      id: p.id,
      x: 0,
      y: 0.14,
      z: 0,
      vx: 0,
      vz: 0,
      radius: 0.34,
      height: 1.72,
    }))
    return () => {
      simulationStore.pedestrians = []
    }
  }, [activePedestrians])

  useFrame((_, delta) => {
    const dt = Math.min(delta, 0.05)

    for (let i = 0; i < activePedestrians.length; i++) {
      const spec = activePedestrians[i]
      const path = paths[spec.routeIndex]
      const state = simState.current[i]
      const rig = rigRefs.current[i]

      samplePedPath(path, state.dist, spec.reverse, tempPos, tempDir)

      // Yield briefly if player stands directly in pedestrian's immediate forward cone
      let yieldFactor = 1.0
      const pdx = simulationStore.player.x - tempPos.x
      const pdz = simulationStore.player.z - tempPos.z
      const fwd = pdx * tempDir.x + pdz * tempDir.z
      if (fwd > 0.15 && fwd < 1.35 && simulationStore.player.y < 1.2) {
        const side = Math.abs(pdx * -tempDir.z + pdz * tempDir.x)
        if (side < 0.72) yieldFactor = 0.0
      }

      const targetSpeed = spec.speed * yieldFactor
      state.curSpeed += (targetSpeed - state.curSpeed) * Math.min(1, dt * 8)
      const step = state.curSpeed * dt

      state.dist =
        ((state.dist + (spec.reverse ? -step : step)) % path.totalLen +
          path.totalLen) %
        path.totalLen
      state.phase += step * 4.4

      samplePedPath(path, state.dist, spec.reverse, tempPos, tempDir)

      if (rig.root) {
        rig.root.position.copy(tempPos)
        rig.root.rotation.y = Math.atan2(tempDir.x, tempDir.z)
      }

      if (simulationStore.pedestrians[i]) {
        simulationStore.pedestrians[i].x = tempPos.x
        simulationStore.pedestrians[i].y = tempPos.y
        simulationStore.pedestrians[i].z = tempPos.z
      }

      const strideAmp = Math.min(1, state.curSpeed / spec.speed)
      const swing = Math.sin(state.phase) * 0.52 * strideAmp
      if (rig.leftLeg) rig.leftLeg.rotation.x = swing
      if (rig.rightLeg) rig.rightLeg.rotation.x = -swing
      if (rig.leftShin) rig.leftShin.rotation.x = Math.max(0, -swing * 0.65)
      if (rig.rightShin) rig.rightShin.rotation.x = Math.max(0, swing * 0.65)
      if (rig.leftArm) rig.leftArm.rotation.x = -swing * 0.7
      if (rig.rightArm) rig.rightArm.rotation.x = swing * 0.7
      if (rig.leftForearm) rig.leftForearm.rotation.x = -0.25 - Math.max(0, swing * 0.35)
      if (rig.rightForearm) rig.rightForearm.rotation.x = -0.25 - Math.max(0, -swing * 0.35)
      if (rig.body) rig.body.position.y = Math.abs(Math.cos(state.phase)) * 0.03 * strideAmp
    }
  })

  return (
    <group name="pedestrians-layer">
      {activePedestrians.map((ped, idx) => (
        <group
          key={ped.id}
          ref={(el) => {
            rigRefs.current[idx].root = el
          }}
          scale={[ped.scale, ped.scale, ped.scale]}
        >
          <group
            ref={(el) => {
              rigRefs.current[idx].body = el
            }}
          >
            {/* Head & Neck */}
            <mesh position={[0, 1.57, 0]} castShadow>
              <sphereGeometry args={[0.115, 12, 12]} />
              <meshStandardMaterial color={ped.skinColor} roughness={0.75} />
            </mesh>
            <mesh position={[0, 1.44, 0]}>
              <cylinderGeometry args={[0.048, 0.055, 0.09, 8]} />
              <meshStandardMaterial color={ped.skinColor} roughness={0.75} />
            </mesh>
            {/* Hair */}
            <mesh position={[0, 1.62, -0.015]}>
              <sphereGeometry args={[0.118, 10, 8, 0, Math.PI * 2, 0, Math.PI * 0.58]} />
              <meshStandardMaterial color={ped.hairColor} roughness={0.9} />
            </mesh>

            {/* Torso (shoulders tapered) + Pelvis */}
            <mesh position={[0, 1.21, 0]} castShadow>
              <cylinderGeometry args={[0.165, 0.135, 0.44, 10]} />
              <meshStandardMaterial color={ped.shirtColor} roughness={0.8} />
            </mesh>
            <mesh position={[0, 0.94, 0]} castShadow>
              <boxGeometry args={[0.27, 0.14, 0.17]} />
              <meshStandardMaterial color={ped.pantsColor} roughness={0.85} />
            </mesh>
            {ped.hasBag && (
              <mesh position={[0, 1.18, -0.14]} castShadow>
                <boxGeometry args={[0.24, 0.3, 0.1]} />
                <meshStandardMaterial color="#3c342e" roughness={0.85} />
              </mesh>
            )}

            {/* Left Articulated Arm */}
            <group
              position={[-0.21, 1.38, 0]}
              ref={(el) => {
                rigRefs.current[idx].leftArm = el
              }}
            >
              <mesh position={[0, -0.13, 0]} castShadow>
                <cylinderGeometry args={[0.045, 0.04, 0.26, 8]} />
                <meshStandardMaterial color={ped.shirtColor} roughness={0.8} />
              </mesh>
              <group
                position={[0, -0.26, 0]}
                ref={(el) => {
                  rigRefs.current[idx].leftForearm = el
                }}
              >
                <mesh position={[0, -0.12, 0]} castShadow>
                  <cylinderGeometry args={[0.038, 0.032, 0.24, 8]} />
                  <meshStandardMaterial color={ped.skinColor} roughness={0.75} />
                </mesh>
              </group>
            </group>

            {/* Right Articulated Arm */}
            <group
              position={[0.21, 1.38, 0]}
              ref={(el) => {
                rigRefs.current[idx].rightArm = el
              }}
            >
              <mesh position={[0, -0.13, 0]} castShadow>
                <cylinderGeometry args={[0.045, 0.04, 0.26, 8]} />
                <meshStandardMaterial color={ped.shirtColor} roughness={0.8} />
              </mesh>
              <group
                position={[0, -0.26, 0]}
                ref={(el) => {
                  rigRefs.current[idx].rightForearm = el
                }}
              >
                <mesh position={[0, -0.12, 0]} castShadow>
                  <cylinderGeometry args={[0.038, 0.032, 0.24, 8]} />
                  <meshStandardMaterial color={ped.skinColor} roughness={0.75} />
                </mesh>
              </group>
            </group>

            {/* Left Articulated Leg + Knee + Shoe */}
            <group
              position={[-0.085, 0.88, 0]}
              ref={(el) => {
                rigRefs.current[idx].leftLeg = el
              }}
            >
              <mesh position={[0, -0.21, 0]} castShadow>
                <cylinderGeometry args={[0.062, 0.052, 0.42, 8]} />
                <meshStandardMaterial color={ped.pantsColor} roughness={0.85} />
              </mesh>
              <group
                position={[0, -0.43, 0]}
                ref={(el) => {
                  rigRefs.current[idx].leftShin = el
                }}
              >
                <mesh position={[0, -0.2, 0]} castShadow>
                  <cylinderGeometry args={[0.05, 0.04, 0.4, 8]} />
                  <meshStandardMaterial color={ped.pantsColor} roughness={0.85} />
                </mesh>
                <mesh position={[0, -0.42, 0.035]}>
                  <boxGeometry args={[0.085, 0.06, 0.16]} />
                  <meshStandardMaterial color="#1e2226" roughness={0.7} />
                </mesh>
              </group>
            </group>

            {/* Right Articulated Leg + Knee + Shoe */}
            <group
              position={[0.085, 0.88, 0]}
              ref={(el) => {
                rigRefs.current[idx].rightLeg = el
              }}
            >
              <mesh position={[0, -0.21, 0]} castShadow>
                <cylinderGeometry args={[0.062, 0.052, 0.42, 8]} />
                <meshStandardMaterial color={ped.pantsColor} roughness={0.85} />
              </mesh>
              <group
                position={[0, -0.43, 0]}
                ref={(el) => {
                  rigRefs.current[idx].rightShin = el
                }}
              >
                <mesh position={[0, -0.2, 0]} castShadow>
                  <cylinderGeometry args={[0.05, 0.04, 0.4, 8]} />
                  <meshStandardMaterial color={ped.pantsColor} roughness={0.85} />
                </mesh>
                <mesh position={[0, -0.42, 0.035]}>
                  <boxGeometry args={[0.085, 0.06, 0.16]} />
                  <meshStandardMaterial color="#1e2226" roughness={0.7} />
                </mesh>
              </group>
            </group>
          </group>
        </group>
      ))}
    </group>
  )
}
