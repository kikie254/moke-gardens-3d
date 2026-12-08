import { useEffect, useLayoutEffect, useMemo, useRef } from 'react'
import { useFrame } from '@react-three/fiber'
import * as THREE from 'three'
import { EstateLayoutData, ParkingBaySpec, VehicleRoute } from './estateLayout'
import { simulationStore } from './simulationStore'

interface VehiclesProps {
  layout: EstateLayoutData
  nightFactor: number
  maxVehicles?: number
  castDetailShadows?: boolean
  usePhysicalGlass?: boolean
}

interface SampledPath {
  points: THREE.Vector3[]
  cumLen: number[]
  totalLen: number
  closed: boolean
}

const _carAheadPos = new THREE.Vector3()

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
  _carAheadPos.lerpVectors(
    points[lLo],
    points[(lLo + 1) % points.length],
    lAlpha,
  )

  if (!closed && lookD < d) {
    outDir.subVectors(pB, pA).normalize()
  } else {
    outDir.subVectors(_carAheadPos, outPos)
    if (outDir.lengthSq() < 1e-6) outDir.subVectors(pB, pA)
    outDir.normalize()
  }
}

type CarVariant = 'sedan' | 'suv' | 'compact'

interface CarDimensions {
  bodyLen: number
  bodyHeight: number
  cabinHeight: number
  cabinLen: number
  cabinZ: number
  wheelZ: number
  hoodLen: number
  hoodZ: number
}

function getCarDimensions(variant: CarVariant): CarDimensions {
  const bodyLen = variant === 'suv' ? 4.05 : variant === 'compact' ? 3.35 : 3.85
  const bodyHeight = variant === 'suv' ? 0.62 : 0.48
  const cabinHeight = variant === 'suv' ? 0.56 : 0.44
  const cabinLen = variant === 'suv' ? 2.18 : variant === 'compact' ? 1.65 : 1.75
  const cabinZ = variant === 'suv' ? -0.22 : -0.18
  const wheelZ = bodyLen * 0.32
  const hoodLen = bodyLen * 0.34
  const hoodZ = bodyLen / 2 - hoodLen / 2
  return {
    bodyLen,
    bodyHeight,
    cabinHeight,
    cabinLen,
    cabinZ,
    wheelZ,
    hoodLen,
    hoodZ,
  }
}

interface SharedCarResources {
  boxGeo: THREE.BoxGeometry
  tireGeo: THREE.CylinderGeometry
  rimGeo: THREE.CylinderGeometry
  headlightBeamGeo: THREE.PlaneGeometry
  chassisMat: THREE.MeshStandardMaterial
  trimMat: THREE.MeshStandardMaterial
  plateMat: THREE.MeshStandardMaterial
  tireMat: THREE.MeshStandardMaterial
  rimMat: THREE.MeshStandardMaterial
  windshieldMat: THREE.Material
  sideGlassMat: THREE.Material
  headlightOffMat: THREE.MeshStandardMaterial
  headlightOnMat: THREE.MeshStandardMaterial
  headlightBeamMat: THREE.MeshBasicMaterial
}

