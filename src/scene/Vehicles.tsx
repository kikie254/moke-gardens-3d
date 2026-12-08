import { useEffect, useMemo, useRef } from 'react'
import { useFrame } from '@react-three/fiber'
import * as THREE from 'three'
import { EstateLayoutData, Vec3, VehicleRoute } from './estateLayout'
import { simulationStore } from './simulationStore'

interface VehiclesProps {
  layout: EstateLayoutData
  nightFactor: number
  maxVehicles?: number
}

interface SampledPath {
  points: THREE.Vector3[]
  cumLen: number[]
  totalLen: number
  closed: boolean
}

function buildSmoothPath(route: VehicleRoute, cornerRadius = 3.0): SampledPath {
  const raw = route.waypoints.map((p) => new THREE.Vector3(...p))
  const points: THREE.Vector3[] = []

  if (route.closed && raw.length >= 3) {
    const n = raw.length
    for (let i = 0; i < n; i++) {
      const prev = raw[(i - 1 + n) % n]
      const curr = raw[i]
      const next = raw[(i + 1) % n]

      const dPrev = curr.distanceTo(prev)
      const dNext = curr.distanceTo(next)
      const r = Math.min(cornerRadius, dPrev * 0.35, dNext * 0.35)

      const dirIn = new THREE.Vector3().subVectors(curr, prev).normalize()
      const dirOut = new THREE.Vector3().subVectors(next, curr).normalize()

      const pStart = curr.clone().addScaledVector(dirIn, -r)
      const pEnd = curr.clone().addScaledVector(dirOut, r)

      const steps = 6
      for (let s = 0; s <= steps; s++) {
        const t = s / steps
        const omt = 1 - t
        const pt = new THREE.Vector3()
          .addScaledVector(pStart, omt * omt)
          .addScaledVector(curr, 2 * omt * t)
          .addScaledVector(pEnd, t * t)
        points.push(pt)
      }
    }
  } else {
    points.push(...raw)
  }

  const cumLen: number[] = [0]
  let totalLen = 0
  const count = points.length
  const segCount = route.closed ? count : count - 1
  for (let i = 0; i < segCount; i++) {
    const a = points[i]
    const b = points[(i + 1) % count]
    totalLen += a.distanceTo(b)
    cumLen.push(totalLen)
  }

  return { points, cumLen, totalLen, closed: route.closed }
}

function samplePath(
  path: SampledPath,
  dist: number,
  outPos: THREE.Vector3,
  outDir: THREE.Vector3,
) {
  const { points, cumLen, totalLen, closed } = path
  const d = ((dist % totalLen) + totalLen) % totalLen

  let lo = 0
  let hi = cumLen.length - 2
  while (lo < hi) {
    const mid = (lo + hi + 1) >> 1
    if (cumLen[mid] <= d) lo = mid
    else hi = mid - 1
  }

  const segStart = cumLen[lo]
  const segEnd = cumLen[lo + 1]
  const segLen = Math.max(0.0001, segEnd - segStart)
  const alpha = (d - segStart) / segLen

  const pA = points[lo]
  const pB = points[(lo + 1) % points.length]
  outPos.lerpVectors(pA, pB, alpha)

  const lookD = (d + 1.5) % totalLen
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

  if (!closed && lookD < d) {
    outDir.subVectors(pB, pA).normalize()
  } else {
    outDir.subVectors(pAhead, outPos)
    if (outDir.lengthSq() < 1e-6) outDir.subVectors(pB, pA)
    outDir.normalize()
  }
}

type CarVariant = 'sedan' | 'suv' | 'compact'

