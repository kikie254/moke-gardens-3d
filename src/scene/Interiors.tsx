import { useEffect, useMemo } from 'react'
import { MeshReflectorMaterial } from '@react-three/drei'
import * as THREE from 'three'
import { BuildingSpec } from './estateLayout'
import { getMaterialLibrary } from './materials'

interface InteriorsProps {
  spec: BuildingSpec
  nightFactor: number
  enableReflector?: boolean
  enableInteriorLights?: boolean
  castDetailShadows?: boolean
  usePhysicalGlass?: boolean
  textureSize?: number
  anisotropy?: number
}

function StepFlight({
  xCenter,
  width,
  zStart,
  zEnd,
  yStart,
  yEnd,
  steps,
  facing,
  stepMat,
  trimMat,
  castDetailShadows,
}: {
  xCenter: number
  width: number
  zStart: number
  zEnd: number
  yStart: number
  yEnd: number
  steps: number
  facing: 1 | -1
  stepMat: THREE.Material
  trimMat: THREE.Material
  castDetailShadows: boolean
}) {
  const items = []
  const dz = (zEnd - zStart) / steps
  const dy = (yEnd - yStart) / steps
  const treadDepth = Math.abs(dz) + 0.03

  for (let i = 0; i < steps; i++) {
    const lz = zStart + (i + 0.5) * dz
    const stepTop = yStart + (i + 1) * dy
    items.push(
      <mesh
        key={i}
        position={[xCenter, stepTop - dy * 0.5, facing * lz]}
        material={stepMat}
        castShadow={castDetailShadows}
        receiveShadow
      >
        <boxGeometry args={[width, dy, treadDepth]} />
      </mesh>,
    )
  }

  // Diagonal stringer / handrail
  const midZ = facing * ((zStart + zEnd) * 0.5)
  const midY = (yStart + yEnd) * 0.5 + 0.92
  const spanZ = facing * (zEnd - zStart)
  const spanY = yEnd - yStart
  const len = Math.hypot(spanZ, spanY)
  const pitch = Math.atan2(spanY, spanZ)

  return (
    <group>
      {items}
      {/* Handrail along inner spine */}
      <mesh
        position={[xCenter + (xCenter < 6.2 ? 0.68 : -0.68), midY, midZ]}
        rotation={[-pitch, 0, 0]}
        material={trimMat}
        castShadow={castDetailShadows}
      >
        <boxGeometry args={[0.06, 0.05, len + 0.2]} />
      </mesh>

      {/* ==================== SHOW-APARTMENT DETAIL PASS ====================
          Layered furnishing details improve scale and material readability.
          These details stay inside the existing 1-bedroom shell; they do not
          imply that unmeasured 2BR/3BR/penthouse plans have been verified. */}
      {/* Upholstered sofa seat pads, back cushions and accent pillows */}
      {[
        [3.45, 3.69, 1.45, 0.56, 0.13, 0.62],
        [3.45, 3.69, 2.12, 0.56, 0.13, 0.62],
        [3.45, 3.69, 2.79, 0.56, 0.13, 0.62],
      ].map(([x, y, z, sx, sy, sz], idx) => (
        <mesh key={`sofa-seat-${idx}`} position={[x, y, wz(z)]} castShadow>
          <boxGeometry args={[sx, sy, sz]} />
          <meshStandardMaterial color="#aeb5a9" roughness={0.96} />
        </mesh>
      ))}
      {[
        [3.78, 3.93, 1.55, -0.12],
        [3.78, 3.93, 2.55, 0.12],
      ].map(([x, y, z, tilt], idx) => (
        <mesh key={`sofa-pillow-${idx}`} position={[x, y, wz(z)]} rotation={[0, 0, tilt]}>
          <boxGeometry args={[0.16, 0.42, 0.48]} />
          <meshStandardMaterial color={idx === 0 ? "#c7a77e" : "#e3ddd1"} roughness={0.98} />
        </mesh>
      ))}
      {/* Coffee table styling: tray, books and ceramic vase */}
      <mesh position={[2.52, 3.53, wz(2.1)]} castShadow>
        <boxGeometry args={[0.34, 0.035, 0.52]} />
        <meshStandardMaterial color="#3b3028" roughness={0.42} />
      </mesh>
      <mesh position={[2.48, 3.58, wz(2.04)]}>
        <boxGeometry args={[0.22, 0.035, 0.28]} />
        <meshStandardMaterial color="#e6dfd2" roughness={0.85} />
      </mesh>
      <mesh position={[2.68, 3.68, wz(2.2)]}>
        <cylinderGeometry args={[0.075, 0.11, 0.2, 12]} />
        <meshStandardMaterial color="#b58d69" roughness={0.72} />
      </mesh>
      <mesh position={[2.68, 3.82, wz(2.2)]}>
        <sphereGeometry args={[0.12, 10, 8]} />
        <meshStandardMaterial color="#627a61" roughness={0.9} />
      </mesh>
      {/* Kitchen realism: inset sink, mixer tap, hob and under-cabinet strip */}
      <mesh position={[0.2, 4.095, wz(-1.68)]}>
        <boxGeometry args={[0.48, 0.025, 0.34]} />
        <meshStandardMaterial color="#65747a" metalness={0.78} roughness={0.24} />
      </mesh>
      <mesh position={[0.2, 4.22, wz(-1.52)]} rotation={[Math.PI / 2, 0, 0]}>
        <torusGeometry args={[0.095, 0.018, 8, 18, Math.PI]} />
        <meshStandardMaterial color="#aeb8bd" metalness={0.86} roughness={0.2} />
      </mesh>
      <mesh position={[1.0, 4.095, wz(-1.68)]}>
        <boxGeometry args={[0.42, 0.025, 0.34]} />
        <meshStandardMaterial color="#242a2d" roughness={0.26} />
      </mesh>
      {[0.88, 1.12].map((x) => (
        <mesh key={`hob-ring-${x}`} position={[x, 4.112, wz(-1.68)]}>
          <cylinderGeometry args={[0.075, 0.075, 0.012, 18]} />
          <meshStandardMaterial color="#aab0b2" metalness={0.72} roughness={0.25} />
        </mesh>
      ))}
      <mesh position={[0.65, 4.62, wz(-1.67)]}>
        <boxGeometry args={[1.5, 0.035, 0.025]} />
        <meshStandardMaterial color="#ffe0a8" emissive="#ffd18a" emissiveIntensity={0.85} />
      </mesh>
      {/* Bedroom: layered duvet, two pillows, bedside tables and warm lamps */}
      <mesh position={[-3.3, 3.69, wz(3.28)]} castShadow>
        <boxGeometry args={[1.78, 0.13, 1.52]} />
        <meshStandardMaterial color="#f4f0e8" roughness={0.98} />
      </mesh>
      {[-3.78, -2.82].map((x, idx) => (
        <mesh key={`bed-pillow-${idx}`} position={[x, 3.79, wz(2.55)]} rotation={[0.08, 0, idx ? -0.04 : 0.04]}>
          <boxGeometry args={[0.72, 0.16, 0.42]} />
          <meshStandardMaterial color={idx ? "#d6c8b6" : "#f8f5ee"} roughness={0.98} />
        </mesh>
      ))}
      {[-4.45, -2.15].map((x, idx) => (
        <group key={`bedside-${idx}`} position={[x, 0, wz(3.35)]}>
          <mesh position={[0, 3.48, 0]} castShadow>
            <boxGeometry args={[0.42, 0.42, 0.48]} />
            <meshStandardMaterial color="#735038" roughness={0.58} />
          </mesh>
          <mesh position={[0, 3.74, 0]}>
            <cylinderGeometry args={[0.075, 0.11, 0.18, 12]} />
            <meshStandardMaterial color="#d9c6a6" roughness={0.8} />
          </mesh>
          <pointLight position={[0, 4.02, 0]} color="#ffd7a1" intensity={0.28 + nightFactor * 0.42} distance={2.2} />
        </group>
      ))}
      {/* Bathroom: WC pan/cistern, shower tray, rainfall head and towel rail */}
      <mesh position={[-1.25, 3.42, wz(-1.25)]}>
        <boxGeometry args={[0.48, 0.18, 0.62]} />
        <meshStandardMaterial color="#f4f3ef" roughness={0.22} />
      </mesh>
      <mesh position={[-1.25, 3.64, wz(-1.25)]}>
        <sphereGeometry args={[0.24, 16, 10]} />
        <meshStandardMaterial color="#f8f7f3" roughness={0.18} />
      </mesh>
      <mesh position={[-1.25, 3.82, wz(-1.52)]}>
        <boxGeometry args={[0.44, 0.48, 0.16]} />
        <meshStandardMaterial color="#f2f1ed" roughness={0.22} />
      </mesh>
      <mesh position={[-3.85, 5.22, wz(-1.0)]} rotation={[Math.PI / 2, 0, 0]}>
        <cylinderGeometry args={[0.16, 0.16, 0.035, 20]} />
        <meshStandardMaterial color="#c2c9cc" metalness={0.84} roughness={0.18} />
      </mesh>
      <mesh position={[-3.85, 4.9, wz(-1.0)]}>
        <cylinderGeometry args={[0.018, 0.018, 0.55, 8]} />
        <meshStandardMaterial color="#b7c0c4" metalness={0.82} roughness={0.2} />
      </mesh>
      <mesh position={[-1.9, 4.35, wz(-2.08)]}>
        <boxGeometry args={[0.58, 0.12, 0.025]} />
        <meshStandardMaterial color="#d8d0c3" roughness={0.96} />
      </mesh>
      {/* Living-room greenery and restrained wall art */}
      <mesh position={[4.18, 3.45, wz(4.12)]}>
        <cylinderGeometry args={[0.18, 0.22, 0.34, 12]} />
        <meshStandardMaterial color="#8b6c50" roughness={0.86} />
      </mesh>
      {[0, 1, 2, 3].map((idx) => (
        <mesh key={`plant-leaf-${idx}`} position={[4.18 + Math.cos(idx * Math.PI / 2) * 0.13, 3.78 + (idx % 2) * 0.08, wz(4.12 + Math.sin(idx * Math.PI / 2) * 0.13)]} rotation={[0.2, idx * Math.PI / 2, 0.38]}>
          <sphereGeometry args={[0.14, 8, 8]} />
          <meshStandardMaterial color="#60785d" roughness={0.95} />
        </mesh>
      ))}
      <mesh position={[-0.22, 5.12, wz(3.75)]}>
        <boxGeometry args={[0.045, 0.88, 0.62]} />
        <meshStandardMaterial color="#8c694c" roughness={0.82} />
      </mesh>
      <mesh position={[-0.19, 5.12, wz(3.75)]}>
        <boxGeometry args={[0.018, 0.72, 0.46]} />
        <meshStandardMaterial color="#d8c6a8" roughness={0.95} />
      </mesh>
      {/* Ceiling downlights and cove-like warm perimeter illumination */}
      {[-3.6, -1.0, 1.6, 3.8].map((x, idx) => (
        <group key={`ceiling-detail-${idx}`} position={[x, 5.88, wz(0.8)]}>
          <mesh>
            <cylinderGeometry args={[0.075, 0.075, 0.025, 16]} />
            <meshStandardMaterial color="#fff4dc" emissive="#ffd69b" emissiveIntensity={1.1 + nightFactor * 1.4} />
          </mesh>
          {enableInteriorLights && <pointLight position={[0, -0.12, 0]} color="#ffe2bd" intensity={0.22 + nightFactor * 0.35} distance={3.2} />}
        </group>
      ))}
      {/* Balcony planter and soft outdoor seating detail */}
      <mesh position={[0.35, 3.38, wz(5.82)]}>
        <boxGeometry args={[0.42, 0.28, 0.38]} />
        <meshStandardMaterial color="#927354" roughness={0.9} />
      </mesh>
      <mesh position={[0.35, 3.66, wz(5.82)]}>
        <sphereGeometry args={[0.2, 10, 8]} />
        <meshStandardMaterial color="#647d5e" roughness={0.95} />
      </mesh>
    </group>
  )
}