function createSharedCarResources(usePhysicalGlass: boolean): SharedCarResources {
  const tireGeo = new THREE.CylinderGeometry(0.28, 0.28, 0.2, 16)
  tireGeo.rotateZ(Math.PI / 2)
  const rimGeo = new THREE.CylinderGeometry(0.17, 0.17, 0.21, 12)
  rimGeo.rotateZ(Math.PI / 2)
  return {
    boxGeo: new THREE.BoxGeometry(1, 1, 1),
    tireGeo,
    rimGeo,
    headlightBeamGeo: new THREE.PlaneGeometry(2.2, 6.2),
    chassisMat: new THREE.MeshStandardMaterial({ color: '#1d2226', roughness: 0.7 }),
    trimMat: new THREE.MeshStandardMaterial({ color: '#1b2024', roughness: 0.55 }),
    plateMat: new THREE.MeshStandardMaterial({ color: '#eef1f2', roughness: 0.5 }),
    tireMat: new THREE.MeshStandardMaterial({ color: '#181b1f', roughness: 0.82 }),
    rimMat: new THREE.MeshStandardMaterial({ color: '#c4c9ce', metalness: 0.85, roughness: 0.22 }),
    windshieldMat: usePhysicalGlass
      ? new THREE.MeshPhysicalMaterial({
          color: '#1a2c36',
          roughness: 0.08,
          metalness: 0.45,
          clearcoat: 0.9,
        })
      : new THREE.MeshStandardMaterial({
          color: '#1a2c36',
          roughness: 0.1,
          metalness: 0.55,
        }),
    sideGlassMat: usePhysicalGlass
      ? new THREE.MeshPhysicalMaterial({
          color: '#1c2f3a',
          roughness: 0.1,
          metalness: 0.42,
        })
      : new THREE.MeshStandardMaterial({
          color: '#1c2f3a',
          roughness: 0.12,
          metalness: 0.5,
        }),
    headlightOffMat: new THREE.MeshStandardMaterial({
      color: '#fff6df',
      emissive: '#fff2c2',
      emissiveIntensity: 0.15,
    }),
    headlightOnMat: new THREE.MeshStandardMaterial({
      color: '#fff6df',
      emissive: '#fff2c2',
      emissiveIntensity: 2.8,
    }),
    headlightBeamMat: new THREE.MeshBasicMaterial({
      color: '#ffeec2',
      transparent: true,
      opacity: 0.14,
      depthWrite: false,
    }),
  }
}