function CarMesh({
  color,
  variant = 'sedan',
  lightsOn,
  nightFactor,
  onWheelRef,
  onBrakeMatRef,
}: {
  color: string
  variant?: CarVariant
  lightsOn: boolean
  nightFactor: number
  onWheelRef?: (idx: number, el: THREE.Group | null) => void
  onBrakeMatRef?: (el: THREE.MeshStandardMaterial | null) => void
}) {
  const bodyLen = variant === 'suv' ? 4.05 : variant === 'compact' ? 3.35 : 3.85
  const bodyHeight = variant === 'suv' ? 0.62 : 0.48
  const cabinHeight = variant === 'suv' ? 0.56 : 0.44
  const cabinLen = variant === 'suv' ? 2.18 : variant === 'compact' ? 1.65 : 1.75
  const cabinZ = variant === 'suv' ? -0.22 : -0.18
  const wheelZ = bodyLen * 0.32
  const hoodLen = bodyLen * 0.34
  const hoodZ = bodyLen / 2 - hoodLen / 2

  return (
    <group>
      {/* Lower chassis & wheel sills */}
      <mesh position={[0, 0.28, 0]} castShadow>
        <boxGeometry args={[1.58, 0.14, bodyLen - 0.12]} />
        <meshStandardMaterial color="#1d2226" roughness={0.7} />
      </mesh>
      {/* Main sculpted body belt */}
      <mesh position={[0, 0.47, 0]} castShadow receiveShadow>
        <boxGeometry args={[1.64, bodyHeight, bodyLen]} />
        <meshPhysicalMaterial
          color={color}
          metalness={0.5}
          roughness={0.26}
          clearcoat={0.7}
          clearcoatRoughness={0.18}
        />
      </mesh>
      {/* Sloped front hood */}
      <mesh position={[0, 0.49 + bodyHeight * 0.45, hoodZ]} rotation={[0.08, 0, 0]} castShadow>
        <boxGeometry args={[1.52, 0.12, hoodLen]} />
        <meshPhysicalMaterial
          color={color}
          metalness={0.5}
          roughness={0.25}
          clearcoat={0.7}
        />
      </mesh>
      {/* Cabin roof + pillars */}
      <mesh position={[0, 0.48 + bodyHeight / 2 + cabinHeight / 2 - 0.04, cabinZ]} castShadow>
        <boxGeometry args={[1.38, cabinHeight, cabinLen]} />
        <meshPhysicalMaterial color={color} metalness={0.45} roughness={0.28} clearcoat={0.6} />
      </mesh>
      {/* Angled Windshield (+Z) */}
      <mesh
        position={[0, 0.48 + bodyHeight / 2 + cabinHeight * 0.45, cabinZ + cabinLen / 2 + 0.1]}
        rotation={[-0.48, 0, 0]}
      >
        <boxGeometry args={[1.32, cabinHeight * 0.95, 0.06]} />
        <meshPhysicalMaterial color="#1a2c36" roughness={0.08} metalness={0.45} clearcoat={0.9} />
      </mesh>
      {/* Side & rear glass */}
      <mesh position={[0, 0.48 + bodyHeight / 2 + cabinHeight * 0.45, cabinZ]}>
        <boxGeometry args={[1.4, cabinHeight * 0.68, cabinLen + 0.03]} />
        <meshPhysicalMaterial color="#1c2f3a" roughness={0.1} metalness={0.42} />
      </mesh>
      {/* SUV Roof Rails */}
      {variant === 'suv' &&
        [-0.54, 0.54].map((rx) => (
          <mesh key={`rail-${rx}`} position={[rx, 0.48 + bodyHeight / 2 + cabinHeight, cabinZ]}>
            <boxGeometry args={[0.06, 0.06, cabinLen - 0.25]} />
            <meshStandardMaterial color="#343b40" metalness={0.7} roughness={0.3} />
          </mesh>
        ))}
      {/* Side wing mirrors */}
      {[-0.88, 0.88].map((mx) => (
        <mesh key={`mir-${mx}`} position={[mx, 0.72, cabinZ + cabinLen * 0.42]}>
          <boxGeometry args={[0.14, 0.09, 0.12]} />
          <meshStandardMaterial color={color} roughness={0.35} />
        </mesh>
      ))}
      {/* Front bumper & honeycomb grille + license plate */}
      <mesh position={[0, 0.33, bodyLen / 2 + 0.03]}>
        <boxGeometry args={[1.56, 0.2, 0.08]} />
        <meshStandardMaterial color="#1b2024" roughness={0.55} />
      </mesh>
      <mesh position={[0, 0.47, bodyLen / 2 + 0.02]}>
        <boxGeometry args={[0.74, 0.16, 0.04]} />
        <meshStandardMaterial color="#191d20" metalness={0.55} roughness={0.4} />
      </mesh>
      <mesh position={[0, 0.33, bodyLen / 2 + 0.075]}>
        <boxGeometry args={[0.42, 0.09, 0.01]} />
        <meshStandardMaterial color="#eef1f2" roughness={0.5} />
      </mesh>
      {/* Rear bumper & license plate */}
      <mesh position={[0, 0.34, -bodyLen / 2 - 0.03]}>
        <boxGeometry args={[1.56, 0.2, 0.08]} />
        <meshStandardMaterial color="#1b2024" roughness={0.55} />
      </mesh>
      <mesh position={[0, 0.42, -bodyLen / 2 - 0.055]}>
        <boxGeometry args={[0.42, 0.09, 0.01]} />
        <meshStandardMaterial color="#eef1f2" roughness={0.5} />
      </mesh>

      {/* Headlights + subtle night headlight pools */}
      {[-0.56, 0.56].map((hx) => (
        <mesh key={`hl-${hx}`} position={[hx, 0.5, bodyLen / 2 + 0.03]}>
          <boxGeometry args={[0.3, 0.13, 0.04]} />
          <meshStandardMaterial
            color="#fff6df"
            emissive="#fff2c2"
            emissiveIntensity={lightsOn ? 2.8 : 0.15}
          />
        </mesh>
      ))}
      {lightsOn && (
        <mesh
          rotation={[-Math.PI / 2, 0, 0]}
          position={[0, 0.03, bodyLen / 2 + 3.2]}
        >
          <planeGeometry args={[2.2, 6.2]} />
          <meshBasicMaterial
            color="#ffeec2"
            transparent
            opacity={0.14 * nightFactor}
            depthWrite={false}
          />
        </mesh>
      )}

      {/* Dynamic Brake / Taillights (-Z rear) */}
      <mesh position={[0, 0.54, -bodyLen / 2 - 0.03]}>
        <boxGeometry args={[1.25, 0.1, 0.04]} />
        <meshStandardMaterial
          ref={(el) => {
            onBrakeMatRef?.(el)
          }}
          color="#9e1c16"
          emissive="#ff2b1e"
          emissiveIntensity={lightsOn ? 1.8 : 0.25}
        />
      </mesh>

      {/* 4 Wheels with Tires + Alloy Rims */}
      {[
        [-0.8, 0.28, wheelZ],
        [0.8, 0.28, wheelZ],
        [-0.8, 0.28, -wheelZ],
        [0.8, 0.28, -wheelZ],
      ].map(([wx, wy, wz], idx) => (
        <group
          key={`w-${idx}`}
          position={[wx, wy, wz]}
          ref={(el) => {
            onWheelRef?.(idx, el)
          }}
        >
          <mesh rotation={[0, 0, Math.PI / 2]} castShadow>
            <cylinderGeometry args={[0.28, 0.28, 0.2, 16]} />
            <meshStandardMaterial color="#181b1f" roughness={0.82} />
          </mesh>
          <mesh rotation={[0, 0, Math.PI / 2]}>
            <cylinderGeometry args={[0.17, 0.17, 0.21, 12]} />
            <meshStandardMaterial color="#c4c9ce" metalness={0.85} roughness={0.22} />
          </mesh>
        </group>
      ))}
    </group>
  )
}