export default function Interiors({
  spec,
  nightFactor,
  enableReflector = false,
  enableInteriorLights = true,
  castDetailShadows = true,
  usePhysicalGlass = true,
  textureSize = 256,
  anisotropy = 4,
}: InteriorsProps) {
  const mats = useMemo(() => {
    const lib = getMaterialLibrary(textureSize, anisotropy)
    return {
      lobbyFloor: new THREE.MeshStandardMaterial({
        map: lib.lobbyTile.map,
        bumpMap: lib.lobbyTile.bumpMap,
        bumpScale: 0.015,
        roughnessMap: lib.lobbyTile.roughnessMap,
        roughness: 0.35,
        metalness: 0.05,
      }),
      oakFloor: new THREE.MeshStandardMaterial({
        map: lib.wood.map,
        bumpMap: lib.wood.bumpMap,
        bumpScale: 0.018,
        roughnessMap: lib.wood.roughnessMap,
        roughness: 0.48,
      }),
      wallPlaster: new THREE.MeshStandardMaterial({
        map: lib.stucco.map,
        bumpMap: lib.stucco.bumpMap,
        bumpScale: 0.01,
        color: '#f2ede4',
        roughness: 0.85,
      }),
      stairConcrete: new THREE.MeshStandardMaterial({
        map: lib.concrete.map,
        bumpMap: lib.concrete.bumpMap,
        bumpScale: 0.02,
        color: '#cbc3b7',
        roughness: 0.72,
      }),
      walnutWood: new THREE.MeshStandardMaterial({
        map: lib.wood.map,
        color: '#735038',
        roughness: 0.52,
      }),
      trim: new THREE.MeshStandardMaterial({
        color: spec.trimColor,
        metalness: 0.7,
        roughness: 0.28,
      }),
      darkMetal: new THREE.MeshStandardMaterial({
        color: '#2c3338',
        metalness: 0.55,
        roughness: 0.4,
      }),
      glass: usePhysicalGlass
        ? new THREE.MeshPhysicalMaterial({
            color: '#8fb4c4',
            transparent: true,
            opacity: 0.44,
            roughness: 0.1,
            metalness: 0.15,
          })
        : new THREE.MeshStandardMaterial({
            color: '#8fb4c4',
            transparent: true,
            opacity: 0.44,
            roughness: 0.14,
            metalness: 0.22,
          }),
    }
  }, [spec.trimColor, usePhysicalGlass, textureSize, anisotropy])

  const f = spec.facing
  const wz = (lz: number) => f * lz
  const lampPower = 0.55 + nightFactor * 1.4

  useEffect(() => {
    return () => {
      Object.values(mats).forEach((m) => m.dispose())
    }
  }, [mats])

  // Note: Interiors is rendered inside ApartmentBlockBody's <group position={spec.position}>
  // so all coordinates here are in local building space.
  return (
    <group name={`interior-${spec.id}`}>
      {/* ==================== GROUND FLOOR LOBBY (y = 0.22 .. 3.20) ==================== */}
      {/* Entry step & tiled lobby floor */}
      <mesh position={[0, 0.16, wz(5.35)]} material={mats.stairConcrete} receiveShadow>
        <boxGeometry args={[4.4, 0.09, 0.48]} />
      </mesh>
      <mesh position={[0, 0.11, wz(0)]} material={mats.lobbyFloor} receiveShadow>
        <boxGeometry args={[15.7, 0.22, 10.0]} />
      </mesh>
      {enableReflector && (
        <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.223, wz(0)]} receiveShadow>
          <planeGeometry args={[15.5, 9.8]} />
          <MeshReflectorMaterial
            blur={[240, 80]}
            resolution={512}
            mixBlur={0.9}
            mixStrength={0.62}
            roughness={0.32}
            depthScale={0.35}
            minDepthThreshold={0.4}
            maxDepthThreshold={1.2}
            color="#d8d0c4"
            metalness={0.12}
            mirror={0.28}
          />
        </mesh>
      )}

      {/* Stairwell partition wall (with doorway lx: 4.55, lz: -4.1..-1.4) */}
      <mesh position={[4.55, 1.71, wz(1.72)]} material={mats.wallPlaster} castShadow receiveShadow>
        <boxGeometry args={[0.2, 2.98, 6.25]} />
      </mesh>
      <mesh position={[4.55, 1.71, wz(-4.48)]} material={mats.wallPlaster} castShadow receiveShadow>
        <boxGeometry args={[0.2, 2.98, 0.75]} />
      </mesh>
      <mesh position={[4.55, 2.92, wz(-2.75)]} material={mats.wallPlaster}>
        <boxGeometry args={[0.2, 0.55, 2.7]} />
      </mesh>

      {/* Reception timber slat feature wall & stone counter */}
      <mesh position={[-5.9, 1.71, wz(0.85)]} material={mats.walnutWood} castShadow>
        <boxGeometry args={[0.14, 2.95, 2.6]} />
      </mesh>
      <mesh position={[-4.45, 0.75, wz(0.85)]} castShadow receiveShadow>
        <boxGeometry args={[2.3, 1.06, 0.78]} />
        <meshStandardMaterial color="#3c4246" roughness={0.55} />
      </mesh>
      <mesh position={[-4.45, 1.31, wz(0.85)]} castShadow>
        <boxGeometry args={[2.42, 0.08, 0.9]} />
        <meshStandardMaterial color="#e5ded2" roughness={0.28} />
      </mesh>
      {/* Reception monitor & warm desk lamp */}
      <mesh position={[-4.5, 1.56, wz(0.75)]}>
        <boxGeometry args={[0.58, 0.36, 0.04]} />
        <meshStandardMaterial color="#1d252c" emissive="#4d7b94" emissiveIntensity={0.4} roughness={0.2} />
      </mesh>
      <mesh position={[-3.6, 1.5, wz(0.95)]}>
        <cylinderGeometry args={[0.14, 0.18, 0.22, 12]} />
        <meshStandardMaterial color="#f5e6c4" emissive="#ffd185" emissiveIntensity={lampPower} />
      </mesh>

      {/* Elevator core & brushed stainless lift doors */}
      <mesh position={[-5.15, 1.71, wz(-4.1)]} material={mats.wallPlaster} castShadow receiveShadow>
        <boxGeometry args={[3.3, 2.98, 1.4]} />
      </mesh>
      <mesh position={[-5.15, 1.35, wz(-3.38)]}>
        <boxGeometry args={[1.4, 2.25, 0.06]} />
        <meshStandardMaterial color="#adb4ba" metalness={0.78} roughness={0.26} />
      </mesh>
      <mesh position={[-5.15, 1.35, wz(-3.34)]}>
        <boxGeometry args={[0.03, 2.22, 0.02]} />
        <meshStandardMaterial color="#2c3338" />
      </mesh>

      {/* Lobby Lounge Sofa, Rug & Coffee Table */}
      <mesh position={[3.2, 0.23, wz(1.8)]} receiveShadow>
        <boxGeometry args={[2.2, 0.02, 2.6]} />
        <meshStandardMaterial color="#9e9281" roughness={0.95} />
      </mesh>
      <mesh position={[3.55, 0.5, wz(1.8)]} castShadow receiveShadow>
        <boxGeometry args={[0.85, 0.44, 2.1]} />
        <meshStandardMaterial color="#58665f" roughness={0.85} />
      </mesh>
      <mesh position={[3.88, 0.76, wz(1.8)]} castShadow>
        <boxGeometry args={[0.2, 0.46, 2.1]} />
        <meshStandardMaterial color="#4b5751" roughness={0.85} />
      </mesh>
      <mesh position={[2.6, 0.44, wz(1.8)]} material={mats.walnutWood} castShadow>
        <boxGeometry args={[0.58, 0.06, 1.1]} />
      </mesh>
      <mesh position={[2.6, 0.32, wz(1.8)]}>
        <boxGeometry args={[0.45, 0.2, 0.9]} />
        <meshStandardMaterial color="#2c3338" metalness={0.6} roughness={0.4} />
      </mesh>

      {/* Lobby Recessed Ceiling Lights + Illumination */}
      {[-2.8, 0, 2.8].map((lx) => (
        <mesh key={`gnd-led-${lx}`} position={[lx, 2.97, wz(1.2)]}>
          <cylinderGeometry args={[0.16, 0.16, 0.04, 12]} />
          <meshStandardMaterial
            color="#fff6e0"
            emissive="#ffd79a"
            emissiveIntensity={1.1 + nightFactor * 1.6}
          />
        </mesh>
      ))}
      {enableInteriorLights && (
        <pointLight
          position={[0, 2.75, wz(1.2)]}
          color="#ffe2b5"
          intensity={1.6 + nightFactor * 2.4}
          distance={14}
          decay={1.8}
        />
      )}

      {/* ==================== INTERNAL STAIRWELL (lx: 4.65 .. 7.85) ==================== */}
      {/* Flight 1: Ground (0.22) -> Half Landing (1.71) */}
      <StepFlight
        xCenter={5.4}
        width={1.45}
        zStart={-1.2}
        zEnd={2.6}
        yStart={0.22}
        yEnd={1.71}
        steps={10}
        facing={f}
        stepMat={mats.stairConcrete}
        trimMat={mats.trim}
        castDetailShadows={castDetailShadows}
      />
      {/* Half-Landing Slab (y = 1.71) */}
      <mesh position={[6.25, 1.63, wz(3.72)]} material={mats.stairConcrete} castShadow={castDetailShadows} receiveShadow>
        <boxGeometry args={[3.15, 0.16, 2.25]} />
      </mesh>
      {/* Flight 2: Half Landing (1.71) -> Floor 1 (3.20) */}
      <StepFlight
        xCenter={7.1}
        width={1.45}
        zStart={2.6}
        zEnd={-1.2}
        yStart={1.71}
        yEnd={3.20}
        steps={10}
        facing={f}
        stepMat={mats.stairConcrete}
        trimMat={mats.trim}
        castDetailShadows={castDetailShadows}
      />
      {/* Center stairwell spine wall */}
      <mesh position={[6.25, 2.2, wz(0.7)]} material={mats.wallPlaster} castShadow={castDetailShadows} receiveShadow>
        <boxGeometry args={[0.14, 3.8, 3.8]} />
      </mesh>
      {/* Floor 1 Top Landing Glass Guardrail overlooking Flight 1 */}
      <mesh position={[5.45, 3.68, wz(-1.17)]} material={mats.glass}>
        <boxGeometry args={[1.55, 0.92, 0.05]} />
      </mesh>
      <mesh position={[5.45, 4.16, wz(-1.17)]} material={mats.trim}>
        <boxGeometry args={[1.6, 0.06, 0.08]} />
      </mesh>
      {enableInteriorLights && (
        <pointLight
          position={[6.25, 5.2, wz(1.2)]}
          color="#ffe7c2"
          intensity={1.2 + nightFactor * 1.5}
          distance={11}
          decay={1.8}
        />
      )}

      {/* ==================== FLOOR 1 SLAB & CEILING (y = 3.20) ==================== */}
      {/* Main Floor 1 slab */}
      <mesh position={[-1.6, 3.1, wz(0)]} material={mats.oakFloor} castShadow receiveShadow>
        <boxGeometry args={[12.5, 0.2, 9.7]} />
      </mesh>
      {/* Stairwell Top Landing slab */}
      <mesh position={[6.25, 3.1, wz(-3.02)]} material={mats.stairConcrete} castShadow receiveShadow>
        <boxGeometry args={[3.2, 0.2, 3.65]} />
      </mesh>
      {/* Floor 2 Ceiling slab over Floor 1 */}
      <mesh position={[0, 6.02, wz(0)]} material={mats.wallPlaster} receiveShadow>
        <boxGeometry args={[15.8, 0.16, 9.7]} />
      </mesh>

      {/* ==================== FLOOR 1 CORRIDOR & PARTITIONS (y = 3.20 .. 6.05) ==================== */}
      {/* Stairwell-to-Corridor wall (doorway at lz: -4.1..-1.4) */}
      <mesh position={[4.55, 4.62, wz(1.72)]} material={mats.wallPlaster} castShadow receiveShadow>
        <boxGeometry args={[0.2, 2.85, 6.25]} />
      </mesh>
      <mesh position={[4.55, 4.62, wz(-4.48)]} material={mats.wallPlaster} castShadow receiveShadow>
        <boxGeometry args={[0.2, 2.85, 0.75]} />
      </mesh>
      <mesh position={[4.55, 5.75, wz(-2.75)]} material={mats.wallPlaster}>
        <boxGeometry args={[0.2, 0.55, 2.7]} />
      </mesh>

      {/* Corridor wall separating corridor from apartments (open entry at lx: 1.85..3.25) */}
      <mesh position={[-3.0, 4.62, wz(-2.25)]} material={mats.wallPlaster} castShadow receiveShadow>
        <boxGeometry args={[9.7, 2.85, 0.2]} />
      </mesh>
      <mesh position={[3.85, 4.62, wz(-2.25)]} material={mats.wallPlaster} castShadow receiveShadow>
        <boxGeometry args={[1.2, 2.85, 0.2]} />
      </mesh>
      <mesh position={[2.55, 5.72, wz(-2.25)]} material={mats.wallPlaster}>
        <boxGeometry args={[1.4, 0.65, 0.2]} />
      </mesh>
      {/* Closed Unit 102 door along corridor */}
      <mesh position={[-5.8, 4.3, wz(-2.36)]} material={mats.walnutWood} castShadow>
        <boxGeometry args={[1.05, 2.15, 0.06]} />
      </mesh>
      {/* Open Unit 101 hinged door panel swung inward */}
      <mesh position={[1.9, 4.3, wz(-1.65)]} material={mats.walnutWood} castShadow>
        <boxGeometry args={[0.06, 2.15, 1.05]} />
      </mesh>

      {/* West boundary wall of Unit 101 */}
      <mesh position={[-4.65, 4.62, wz(1.35)]} material={mats.wallPlaster} castShadow receiveShadow>
        <boxGeometry args={[0.2, 2.85, 7.0]} />
      </mesh>

      {/* Living / Bedroom+Bath divider wall (open doorways: bath -1.55..-0.55, bed 1.05..2.15) */}
      <mesh position={[-0.35, 4.62, wz(-1.85)]} material={mats.wallPlaster} castShadow receiveShadow>
        <boxGeometry args={[0.18, 2.85, 0.6]} />
      </mesh>
      <mesh position={[-0.35, 4.62, wz(0.25)]} material={mats.wallPlaster} castShadow receiveShadow>
        <boxGeometry args={[0.18, 2.85, 1.6]} />
      </mesh>
      <mesh position={[-0.35, 4.62, wz(3.5)]} material={mats.wallPlaster} castShadow receiveShadow>
        <boxGeometry args={[0.18, 2.85, 2.7]} />
      </mesh>
      <mesh position={[-0.35, 5.72, wz(1.6)]} material={mats.wallPlaster}>
        <boxGeometry args={[0.18, 0.65, 1.1]} />
      </mesh>
      <mesh position={[-0.35, 5.72, wz(-1.05)]} material={mats.wallPlaster}>
        <boxGeometry args={[0.18, 0.65, 1.0]} />
      </mesh>

      {/* Bedroom / Bathroom divider */}
      <mesh position={[-2.5, 4.62, wz(0.35)]} material={mats.wallPlaster} castShadow receiveShadow>
        <boxGeometry args={[4.1, 2.85, 0.18]} />
      </mesh>

      {/* ==================== UNIT 101 SHOW APARTMENT FURNISHINGS ==================== */}
      {/* Living Room Rug, Sofa, Coffee Table & Media Console */}
      <mesh position={[2.6, 3.21, wz(2.1)]} receiveShadow>
        <boxGeometry args={[2.5, 0.02, 2.4]} />
        <meshStandardMaterial color="#d2c8b8" roughness={0.95} />
      </mesh>
      <mesh position={[3.8, 3.44, wz(2.15)]} castShadow receiveShadow>
        <boxGeometry args={[0.88, 0.44, 2.1]} />
        <meshStandardMaterial color="#6d7874" roughness={0.85} />
      </mesh>
      <mesh position={[4.15, 3.7, wz(2.15)]} castShadow>
        <boxGeometry args={[0.2, 0.45, 2.1]} />
        <meshStandardMaterial color="#5e6864" roughness={0.85} />
      </mesh>
      <mesh position={[3.5, 3.44, wz(1.3)]} castShadow>
        <boxGeometry args={[0.8, 0.44, 0.7]} />
        <meshStandardMaterial color="#6d7874" roughness={0.85} />
      </mesh>
      <mesh position={[2.52, 3.48, wz(2.1)]} material={mats.walnutWood} castShadow>
        <boxGeometry args={[0.62, 0.06, 1.05]} />
      </mesh>
      {/* Wall-mounted TV */}
      <mesh position={[-0.22, 4.45, wz(2.5)]}>
        <boxGeometry args={[0.05, 0.75, 1.35]} />
        <meshStandardMaterial color="#15191c" roughness={0.22} metalness={0.4} />
      </mesh>

      {/* Dining Table & 4 Chairs near Balcony Patio */}
      <mesh position={[0.48, 3.92, wz(3.85)]} material={mats.walnutWood} castShadow receiveShadow>
        <boxGeometry args={[1.05, 0.06, 0.9]} />
      </mesh>
      <mesh position={[0.48, 3.55, wz(3.85)]}>
        <cylinderGeometry args={[0.08, 0.14, 0.7, 10]} />
        <meshStandardMaterial color="#2f363c" metalness={0.5} roughness={0.4} />
      </mesh>
      {[
        [0.15, 3.35],
        [0.8, 3.35],
        [0.15, 4.35],
        [0.8, 4.35],
      ].map(([cx, cz], idx) => (
        <mesh key={`chair-${idx}`} position={[cx, 3.48, wz(cz)]} castShadow>
          <boxGeometry args={[0.42, 0.56, 0.42]} />
          <meshStandardMaterial color="#b5946d" roughness={0.75} />
        </mesh>
      ))}

      {/* Kitchenette Counter, Cabinets, Sink & Fridge */}
      <mesh position={[0.65, 3.62, wz(-1.68)]} castShadow receiveShadow>
        <boxGeometry args={[1.65, 0.84, 0.75]} />
        <meshStandardMaterial color="#ded8ce" roughness={0.5} />
      </mesh>
      <mesh position={[0.65, 4.06, wz(-1.68)]}>
        <boxGeometry args={[1.7, 0.05, 0.8]} />
        <meshStandardMaterial color="#f5f3ef" roughness={0.22} />
      </mesh>
      <mesh position={[0.65, 5.15, wz(-1.9)]} material={mats.walnutWood} castShadow>
        <boxGeometry args={[1.65, 0.75, 0.38]} />
      </mesh>
      <mesh position={[1.75, 4.2, wz(-1.72)]} castShadow>
        <boxGeometry args={[0.68, 1.95, 0.72]} />
        <meshStandardMaterial color="#b5bcc2" metalness={0.65} roughness={0.3} />
      </mesh>

      {/* Bedroom: Queen Bed, Headboard, Nightstands, Wardrobe */}
      <mesh position={[-3.3, 3.44, wz(3.4)]} castShadow receiveShadow>
        <boxGeometry args={[1.95, 0.45, 2.1]} />
        <meshStandardMaterial color="#ebe6dd" roughness={0.88} />
      </mesh>
      <mesh position={[-3.3, 3.72, wz(4.45)]} castShadow>
        <boxGeometry args={[2.05, 1.0, 0.14]} />
        <meshStandardMaterial color="#6e5a49" roughness={0.75} />
      </mesh>
      <mesh position={[-3.3, 3.55, wz(3.0)]}>
        <boxGeometry args={[1.88, 0.25, 1.4]} />
        <meshStandardMaterial color="#8c9c8e" roughness={0.9} />
      </mesh>
      <mesh position={[-4.25, 3.85, wz(1.3)]} material={mats.walnutWood} castShadow>
        <boxGeometry args={[0.65, 2.2, 1.35]} />
      </mesh>

      {/* Bathroom: Tiled floor, Vanity & Glass Shower */}
      <mesh position={[-2.5, 3.21, wz(-0.9)]} material={mats.lobbyFloor} receiveShadow>
        <boxGeometry args={[4.1, 0.02, 2.4]} />
      </mesh>
      <mesh position={[-2.6, 3.65, wz(-1.8)]} castShadow>
        <boxGeometry args={[1.2, 0.85, 0.52]} />
        <meshStandardMaterial color="#e8e4dc" roughness={0.35} />
      </mesh>
      <mesh position={[-2.6, 4.65, wz(-2.05)]}>
        <boxGeometry args={[1.1, 0.9, 0.04]} />
        <meshStandardMaterial color="#cde0e8" metalness={0.92} roughness={0.08} />
      </mesh>
      <mesh position={[-4.0, 4.25, wz(-1.1)]} material={mats.glass}>
        <boxGeometry args={[0.04, 2.05, 1.4]} />
      </mesh>

      {/* ==================== ACCESSIBLE COURTYARD BALCONY (lx: -0.1..3.7, lz: 5.05..6.42) ==================== */}
      <mesh position={[1.8, 3.12, wz(5.72)]} material={mats.lobbyFloor} castShadow={castDetailShadows} receiveShadow>
        <boxGeometry args={[3.9, 0.16, 1.42]} />
      </mesh>
      {/* Glass Balustrade + Steel Top Rail */}
      <mesh position={[1.8, 3.68, wz(6.39)]} material={mats.glass}>
        <boxGeometry args={[3.86, 0.96, 0.05]} />
      </mesh>
      <mesh position={[-0.12, 3.68, wz(5.75)]} material={mats.glass}>
        <boxGeometry args={[0.05, 0.96, 1.32]} />
      </mesh>
      <mesh position={[3.72, 3.68, wz(5.75)]} material={mats.glass}>
        <boxGeometry args={[0.05, 0.96, 1.32]} />
      </mesh>
      <mesh position={[1.8, 4.18, wz(6.39)]} material={mats.trim}>
        <boxGeometry args={[3.94, 0.06, 0.08]} />
      </mesh>
      <mesh position={[-0.12, 4.18, wz(5.75)]} material={mats.trim}>
        <boxGeometry args={[0.08, 0.06, 1.36]} />
      </mesh>
      <mesh position={[3.72, 4.18, wz(5.75)]} material={mats.trim}>
        <boxGeometry args={[0.08, 0.06, 1.36]} />
      </mesh>
      {/* Outdoor balcony bistro table */}
      <mesh position={[3.0, 3.55, wz(5.75)]} material={mats.darkMetal}>
        <cylinderGeometry args={[0.28, 0.28, 0.04, 12]} />
      </mesh>
      <mesh position={[3.0, 3.36, wz(5.75)]} material={mats.darkMetal}>
        <cylinderGeometry args={[0.04, 0.14, 0.36, 10]} />
      </mesh>

      {/* Apartment Ceiling Illumination */}
      {enableInteriorLights && (
        <>
          <pointLight
            position={[1.8, 5.7, wz(1.8)]}
            color="#ffe3b8"
            intensity={1.5 + nightFactor * 2.3}
            distance={13}
            decay={1.8}
          />
          <pointLight
            position={[-2.6, 5.7, wz(2.4)]}
            color="#ffdfb3"
            intensity={0.9 + nightFactor * 1.6}
            distance={9}
            decay={1.8}
          />
        </>
      )}
    </group>
  )
}