function InstancedParkedCars({
  bays,
  shared,
  castDetailShadows,
  usePhysicalGlass,
}: {
  bays: ParkingBaySpec[]
  shared: SharedCarResources
  castDetailShadows: boolean
  usePhysicalGlass: boolean
}) {
  const chassisRef = useRef<THREE.InstancedMesh>(null)
  const paintedRef = useRef<THREE.InstancedMesh>(null)
  const windshieldRef = useRef<THREE.InstancedMesh>(null)
  const sideGlassRef = useRef<THREE.InstancedMesh>(null)
  const trimRef = useRef<THREE.InstancedMesh>(null)
  const plateRef = useRef<THREE.InstancedMesh>(null)
  const headlightRef = useRef<THREE.InstancedMesh>(null)
  const taillightRef = useRef<THREE.InstancedMesh>(null)
  const tireRef = useRef<THREE.InstancedMesh>(null)
  const rimRef = useRef<THREE.InstancedMesh>(null)

  const counts = useMemo(() => {
    const suvCount = bays.filter((b) => (b.carVariant ?? 'sedan') === 'suv').length
    return {
      cars: bays.length,
      painted: bays.length * 5,
      trim: bays.length * 3 + suvCount * 2,
      plates: bays.length * 2,
      headlights: bays.length * 2,
      wheels: bays.length * 4,
    }
  }, [bays])

  const parkedPaintMat = useMemo(
    () =>
      usePhysicalGlass
        ? new THREE.MeshPhysicalMaterial({
            color: '#ffffff',
            metalness: 0.48,
            roughness: 0.26,
            clearcoat: 0.68,
            clearcoatRoughness: 0.18,
          })
        : new THREE.MeshStandardMaterial({
            color: '#ffffff',
            metalness: 0.48,
            roughness: 0.28,
          }),
    [usePhysicalGlass],
  )
  const parkedHeadlightMat = useMemo(
    () =>
      new THREE.MeshStandardMaterial({
        color: '#fff6df',
        emissive: '#fff2c2',
        emissiveIntensity: 0.15,
      }),
    [],
  )
  const parkedTaillightMat = useMemo(
    () =>
      new THREE.MeshStandardMaterial({
        color: '#9e1c16',
        emissive: '#ff2b1e',
        emissiveIntensity: 0.25,
      }),
    [],
  )

  useEffect(() => {
    return () => {
      parkedPaintMat.dispose()
      parkedHeadlightMat.dispose()
      parkedTaillightMat.dispose()
    }
  }, [parkedPaintMat, parkedHeadlightMat, parkedTaillightMat])

  useLayoutEffect(() => {
    if (bays.length === 0) return

    const parent = new THREE.Object3D()
    const child = new THREE.Object3D()
    const mat4 = new THREE.Matrix4()
    const paintColor = new THREE.Color()

    const setPart = (
      mesh: THREE.InstancedMesh | null,
      idx: number,
      px: number,
      py: number,
      pz: number,
      sx: number,
      sy: number,
      sz: number,
      rx = 0,
    ) => {
      if (!mesh) return
      child.position.set(px, py, pz)
      child.rotation.set(rx, 0, 0)
      child.scale.set(sx, sy, sz)
      child.updateMatrix()
      mat4.multiplyMatrices(parent.matrix, child.matrix)
      mesh.setMatrixAt(idx, mat4)
    }

    let paintedIdx = 0
    let trimIdx = 0
    let plateIdx = 0
    let hlIdx = 0
    let wheelIdx = 0

    bays.forEach((bay, i) => {
      const variant = bay.carVariant ?? 'sedan'
      const d = getCarDimensions(variant)
      parent.position.set(...bay.position)
      parent.rotation.set(0, bay.rotationY, 0)
      parent.scale.set(1, 1, 1)
      parent.updateMatrix()

      paintColor.set(bay.carColor ?? '#c5c7c4')

      setPart(chassisRef.current, i, 0, 0.28, 0, 1.58, 0.14, d.bodyLen - 0.12)

      // 5 painted parts per car
      const paintedParts: Array<[number, number, number, number, number, number, number]> = [
        [0, 0.47, 0, 1.64, d.bodyHeight, d.bodyLen, 0],
        [0, 0.49 + d.bodyHeight * 0.45, d.hoodZ, 1.52, 0.12, d.hoodLen, 0.08],
        [0, 0.48 + d.bodyHeight / 2 + d.cabinHeight / 2 - 0.04, d.cabinZ, 1.38, d.cabinHeight, d.cabinLen, 0],
        [-0.88, 0.72, d.cabinZ + d.cabinLen * 0.42, 0.14, 0.09, 0.12, 0],
        [0.88, 0.72, d.cabinZ + d.cabinLen * 0.42, 0.14, 0.09, 0.12, 0],
      ]
      for (const [px, py, pz, sx, sy, sz, rx] of paintedParts) {
        setPart(paintedRef.current, paintedIdx, px, py, pz, sx, sy, sz, rx)
        paintedRef.current?.setColorAt(paintedIdx, paintColor)
        paintedIdx++
      }

      setPart(
        windshieldRef.current,
        i,
        0,
        0.48 + d.bodyHeight / 2 + d.cabinHeight * 0.45,
        d.cabinZ + d.cabinLen / 2 + 0.1,
        1.32,
        d.cabinHeight * 0.95,
        0.06,
        -0.48,
      )
      setPart(
        sideGlassRef.current,
        i,
        0,
        0.48 + d.bodyHeight / 2 + d.cabinHeight * 0.45,
        d.cabinZ,
        1.4,
        d.cabinHeight * 0.68,
        d.cabinLen + 0.03,
      )

      setPart(trimRef.current, trimIdx++, 0, 0.33, d.bodyLen / 2 + 0.03, 1.56, 0.2, 0.08)
      setPart(trimRef.current, trimIdx++, 0, 0.47, d.bodyLen / 2 + 0.02, 0.74, 0.16, 0.04)
      setPart(trimRef.current, trimIdx++, 0, 0.34, -d.bodyLen / 2 - 0.03, 1.56, 0.2, 0.08)
      if (variant === 'suv') {
        setPart(trimRef.current, trimIdx++, -0.54, 0.48 + d.bodyHeight / 2 + d.cabinHeight, d.cabinZ, 0.06, 0.06, d.cabinLen - 0.25)
        setPart(trimRef.current, trimIdx++, 0.54, 0.48 + d.bodyHeight / 2 + d.cabinHeight, d.cabinZ, 0.06, 0.06, d.cabinLen - 0.25)
      }

      setPart(plateRef.current, plateIdx++, 0, 0.33, d.bodyLen / 2 + 0.075, 0.42, 0.09, 0.01)
      setPart(plateRef.current, plateIdx++, 0, 0.42, -d.bodyLen / 2 - 0.055, 0.42, 0.09, 0.01)

      setPart(headlightRef.current, hlIdx++, -0.56, 0.5, d.bodyLen / 2 + 0.03, 0.3, 0.13, 0.04)
      setPart(headlightRef.current, hlIdx++, 0.56, 0.5, d.bodyLen / 2 + 0.03, 0.3, 0.13, 0.04)

      setPart(taillightRef.current, i, 0, 0.54, -d.bodyLen / 2 - 0.03, 1.25, 0.1, 0.04)

      const wheelCoords: Array<[number, number, number]> = [
        [-0.8, 0.28, d.wheelZ],
        [0.8, 0.28, d.wheelZ],
        [-0.8, 0.28, -d.wheelZ],
        [0.8, 0.28, -d.wheelZ],
      ]
      for (const [wx, wy, wz] of wheelCoords) {
        setPart(tireRef.current, wheelIdx, wx, wy, wz, 1, 1, 1)
        setPart(rimRef.current, wheelIdx, wx, wy, wz, 1, 1, 1)
        wheelIdx++
      }
    })

    const refs = [
      chassisRef,
      paintedRef,
      windshieldRef,
      sideGlassRef,
      trimRef,
      plateRef,
      headlightRef,
      taillightRef,
      tireRef,
      rimRef,
    ]
    refs.forEach((r) => {
      if (r.current) {
        r.current.instanceMatrix.needsUpdate = true
        r.current.computeBoundingSphere()
      }
    })
    if (paintedRef.current?.instanceColor) {
      paintedRef.current.instanceColor.needsUpdate = true
    }
  }, [bays])

  if (bays.length === 0) return null

  return (
    <group name="parked-cars-instanced">
      <instancedMesh
        ref={chassisRef}
        args={[shared.boxGeo, shared.chassisMat, counts.cars]}
        castShadow={castDetailShadows}
      />
      <instancedMesh
        ref={paintedRef}
        args={[shared.boxGeo, parkedPaintMat, counts.painted]}
        castShadow={castDetailShadows}
        receiveShadow
      />
      <instancedMesh
        ref={windshieldRef}
        args={[shared.boxGeo, shared.windshieldMat, counts.cars]}
      />
      <instancedMesh
        ref={sideGlassRef}
        args={[shared.boxGeo, shared.sideGlassMat, counts.cars]}
      />
      <instancedMesh
        ref={trimRef}
        args={[shared.boxGeo, shared.trimMat, counts.trim]}
      />
      <instancedMesh
        ref={plateRef}
        args={[shared.boxGeo, shared.plateMat, counts.plates]}
      />
      <instancedMesh
        ref={headlightRef}
        args={[shared.boxGeo, parkedHeadlightMat, counts.headlights]}
      />
      <instancedMesh
        ref={taillightRef}
        args={[shared.boxGeo, parkedTaillightMat, counts.cars]}
      />
      <instancedMesh
        ref={tireRef}
        args={[shared.tireGeo, shared.tireMat, counts.wheels]}
        castShadow={castDetailShadows}
      />
      <instancedMesh
        ref={rimRef}
        args={[shared.rimGeo, shared.rimMat, counts.wheels]}
      />
    </group>
  )
}