interface MovingCarSpec {
  id: string
  routeIndex: number
  initialDist: number
  baseSpeed: number
  color: string
  variant: CarVariant
}

const MOVING_CARS: MovingCarSpec[] = [
  { id: 'car-cw-1', routeIndex: 0, initialDist: 8, baseSpeed: 5.2, color: '#d4d6d1', variant: 'sedan' },
  { id: 'car-cw-2', routeIndex: 0, initialDist: 75, baseSpeed: 4.8, color: '#2b5470', variant: 'suv' },
  { id: 'car-cw-3', routeIndex: 0, initialDist: 148, baseSpeed: 5.5, color: '#b54032', variant: 'compact' },
  { id: 'car-cw-4', routeIndex: 0, initialDist: 215, baseSpeed: 5.0, color: '#256c5b', variant: 'sedan' },
  { id: 'car-ccw-1', routeIndex: 1, initialDist: 22, baseSpeed: 5.1, color: '#cfa344', variant: 'compact' },
  { id: 'car-ccw-2', routeIndex: 1, initialDist: 120, baseSpeed: 4.7, color: '#535d64', variant: 'suv' },
  { id: 'car-ccw-3', routeIndex: 1, initialDist: 210, baseSpeed: 5.4, color: '#ebe7de', variant: 'sedan' },
  { id: 'car-ave-e1', routeIndex: 2, initialDist: 20, baseSpeed: 8.6, color: '#9c362c', variant: 'sedan' },
  { id: 'car-ave-e2', routeIndex: 2, initialDist: 125, baseSpeed: 7.9, color: '#3b4a56', variant: 'suv' },
  { id: 'car-ave-w1', routeIndex: 3, initialDist: 45, baseSpeed: 8.4, color: '#cfd3d4', variant: 'compact' },
  { id: 'car-ave-w2', routeIndex: 3, initialDist: 155, baseSpeed: 8.1, color: '#265c52', variant: 'sedan' },
]

