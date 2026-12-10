import { useEffect, useMemo } from 'react'
import { MeshReflectorMaterial } from '@react-three/drei'
import * as THREE from 'three'
import { BuildingSpec } from './estateLayout'
import { getMaterialLibrary } from './materials'
import { FINISH_PRESETS, type FinishPreset } from './finishPresets'

interface InteriorsProps {
  spec: BuildingSpec
  nightFactor: number
  enableReflector?: boolean
  enableInteriorLights?: boolean
  interiorLightsActive?: boolean
  maxInteriorLights?: number
  castDetailShadows?: boolean
  usePhysicalGlass?: boolean
  textureSize?: number
  anisotropy?: number
  finishPreset?: FinishPreset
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
    </group>
  )
}

export default function Interiors({
  spec,
  nightFactor,
  enableReflector = false,
  enableInteriorLights = true,
  interiorLightsActive = true,
  maxInteriorLights = 8,
  castDetailShadows = true,
  usePhysicalGlass = true,
  textureSize = 256,
  anisotropy = 4,
  finishPreset = 'warm-oak',
}: InteriorsProps) {
  const mats = useMemo(() => {
    const lib = getMaterialLibrary(textureSize, anisotropy)
    const finish = FINISH_PRESETS.find((item) => item.id === finishPreset) ?? FINISH_PRESETS[0]
    return {
      lobbyFloor: new THREE.MeshStandardMaterial({
        map: lib.lobbyTile.map,
        bumpMap: lib.lobbyTile.bumpMap,
        bumpScale: 0.015,
        roughnessMap: lib.lobbyTile.roughnessMap,
        color: finish.tileTint,
        roughness: 0.35,
        metalness: 0.05,
      }),
      oakFloor: new THREE.MeshStandardMaterial({
        map: lib.wood.map,
        bumpMap: lib.wood.bumpMap,
        bumpScale: 0.018,
        roughnessMap: lib.wood.roughnessMap,
        color: finish.floorTint,
        roughness: 0.48,
      }),
      wallPlaster: new THREE.MeshStandardMaterial({
        map: lib.stucco.map,
        bumpMap: lib.stucco.bumpMap,
        bumpScale: 0.01,
        color: finish.wallTint,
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
        color: finish.woodTint,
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
  }, [spec.trimColor, usePhysicalGlass, textureSize, anisotropy, finishPreset])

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
      {enableInteriorLights && maxInteriorLights >= 1 && (
        <pointLight
          position={[0, 2.75, wz(1.2)]}
          color="#ffe2b5"
          intensity={interiorLightsActive ? 1.6 + nightFactor * 2.4 : 0}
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
      {/* Flight-2 entry intentionally stays open; the former glass guardrail blocked
          the stair landing and had no matching walkable opening in the collision map. */}
      {enableInteriorLights && maxInteriorLights >= 2 && (
        <pointLight
          position={[6.25, 5.2, wz(1.2)]}
          color="#ffe7c2"
          intensity={interiorLightsActive ? 1.2 + nightFactor * 1.5 : 0}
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
      {/* Floor 2's oak slab is the ceiling below; do not overlay it with plaster. */}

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
      {[-0.24, 0.24].flatMap((dx) => [-0.42, 0.42].map((dz) => (
        <mesh key={`coffee-leg-${dx}-${dz}`} position={[2.52 + dx, 3.34, wz(2.1 + dz)]} material={mats.darkMetal}>
          <boxGeometry args={[0.045, 0.28, 0.045]} />
        </mesh>
      )))}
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
      <mesh position={[0.65, 3.62, wz(-1.75)]} castShadow receiveShadow>
        <boxGeometry args={[1.65, 0.84, 0.75]} />
        <meshStandardMaterial color="#ded8ce" roughness={0.5} />
      </mesh>
      <mesh position={[0.65, 4.06, wz(-1.75)]}>
        <boxGeometry args={[1.7, 0.05, 0.8]} />
        <meshStandardMaterial color="#f5f3ef" roughness={0.22} />
      </mesh>
      {/* Stainless sink, mixer tap and two-zone induction hob */}
      <mesh position={[0.2, 4.092, wz(-1.72)]}>
        <boxGeometry args={[0.48, 0.025, 0.42]} />
        <meshStandardMaterial color="#8e999f" metalness={0.82} roughness={0.24} />
      </mesh>
      <mesh position={[0.2, 4.115, wz(-1.72)]}>
        <boxGeometry args={[0.34, 0.012, 0.28]} />
        <meshStandardMaterial color="#3d484f" metalness={0.72} roughness={0.28} />
      </mesh>
      <mesh position={[0.2, 4.23, wz(-1.91)]} material={mats.trim}>
        <cylinderGeometry args={[0.025, 0.025, 0.22, 10]} />
      </mesh>
      <mesh position={[1.0, 4.095, wz(-1.75)]}>
        <boxGeometry args={[0.42, 0.025, 0.48]} />
        <meshStandardMaterial color="#20272c" metalness={0.62} roughness={0.25} />
      </mesh>
      {[-0.1, 0.1].map((dx) => (
        <mesh key={`hob-${dx}`} position={[1.0 + dx, 4.112, wz(-1.75)]}>
          <cylinderGeometry args={[0.075, 0.075, 0.008, 16]} />
          <meshStandardMaterial color="#858d92" metalness={0.7} roughness={0.25} />
        </mesh>
      ))}
      <mesh position={[0.65, 5.15, wz(-1.75)]} material={mats.walnutWood} castShadow>
        <boxGeometry args={[1.65, 0.75, 0.38]} />
      </mesh>
      <mesh position={[1.4, 4.2, wz(-1.75)]} castShadow>
        <boxGeometry args={[0.68, 1.95, 0.72]} />
        <meshStandardMaterial color="#b5bcc2" metalness={0.65} roughness={0.3} />
      </mesh>

      {/* Bedroom: Queen Bed, Headboard, Nightstands, Wardrobe */}
      <mesh position={[-4.15, 3.48, wz(4.25)]} material={mats.walnutWood} castShadow>
        <boxGeometry args={[0.48, 0.52, 0.48]} />
      </mesh>
      <mesh position={[-2.45, 3.48, wz(4.25)]} material={mats.walnutWood} castShadow>
        <boxGeometry args={[0.48, 0.52, 0.48]} />
      </mesh>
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
      <mesh position={[-4.25, 4.3, wz(1.3)]} material={mats.walnutWood} castShadow>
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


      {/* ==================== UPPER STOREY CONCEPT CIRCULATION ==================== */}
      {Array.from({ length: Math.max(0, spec.floors - 1) }, (_, index) => index + 2).map((floor) => {
        const floorY = 3.2 + (floor - 1) * spec.floorHeight
        const lowerY = floorY - spec.floorHeight
        const stepRise = (spec.floorHeight / 2) / 10
        const stepDepth = 3.8 / 10
        return (
          <group key={`concept-floor-${floor}`}>
            {/* Per-storey walls match the upper-floor collision boundaries. */}
            <mesh position={[0, floorY + 1.35, wz(5.025)]} material={mats.wallPlaster} castShadow receiveShadow><boxGeometry args={[16.5, 2.7, 0.35]} /></mesh>
            <mesh position={[0, floorY + 1.35, wz(-5.025)]} material={mats.wallPlaster} castShadow receiveShadow><boxGeometry args={[16.5, 2.7, 0.35]} /></mesh>
            <mesh position={[-8.05, floorY + 1.35, 0]} material={mats.wallPlaster} castShadow receiveShadow><boxGeometry args={[0.4, 2.7, 10.25]} /></mesh>
            <mesh position={[8.05, floorY + 1.35, 0]} material={mats.wallPlaster} castShadow receiveShadow><boxGeometry args={[0.4, 2.7, 10.25]} /></mesh>
            <mesh position={[4.55, floorY + 1.35, wz(1.725)]} material={mats.wallPlaster} castShadow receiveShadow><boxGeometry args={[0.2, 2.7, 6.25]} /></mesh>
            <mesh position={[6.25, floorY + 1.35, wz(0.7)]} material={mats.wallPlaster} castShadow receiveShadow><boxGeometry args={[0.22, 2.7, 3.8]} /></mesh>
            <mesh position={[-1.7, floorY - 0.08, 0]} material={mats.oakFloor} receiveShadow>
              <boxGeometry args={[12.3, 0.16, 9.7]} />
            </mesh>
            <mesh position={[6.25, floorY - 0.08, wz(-3.025)]} material={mats.stairConcrete} receiveShadow>
              <boxGeometry args={[3.2, 0.16, 3.65]} />
            </mesh>
            <mesh position={[6.25, lowerY + spec.floorHeight * 0.5 - 0.08, wz(3.725)]} material={mats.stairConcrete} receiveShadow>
              <boxGeometry args={[3.2, 0.16, 2.25]} />
            </mesh>
            {Array.from({ length: 10 }, (_, step) => {
              const zA = -1.2 + (step + 0.5) * stepDepth
              const zB = 2.6 - (step + 0.5) * stepDepth
              const yA = lowerY + (step + 1) * stepRise
              const yB = lowerY + spec.floorHeight / 2 + (step + 1) * stepRise
              return (
                <group key={`stair-treads-${step}`}>
                  <mesh position={[5.4, yA - stepRise / 2, wz(zA)]} material={mats.stairConcrete} castShadow={castDetailShadows} receiveShadow>
                    <boxGeometry args={[1.5, stepRise, stepDepth + 0.035]} />
                  </mesh>
                  <mesh position={[7.1, yB - stepRise / 2, wz(zB)]} material={mats.stairConcrete} castShadow={castDetailShadows} receiveShadow>
                    <boxGeometry args={[1.5, stepRise, stepDepth + 0.035]} />
                  </mesh>
                </group>
              )
            })}
            {enableInteriorLights && maxInteriorLights >= 5 + (floor - 2) && (
              <pointLight position={[-1.2, floorY + 2.25, wz(0)]} color="#ffe3bd" intensity={interiorLightsActive ? 0.75 + nightFactor * 1.25 : 0} distance={12} decay={1.8} />
            )}
          </group>
        )
      })}

      {/* Apartment Ceiling Illumination */}
      {enableInteriorLights && maxInteriorLights >= 3 && (
        <pointLight
          position={[1.8, 5.7, wz(1.8)]}
          color="#ffe3b8"
          intensity={interiorLightsActive ? 1.5 + nightFactor * 2.3 : 0}
          distance={13}
          decay={1.8}
        />
      )}
      {enableInteriorLights && maxInteriorLights >= 4 && (
        <pointLight
          position={[-2.6, 5.7, wz(2.4)]}
          color="#ffdfb3"
          intensity={interiorLightsActive ? 0.9 + nightFactor * 1.6 : 0}
          distance={9}
          decay={1.8}
        />
      )}
    </group>
  )
}