function CarMesh({
  color,
  variant = 'sedan',
  lightsOn,
  shared,
  castDetailShadows,
  usePhysicalGlass,
  onWheelRef,
  onBrakeMatRef,
}: {
  color: string
  variant?: CarVariant
  lightsOn: boolean
  shared: SharedCarResources
  castDetailShadows: boolean
  usePhysicalGlass: boolean
  onWheelRef?: (idx: number, el: THREE.Group | null) => void
  onBrakeMatRef?: (el: THREE.MeshStandardMaterial | null) => void
}) {
  const d = getCarDimensions(variant)

  const paintMat = useMemo(
    () =>
      usePhysicalGlass
        ? new THREE.MeshPhysicalMaterial({
            color,
            metalness: 0.5,
            roughness: 0.26,
            clearcoat: 0.7,
            clearcoatRoughness: 0.18,
          })
        : new THREE.MeshStandardMaterial({
            color,
            metalness: 0.5,
            roughness: 0.28,
          }),
    [color, usePhysicalGlass],
  )

  useEffect(() => {
    return () => {
      paintMat.dispose()
    }
  }, [paintMat])

  return (
    <group>
      <mesh
        position={[0, 0.28, 0]}
        scale={[1.58, 0.14, d.bodyLen - 0.12]}
        geometry={shared.boxGeo}
        material={shared.chassisMat}
        castShadow={castDetailShadows}
      />
      <mesh
        position={[0, 0.47, 0]}
        scale={[1.64, d.bodyHeight, d.bodyLen]}
        geometry={shared.boxGeo}
        material={paintMat}
        castShadow={castDetailShadows}
        receiveShadow
      />
      <mesh
        position={[0, 0.49 + d.bodyHeight * 0.45, d.hoodZ]}
        rotation={[0.08, 0, 0]}
        scale={[1.52, 0.12, d.hoodLen]}
        geometry={shared.boxGeo}
        material={paintMat}
        castShadow={castDetailShadows}
      />
      <mesh
        position={[0, 0.48 + d.bodyHeight / 2 + d.cabinHeight / 2 - 0.04, d.cabinZ]}
        scale={[1.38, d.cabinHeight, d.cabinLen]}
        geometry={shared.boxGeo}
        material={paintMat}
        castShadow={castDetailShadows}
      />
      <mesh
        position={[0, 0.48 + d.bodyHeight / 2 + d.cabinHeight * 0.45, d.cabinZ + d.cabinLen / 2 + 0.1]}
        rotation={[-0.48, 0, 0]}
        scale={[1.32, d.cabinHeight * 0.95, 0.06]}
        geometry={shared.boxGeo}
        material={shared.windshieldMat}
      />
      <mesh
        position={[0, 0.48 + d.bodyHeight / 2 + d.cabinHeight * 0.45, d.cabinZ]}
        scale={[1.4, d.cabinHeight * 0.68, d.cabinLen + 0.03]}
        geometry={shared.boxGeo}
        material={shared.sideGlassMat}
      />
      {variant === 'suv' &&
        [-0.54, 0.54].map((rx) => (
          <mesh
            key={`rail-${rx}`}
            position={[rx, 0.48 + d.bodyHeight / 2 + d.cabinHeight, d.cabinZ]}
            scale={[0.06, 0.06, d.cabinLen - 0.25]}
            geometry={shared.boxGeo}
            material={shared.trimMat}
          />
        ))}
      {[-0.88, 0.88].map((mx) => (
        <mesh
          key={`mir-${mx}`}
          position={[mx, 0.72, d.cabinZ + d.cabinLen * 0.42]}
          scale={[0.14, 0.09, 0.12]}
          geometry={shared.boxGeo}
          material={paintMat}
        />
      ))}
      <mesh
        position={[0, 0.33, d.bodyLen / 2 + 0.03]}
        scale={[1.56, 0.2, 0.08]}
        geometry={shared.boxGeo}
        material={shared.trimMat}
      />
      <mesh
        position={[0, 0.47, d.bodyLen / 2 + 0.02]}
        scale={[0.74, 0.16, 0.04]}
        geometry={shared.boxGeo}
        material={shared.trimMat}
      />
      <mesh
        position={[0, 0.33, d.bodyLen / 2 + 0.075]}
        scale={[0.42, 0.09, 0.01]}
        geometry={shared.boxGeo}
        material={shared.plateMat}
      />
      <mesh
        position={[0, 0.34, -d.bodyLen / 2 - 0.03]}
        scale={[1.56, 0.2, 0.08]}
        geometry={shared.boxGeo}
        material={shared.trimMat}
      />
      <mesh
        position={[0, 0.42, -d.bodyLen / 2 - 0.055]}
        scale={[0.42, 0.09, 0.01]}
        geometry={shared.boxGeo}
        material={shared.plateMat}
      />

      {[-0.56, 0.56].map((hx) => (
        <mesh
          key={`hl-${hx}`}
          position={[hx, 0.5, d.bodyLen / 2 + 0.03]}
          scale={[0.3, 0.13, 0.04]}
          geometry={shared.boxGeo}
          material={lightsOn ? shared.headlightOnMat : shared.headlightOffMat}
        />
      ))}
      {lightsOn && (
        <mesh
          rotation={[-Math.PI / 2, 0, 0]}
          position={[0, 0.03, d.bodyLen / 2 + 3.2]}
          geometry={shared.headlightBeamGeo}
          material={shared.headlightBeamMat}
        />
      )}

      <mesh
        position={[0, 0.54, -d.bodyLen / 2 - 0.03]}
        scale={[1.25, 0.1, 0.04]}
        geometry={shared.boxGeo}
      >
        <meshStandardMaterial
          ref={(el) => {
            onBrakeMatRef?.(el)
          }}
          color="#9e1c16"
          emissive="#ff2b1e"
          emissiveIntensity={lightsOn ? 1.8 : 0.25}
        />
      </mesh>

      {[
        [-0.8, 0.28, d.wheelZ],
        [0.8, 0.28, d.wheelZ],
        [-0.8, 0.28, -d.wheelZ],
        [0.8, 0.28, -d.wheelZ],
      ].map(([wx, wy, wz], idx) => (
        <group
          key={`w-${idx}`}
          position={[wx, wy, wz]}
          ref={(el) => {
            onWheelRef?.(idx, el)
          }}
        >
          <mesh geometry={shared.tireGeo} material={shared.tireMat} castShadow={castDetailShadows} />
          <mesh geometry={shared.rimGeo} material={shared.rimMat} />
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
  castDetailShadows = true,
  usePhysicalGlass = true,
}: VehiclesProps) {
  const shared = useMemo(() => createSharedCarResources(usePhysicalGlass), [usePhysicalGlass])

  useEffect(() => {
    shared.headlightBeamMat.opacity = 0.14 * nightFactor
  }, [shared, nightFactor])

  useEffect(() => {
    return () => {
      shared.boxGeo.dispose()
      shared.tireGeo.dispose()
      shared.rimGeo.dispose()
      shared.headlightBeamGeo.dispose()
      shared.chassisMat.dispose()
      shared.trimMat.dispose()
      shared.plateMat.dispose()
      shared.tireMat.dispose()
      shared.rimMat.dispose()
      shared.windshieldMat.dispose()
      shared.sideGlassMat.dispose()
      shared.headlightOffMat.dispose()
      shared.headlightOnMat.dispose()
      shared.headlightBeamMat.dispose()
    }
  }, [shared])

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
  const routeCarGroups = useMemo(() => {
    const groups: number[][] = paths.map(() => [])
    activeCars.forEach((c, idx) => {
      groups[c.routeIndex]?.push(idx)
    })
    return groups
  }, [paths, activeCars])
  const occupiedBays = useMemo(
    () => layout.parkingBays.filter((p) => p.occupied),
    [layout.parkingBays],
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
    const dt = Math.min(delta, 1 / 30)
    const lightsOn = nightFactor > 0.15
    const player = simulationStore.player
    const peds = simulationStore.pedestrians

    for (let rIdx = 0; rIdx < paths.length; rIdx++) {
      const path = paths[rIdx]
      const routeCarIndices = routeCarGroups[rIdx]

      for (let k = 0; k < routeCarIndices.length; k++) {
        const idx = routeCarIndices[k]
        const spec = activeCars[idx]
        const state = simState.current[idx]
        if (!path.closed) {
          state.dist = Math.min(state.dist, Math.max(0, path.totalLen - 1e-4))
        }

        samplePath(path, state.dist, tempPos, tempDir)
        state.pos.copy(tempPos)
        state.dir.copy(tempDir)

        let minAheadGap = Infinity
        for (let m = 0; m < routeCarIndices.length; m++) {
          const otherIdx = routeCarIndices[m]
          if (otherIdx === idx) continue
          const otherDist = simState.current[otherIdx].dist
          const gap =
            ((otherDist - state.dist) % path.totalLen + path.totalLen) %
            path.totalLen
          if (gap > 0.01 && gap < minAheadGap) {
            minAheadGap = gap
          }
        }

        let hazardSlowdown = 1.0
        if (player.y <= 1.5) {
          const dx = player.x - tempPos.x
          const dz = player.z - tempPos.z
          const forwardProj = dx * tempDir.x + dz * tempDir.z
          if (forwardProj > 0.5 && forwardProj < 8.5) {
            const sideDist = Math.abs(dx * -tempDir.z + dz * tempDir.x)
            if (sideDist < 2.2) {
              const factor = Math.max(0, (forwardProj - 3.0) / 5.5)
              if (factor < hazardSlowdown) hazardSlowdown = factor
            }
          }
        }
        for (let p = 0; p < peds.length; p++) {
          const ped = peds[p]
          if (ped.y > 1.5) continue
          const dx = ped.x - tempPos.x
          const dz = ped.z - tempPos.z
          const forwardProj = dx * tempDir.x + dz * tempDir.z
          if (forwardProj > 0.5 && forwardProj < 8.5) {
            const sideDist = Math.abs(dx * -tempDir.z + dz * tempDir.x)
            if (sideDist < 2.2) {
              const factor = Math.max(0, (forwardProj - 3.0) / 5.5)
              if (factor < hazardSlowdown) hazardSlowdown = factor
            }
          }
        }

        const spacingFactor =
          minAheadGap < 12
            ? Math.max(0.15, (minAheadGap - 5.2) / 6.8)
            : 1.0

        const targetSpeed = spec.baseSpeed * Math.min(spacingFactor, hazardSlowdown)
        const isBraking = targetSpeed < spec.baseSpeed * 0.72

        state.speed += (targetSpeed - state.speed) * Math.min(1, dt * 4.5)
        const step = state.speed * dt
        state.dist = path.closed
          ? (state.dist + step) % path.totalLen
          : Math.min(Math.max(0, path.totalLen - 1e-4), state.dist + step)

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
            shared={shared}
            castDetailShadows={castDetailShadows}
            usePhysicalGlass={usePhysicalGlass}
            onWheelRef={(wIdx, el) => {
              wheelRefsList.current[idx][wIdx] = el
            }}
            onBrakeMatRef={(el) => {
              brakeMatRefs.current[idx] = el
            }}
          />
        </group>
      ))}

      <InstancedParkedCars
        bays={occupiedBays}
        shared={shared}
        castDetailShadows={castDetailShadows}
        usePhysicalGlass={usePhysicalGlass}
      />
    </group>
  )
}