export default function Vehicles({
  layout,
  nightFactor,
  maxVehicles = 99,
}: VehiclesProps) {
  const paths = useMemo(
    () =>
      layout.vehicleRoutes.map((r) =>
        buildSmoothPath(r, r.waypoints.length > 2 ? 3.2 : 0),
      ),
    [layout.vehicleRoutes],
  )
  const activeCars = useMemo(
    () =>
      MOVING_CARS.filter((c) => c.routeIndex < layout.vehicleRoutes.length).slice(
        0,
        maxVehicles,
      ),
    [layout.vehicleRoutes.length, maxVehicles],
  )

  const carGroupRefs = useRef<Array<THREE.Group | null>>([])
  const wheelRefsList = useRef<Array<Array<THREE.Group | null>>>(
    MOVING_CARS.map(() => [null, null, null, null]),
  )
  const brakeMatRefs = useRef<Array<THREE.MeshStandardMaterial | null>>([])

  const simState = useRef(
    MOVING_CARS.map((c) => ({
      dist: c.initialDist,
      speed: c.baseSpeed,
      pos: new THREE.Vector3(),
      dir: new THREE.Vector3(0, 0, 1),
    })),
  )

  const tempPos = useMemo(() => new THREE.Vector3(), [])
  const tempDir = useMemo(() => new THREE.Vector3(), [])

  // Register vehicle slots in shared store & clean up when unmounted
  useEffect(() => {
    simulationStore.vehicles = activeCars.map((c) => ({
      id: c.id,
      x: 0,
      y: 0,
      z: 0,
      vx: 0,
      vz: 0,
      radius: 1.55,
      height: 1.7,
    }))
    return () => {
      simulationStore.vehicles = []
    }
  }, [activeCars])

  useFrame((_, delta) => {
    const dt = Math.min(delta, 0.05)
    const lightsOn = nightFactor > 0.15

    for (let rIdx = 0; rIdx < paths.length; rIdx++) {
      const path = paths[rIdx]
      const routeCarIndices: number[] = []
      activeCars.forEach((c, idx) => {
        if (c.routeIndex === rIdx) routeCarIndices.push(idx)
      })

      for (const idx of routeCarIndices) {
        const spec = activeCars[idx]
        const state = simState.current[idx]

        // Sample current position & heading
        samplePath(path, state.dist, tempPos, tempDir)
        state.pos.copy(tempPos)
        state.dir.copy(tempDir)

        // Check gap to car ahead on same route
        let minAheadGap = Infinity
        for (const otherIdx of routeCarIndices) {
          if (otherIdx === idx) continue
          const otherDist = simState.current[otherIdx].dist
          const gap =
            ((otherDist - state.dist) % path.totalLen + path.totalLen) %
            path.totalLen
          if (gap > 0.01 && gap < minAheadGap) {
            minAheadGap = gap
          }
        }

        // Check if player or pedestrian is directly in front of vehicle path
        let hazardSlowdown = 1.0
        const checkHazard = (hx: number, hz: number, hy: number) => {
          if (hy > 1.5) return
          const dx = hx - tempPos.x
          const dz = hz - tempPos.z
          const forwardProj = dx * tempDir.x + dz * tempDir.z
          if (forwardProj > 0.5 && forwardProj < 8.5) {
            const sideDist = Math.abs(dx * -tempDir.z + dz * tempDir.x)
            if (sideDist < 2.2) {
              const factor = Math.max(0, (forwardProj - 3.0) / 5.5)
              if (factor < hazardSlowdown) hazardSlowdown = factor
            }
          }
        }

        checkHazard(
          simulationStore.player.x,
          simulationStore.player.z,
          simulationStore.player.y,
        )
        for (let p = 0; p < simulationStore.pedestrians.length; p++) {
          const ped = simulationStore.pedestrians[p]
          checkHazard(ped.x, ped.z, ped.y)
        }

        const spacingFactor =
          minAheadGap < 12
            ? Math.max(0.15, (minAheadGap - 5.2) / 6.8)
            : 1.0

        const targetSpeed = spec.baseSpeed * Math.min(spacingFactor, hazardSlowdown)
        const isBraking = targetSpeed < spec.baseSpeed * 0.72

        state.speed += (targetSpeed - state.speed) * Math.min(1, dt * 4.5)
        const step = state.speed * dt
        state.dist = (state.dist + step) % path.totalLen

        samplePath(path, state.dist, tempPos, tempDir)
        const grp = carGroupRefs.current[idx]
        if (grp) {
          grp.position.copy(tempPos)
          grp.rotation.y = Math.atan2(tempDir.x, tempDir.z)
        }

        const brakeMat = brakeMatRefs.current[idx]
        if (brakeMat) {
          brakeMat.emissiveIntensity = isBraking ? 3.8 : lightsOn ? 1.8 : 0.2
        }

        // Update shared dynamic obstacle store
        if (simulationStore.vehicles[idx]) {
          simulationStore.vehicles[idx].x = tempPos.x
          simulationStore.vehicles[idx].y = tempPos.y
          simulationStore.vehicles[idx].z = tempPos.z
          simulationStore.vehicles[idx].vx = tempDir.x * state.speed
          simulationStore.vehicles[idx].vz = tempDir.z * state.speed
        }

        const wheelAngle = step / 0.28
        const wheels = wheelRefsList.current[idx]
        for (let w = 0; w < 4; w++) {
          const wm = wheels[w]
          if (wm) wm.rotation.x += wheelAngle
        }
      }
    }
  })

  const lightsOn = nightFactor > 0.15

  return (
    <group name="vehicles-layer">
      {activeCars.map((car, idx) => (
        <group
          key={car.id}
          ref={(el) => {
            carGroupRefs.current[idx] = el
          }}
        >
          <CarMesh
            color={car.color}
            variant={car.variant}
            lightsOn={lightsOn}
            nightFactor={nightFactor}
            onWheelRef={(wIdx, el) => {
              wheelRefsList.current[idx][wIdx] = el
            }}
            onBrakeMatRef={(el) => {
              brakeMatRefs.current[idx] = el
            }}
          />
        </group>
      ))}

      {layout.parkingBays
        .filter((p) => p.occupied)
        .map((bay) => (
        <group
          key={bay.id}
          position={bay.position as Vec3}
          rotation={[0, bay.rotationY, 0]}
        >
          <CarMesh
            color={bay.carColor ?? '#c5c7c4'}
            variant={bay.carVariant ?? 'sedan'}
            lightsOn={false}
            nightFactor={0}
          />
        </group>
      ))}
    </group>
  )
}
