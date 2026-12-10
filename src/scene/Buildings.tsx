import { Suspense, lazy, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react'
import * as THREE from 'three'
import { UnitConfig } from '../config/schema'
import BlockGltfModel from './BlockGltfModel'
import { BuildingSpec, EstateLayoutData } from './estateLayout'
import { getBuildingSignTexture, getMaterialLibrary } from './materials'
import type { FinishPreset } from './finishPresets'

const LazyInteriors = lazy(() => import('./Interiors'))

const STATUS_COLORS: Record<UnitConfig['status'], string> = {
  available: '#2fa36b',
  reserved: '#d99b38',
  sold: '#b84a45',
}

interface BuildingsProps {
  layout: EstateLayoutData
  units: UnitConfig[]
  showStatusOverlay: boolean
  selectedUnitId: string | null
  nightFactor: number // 0 = full day, 1 = full night
  enableReflector?: boolean
  enableInteriorLights?: boolean
  maxInteriorLights?: number
  castDetailShadows?: boolean
  usePhysicalGlass?: boolean
  textureSize?: number
  anisotropy?: number
  finishPreset: FinishPreset
  selectedBuildingId?: string | null
  onSelectBuilding?: (id: string) => void
  onSelectUnit?: (unit: UnitConfig) => void
}

interface InstanceTransform {
  position: [number, number, number]
  scale: [number, number, number]
  rotationY?: number
}

const _instanceDummy = new THREE.Object3D()

function populateInstances(
  mesh: THREE.InstancedMesh | null,
  items: InstanceTransform[],
) {
  if (!mesh) return
  items.forEach((item, idx) => {
    _instanceDummy.position.set(...item.position)
    _instanceDummy.rotation.set(0, item.rotationY ?? 0, 0)
    _instanceDummy.scale.set(...item.scale)
    _instanceDummy.updateMatrix()
    mesh.setMatrixAt(idx, _instanceDummy.matrix)
  })
  mesh.instanceMatrix.needsUpdate = true
  mesh.computeBoundingSphere()
}

interface SharedBuildingMaterials {
  stone: THREE.MeshStandardMaterial
  concrete: THREE.MeshStandardMaterial
  plinth: THREE.MeshStandardMaterial
  parapetStucco: THREE.MeshStandardMaterial
  solarPanel: THREE.MeshStandardMaterial
  solarTank: THREE.MeshStandardMaterial
  handleSteel: THREE.MeshStandardMaterial
  keycard: THREE.MeshStandardMaterial
  storefrontGlass: THREE.Material
  doorGlass: THREE.Material
  vestibuleGlass: THREE.Material
  vestibuleBackdrop: THREE.MeshStandardMaterial
  stairwellGlass: THREE.MeshStandardMaterial
  soffit: THREE.MeshStandardMaterial
  stuccoMap: THREE.CanvasTexture
  stuccoBump: THREE.CanvasTexture
  stuccoRough: THREE.CanvasTexture
}

function ApartmentBlockBody({
  spec,
  blockUnits,
  showStatusOverlay,
  selectedUnitId,
  nightFactor,
  enableReflector,
  enableInteriorLights,
  interiorLightsActive,
  maxInteriorLights,
  mountInteriors,
  castDetailShadows,
  usePhysicalGlass,
  textureSize,
  anisotropy,
  finishPreset,
  isSelected,
  onSelect,
  onSelectUnit,
  materials,
}: {
  spec: BuildingSpec
  blockUnits: UnitConfig[]
  showStatusOverlay: boolean
  selectedUnitId: string | null
  nightFactor: number
  enableReflector: boolean
  enableInteriorLights: boolean
  interiorLightsActive: boolean
  maxInteriorLights: number
  mountInteriors: boolean
  castDetailShadows: boolean
  usePhysicalGlass: boolean
  textureSize: number
  anisotropy: number
  finishPreset: FinishPreset
  isSelected: boolean
  onSelect?: (id: string) => void
  onSelectUnit?: (unit: UnitConfig) => void
  materials: SharedBuildingMaterials
}) {
  const totalHeight = spec.floors * spec.floorHeight
  const f = spec.facing
  const wz = (lz: number) => f * lz
  const blockStatusColor = useMemo(() => {
    if (blockUnits.some((u) => u.status === 'available')) return STATUS_COLORS.available
    if (blockUnits.some((u) => u.status === 'reserved')) return STATUS_COLORS.reserved
    if (blockUnits.length > 0) return STATUS_COLORS.sold
    return '#e5c185'
  }, [blockUnits])

  const blockMats = useMemo(() => {
    const facade = new THREE.MeshStandardMaterial({
      color: spec.facadeColor,
      map: materials.stuccoMap,
      bumpMap: materials.stuccoBump,
      bumpScale: 0.015,
      roughnessMap: materials.stuccoRough,
      roughness: 0.8,
      side: THREE.DoubleSide,
    })
    const accent = new THREE.MeshStandardMaterial({
      color: spec.accentColor,
      roughness: 0.72,
    })
    const trim = new THREE.MeshStandardMaterial({
      color: spec.trimColor,
      metalness: 0.62,
      roughness: 0.34,
    })
    return { facade, accent, trim }
  }, [spec.facadeColor, spec.accentColor, spec.trimColor, materials.stuccoMap, materials.stuccoBump, materials.stuccoRough])

  useEffect(() => {
    return () => {
      blockMats.facade.dispose()
      blockMats.accent.dispose()
      blockMats.trim.dispose()
    }
  }, [blockMats])

  const signTexture = useMemo(
    () =>
      getBuildingSignTexture(
        spec.blockNumber,
        spec.name,
        spec.subtitle,
        spec.accentColor,
        spec.hasExplorableInterior,
      ),
    [spec],
  )

  const upperStartY = spec.hasExplorableInterior ? 6.05 : 3.2
  const upperHeight = totalHeight - upperStartY

  return (
    <group
      position={spec.position}
      onClick={(e) => {
        if (!onSelect) return
        e.stopPropagation()
        onSelect(spec.id)
      }}
    >
      {/* Ground foundation granite plinth */}
      <mesh position={[0, 0.14, 0]} material={materials.plinth} receiveShadow>
        <boxGeometry args={[spec.width + 0.52, 0.28, spec.depth + 0.52]} />
      </mesh>

      {spec.hasExplorableInterior ? (
        <>
          {/* Hollow Ground Floor Shell (y: 0.22..3.20) with 2.9m open lobby entrance */}
          <mesh position={[-4.82, 1.71, wz(5.02)]} material={materials.stone} castShadow receiveShadow>
            <boxGeometry args={[6.75, 2.98, 0.34]} />
          </mesh>
          <mesh position={[4.82, 1.71, wz(5.02)]} material={materials.stone} castShadow receiveShadow>
            <boxGeometry args={[6.75, 2.98, 0.34]} />
          </mesh>
          <mesh position={[0, 2.93, wz(5.02)]} material={materials.stone} castShadow>
            <boxGeometry args={[2.9, 0.54, 0.34]} />
          </mesh>
          {/* Ground floor storefront glazing flanking open portal */}
          {[-3.0, 3.0].map((gx) => (
            <mesh key={`gf-glaze-${gx}`} position={[gx, 1.48, wz(5.16)]} material={materials.storefrontGlass}>
              <boxGeometry args={[2.5, 2.4, 0.08]} />
            </mesh>
          ))}
          {/* Open Lobby Portal Aluminum Frame & Pinned-open glass door leaves */}
          <mesh position={[-1.45, 1.44, wz(5.02)]} material={blockMats.trim}>
            <boxGeometry args={[0.1, 2.45, 0.38]} />
          </mesh>
          <mesh position={[1.45, 1.44, wz(5.02)]} material={blockMats.trim}>
            <boxGeometry args={[0.1, 2.45, 0.38]} />
          </mesh>
          {[-1.36, 1.36].map((dx) => (
            <mesh key={`open-door-${dx}`} position={[dx, 1.35, wz(4.52)]} material={materials.doorGlass}>
              <boxGeometry args={[0.06, 2.28, 0.92]} />
            </mesh>
          ))}
          {/* Ground floor Back, West & East walls */}
          <mesh position={[0, 1.71, wz(-5.02)]} material={materials.stone} castShadow receiveShadow>
            <boxGeometry args={[spec.width + 0.36, 2.98, 0.34]} />
          </mesh>
          <mesh position={[-8.02, 1.71, 0]} material={materials.stone} castShadow receiveShadow>
            <boxGeometry args={[0.34, 2.98, spec.depth + 0.36]} />
          </mesh>
          <mesh position={[8.02, 1.71, 0]} material={materials.stone} castShadow receiveShadow>
            <boxGeometry args={[0.34, 2.98, spec.depth + 0.36]} />
          </mesh>

          {/* Hollow 1st Floor Shell (y: 3.20..6.05) with open balcony sliding patio door */}
          <mesh position={[-3.88, 4.62, wz(5.0)]} material={blockMats.facade} castShadow receiveShadow>
            <boxGeometry args={[8.55, 2.85, 0.3]} />
          </mesh>
          <mesh position={[5.68, 4.62, wz(5.0)]} material={blockMats.facade} castShadow receiveShadow>
            <boxGeometry args={[4.95, 2.85, 0.3]} />
          </mesh>
          <mesh position={[1.8, 5.8, wz(5.0)]} material={blockMats.facade} castShadow>
            <boxGeometry args={[2.8, 0.5, 0.3]} />
          </mesh>
          <mesh position={[0, 4.62, wz(-5.0)]} material={blockMats.facade} castShadow receiveShadow>
            <boxGeometry args={[spec.width + 0.3, 2.85, 0.3]} />
          </mesh>
          <mesh position={[-8.0, 4.62, 0]} material={blockMats.facade} castShadow receiveShadow>
            <boxGeometry args={[0.3, 2.85, spec.depth + 0.25]} />
          </mesh>
          <mesh position={[8.0, 4.62, 0]} material={blockMats.facade} castShadow receiveShadow>
            <boxGeometry args={[0.3, 2.85, spec.depth + 0.25]} />
          </mesh>
          {/* Mount Full Lazy-Loaded Interior progressively */}
          {mountInteriors && (
            <Suspense fallback={null}>
              {spec.modelAssets?.interiorUrl ? (
                <BlockGltfModel
                  modelUrl={spec.modelAssets.interiorUrl}
                  position={[0, 0, 0]}
                  rotationY={0}
                  blockId={spec.id}
                  fallback={
                    <LazyInteriors
                      spec={spec}
                      nightFactor={nightFactor}
                      enableReflector={enableReflector}
                      enableInteriorLights={enableInteriorLights}
                      interiorLightsActive={interiorLightsActive}
                      maxInteriorLights={maxInteriorLights}
                      castDetailShadows={castDetailShadows}
                      usePhysicalGlass={usePhysicalGlass}
                      textureSize={textureSize}
                      anisotropy={anisotropy}
                      finishPreset={finishPreset}
                    />
                  }
                />
              ) : (
                <LazyInteriors
                  spec={spec}
                  nightFactor={nightFactor}
                  enableReflector={enableReflector}
                  enableInteriorLights={enableInteriorLights}
                  interiorLightsActive={interiorLightsActive}
                  maxInteriorLights={maxInteriorLights}
                  castDetailShadows={castDetailShadows}
                  usePhysicalGlass={usePhysicalGlass}
                  textureSize={textureSize}
                  anisotropy={anisotropy}
                  finishPreset={finishPreset}
                />
              )}
            </Suspense>
          )}
        </>
      ) : (
        <>
          {/* Non-explorable block: Solid stone ground floor podium with recessed secure vestibule */}
          <mesh position={[0, 1.6, 0]} material={materials.stone} castShadow receiveShadow>
            <boxGeometry args={[spec.width + 0.36, 3.2, spec.depth + 0.36]} />
          </mesh>
          {/* Recessed glazed vestibule (real visual depth behind locked doors) */}
          <group position={[0, 0, wz(spec.depth / 2 + 0.18)]}>
            {/* Recessed inner lobby backdrop behind glass */}
            <mesh position={[0, 1.4, -wz(0.08)]} material={materials.vestibuleBackdrop}>
              <boxGeometry args={[4.4, 2.65, 0.08]} />
            </mesh>
            {/* Outer glazing */}
            <mesh position={[0, 1.4, wz(0.04)]} material={materials.vestibuleGlass}>
              <boxGeometry args={[4.4, 2.65, 0.06]} />
            </mesh>
            {/* Closed Security Double Doors + Stainless Pull Handles */}
            <mesh position={[0, 1.25, wz(0.09)]} material={blockMats.trim}>
              <boxGeometry args={[2.0, 2.35, 0.08]} />
            </mesh>
            {[-0.22, 0.22].map((hx) => (
              <mesh key={`handle-${hx}`} position={[hx, 1.18, wz(0.16)]} material={materials.handleSteel}>
                <cylinderGeometry args={[0.018, 0.018, 0.65, 8]} />
              </mesh>
            ))}
            {/* Keycard Access Reader */}
            <mesh position={[1.22, 1.28, wz(0.08)]} material={materials.keycard}>
              <boxGeometry args={[0.1, 0.18, 0.05]} />
            </mesh>
          </group>
        </>
      )}

      {/* Closed massing is retained only for blocks without explorable interiors.
          Explorable blocks receive per-storey perimeter walls from Interiors. */}
      {!spec.hasExplorableInterior && (
        <mesh position={[0, upperStartY + upperHeight / 2, 0]} material={blockMats.facade} castShadow receiveShadow>
          <boxGeometry args={[spec.width, upperHeight, spec.depth]} />
        </mesh>
      )}

      {/* Vertical Architectural Accent Fins on Front & Back */}
      {[-5.6, 0, 5.6].map((x) => (
        <mesh
          key={`fin-${x}`}
          position={[x, 3.2 + (totalHeight - 3.2) / 2, 0]}
          material={blockMats.accent}
          castShadow={castDetailShadows}
          receiveShadow
        >
          <boxGeometry args={[0.52, totalHeight - 2.9, spec.depth + 0.34]} />
        </mesh>
      ))}

      {/* Rainwater Downpipes along building corners */}
      {[
        [-spec.width / 2 - 0.06, spec.depth / 2 - 0.25],
        [spec.width / 2 + 0.06, spec.depth / 2 - 0.25],
        [-spec.width / 2 - 0.06, -spec.depth / 2 + 0.25],
        [spec.width / 2 + 0.06, -spec.depth / 2 + 0.25],
      ].map(([px, pz], idx) => (
        <mesh key={`pipe-${idx}`} position={[px, totalHeight / 2, pz]} material={blockMats.trim} castShadow={castDetailShadows}>
          <cylinderGeometry args={[0.06, 0.06, totalHeight, 8]} />
        </mesh>
      ))}

      {/* Street-side Vertical Stairwell Curtain Glass */}
      <mesh position={[0, totalHeight / 2 + 0.4, -f * (spec.depth / 2 + 0.08)]} material={materials.stairwellGlass}>
        <boxGeometry args={[2.1, totalHeight - 1.4, 0.14]} />
      </mesh>

      {/* Cantilevered Entrance Canopy + Columns + Architectural Plaque */}
      <group position={[0, 0, wz(spec.depth / 2)]}>
        <mesh position={[0, 3.08, wz(1.05)]} material={blockMats.trim} castShadow receiveShadow>
          <boxGeometry args={[5.4, 0.22, 2.05]} />
        </mesh>
        {/* Warm soffit fascia accent */}
        <mesh position={[0, 2.95, wz(1.02)]} material={materials.soffit}>
          <boxGeometry args={[5.1, 0.04, 1.85]} />
        </mesh>
        {[-2.4, 2.4].map((cx) => (
          <mesh key={`col-${cx}`} position={[cx, 1.52, wz(1.7)]} material={blockMats.trim} castShadow={castDetailShadows}>
            <cylinderGeometry args={[0.11, 0.12, 3.04, 10]} />
          </mesh>
        ))}

        {/* Building Number & Name Plaque beside entrance */}
        <mesh
          position={[-3.3, 1.72, wz(0.22)]}
          rotation={[0, f === 1 ? 0 : Math.PI, 0]}
        >
          <boxGeometry args={[1.65, 0.64, 0.06]} />
          <meshStandardMaterial map={signTexture} roughness={0.35} metalness={0.15} />
        </mesh>

        {nightFactor > 0.05 && (castDetailShadows || spec.hasExplorableInterior) && (
          <pointLight
            position={[0, 2.7, wz(1.15)]}
            color="#ffd194"
            intensity={nightFactor * 2.1}
            distance={10}
            decay={2}
          />
        )}
      </group>

      {/* Rooftop Parapet Walls + Metal Coping */}
      <mesh position={[0, totalHeight + 0.44, spec.depth / 2 - 0.15]} material={materials.parapetStucco} castShadow={castDetailShadows}>
        <boxGeometry args={[spec.width + 0.32, 0.88, 0.3]} />
      </mesh>
      <mesh position={[0, totalHeight + 0.44, -spec.depth / 2 + 0.15]} material={materials.parapetStucco} castShadow={castDetailShadows}>
        <boxGeometry args={[spec.width + 0.32, 0.88, 0.3]} />
      </mesh>
      <mesh position={[-spec.width / 2 + 0.15, totalHeight + 0.44, 0]} material={materials.parapetStucco} castShadow={castDetailShadows}>
        <boxGeometry args={[0.3, 0.88, spec.depth]} />
      </mesh>
      <mesh position={[spec.width / 2 - 0.15, totalHeight + 0.44, 0]} material={materials.parapetStucco} castShadow={castDetailShadows}>
        <boxGeometry args={[0.3, 0.88, spec.depth]} />
      </mesh>
      {/* Roof surface membrane */}
      <mesh position={[0, totalHeight + 0.02, 0]} material={materials.concrete} receiveShadow>
        <boxGeometry args={[spec.width - 0.3, 0.08, spec.depth - 0.3]} />
      </mesh>

      {/* Rooftop Penthouse Overrun + Solar Collectors + Water Tank */}
      <mesh position={[0, totalHeight + 1.15, -f * 1.5]} material={blockMats.accent} castShadow receiveShadow>
        <boxGeometry args={[4.4, 2.3, 3.4]} />
      </mesh>
      <mesh position={[0, totalHeight + 2.35, -f * 1.5]} material={blockMats.trim} castShadow={castDetailShadows}>
        <boxGeometry args={[4.85, 0.22, 3.85]} />
      </mesh>
      {[-4.8, 4.8].map((sx) => (
        <group key={`solar-${sx}`} position={[sx, totalHeight + 0.35, 1.2]}>
          <mesh rotation={[-0.38, 0, 0]} material={materials.solarPanel} castShadow={castDetailShadows}>
            <boxGeometry args={[2.5, 0.08, 1.5]} />
          </mesh>
          <mesh position={[0, 0.35, -0.55]} rotation={[0, 0, Math.PI / 2]} material={materials.solarTank}>
            <cylinderGeometry args={[0.2, 0.2, 2.2, 10]} />
          </mesh>
        </group>
      ))}

      {/* Subtle architectural selection or status highlight ring on ground */}
      {(isSelected || showStatusOverlay) && (
        <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.06, 0]}>
          <ringGeometry args={[10.4, 10.95, 48]} />
          <meshBasicMaterial
            color={showStatusOverlay ? blockStatusColor : '#e5c185'}
            transparent
            opacity={isSelected ? 0.9 : 0.68}
          />
        </mesh>
      )}

      {/* Availability unit markers along courtyard facade */}
      {showStatusOverlay &&
        blockUnits.map((unit, idx) => {
          const y = Math.min(totalHeight - 0.9, 1.8 + unit.floor * spec.floorHeight)
          const xOffset =
            blockUnits.length === 1
              ? 0
              : ((idx / Math.max(1, blockUnits.length - 1)) - 0.5) * (spec.width * 0.65)
          const isUnitSelected = unit.id === selectedUnitId
          return (
            <mesh
              key={unit.id}
              position={[xOffset, y, wz(spec.depth / 2 + 1.35)]}
              onClick={(e) => {
                e.stopPropagation()
                onSelectUnit?.(unit)
              }}
            >
              <boxGeometry args={[isUnitSelected ? 1.55 : 1.15, isUnitSelected ? 0.68 : 0.5, 0.24]} />
              <meshStandardMaterial
                color={STATUS_COLORS[unit.status]}
                emissive={STATUS_COLORS[unit.status]}
                emissiveIntensity={isUnitSelected ? 1.4 : 0.6}
                roughness={0.3}
              />
            </mesh>
          )
        })}
    </group>
  )
}

function Gatehouse({
  nightFactor,
  zPos,
  textureSize,
  anisotropy,
  castDetailShadows,
}: {
  nightFactor: number
  zPos: number
  textureSize: number
  anisotropy: number
  castDetailShadows: boolean
}) {
  const mats = useMemo(() => {
    const lib = getMaterialLibrary(textureSize, anisotropy)
    return {
      stone: new THREE.MeshStandardMaterial({
        map: lib.stone.map,
        bumpMap: lib.stone.bumpMap,
        bumpScale: 0.03,
        color: '#a3998b',
        roughness: 0.85,
      }),
      stucco: new THREE.MeshStandardMaterial({
        map: lib.stucco.map,
        color: '#e7dfd2',
        roughness: 0.75,
      }),
    }
  }, [textureSize, anisotropy])

  useEffect(() => {
    return () => {
      mats.stone.dispose()
      mats.stucco.dispose()
    }
  }, [mats])

  return (
    <group position={[0, 0, zPos]}>
      {/* Central security kiosk */}
      <mesh position={[0, 1.45, 0]} material={mats.stucco} castShadow receiveShadow>
        <boxGeometry args={[2.5, 2.9, 2.8]} />
      </mesh>
      <mesh position={[0, 1.65, 0]}>
        <boxGeometry args={[2.6, 1.15, 2.9]} />
        <meshStandardMaterial
          color="#263d4b"
          emissive="#ffd28a"
          emissiveIntensity={nightFactor * 1.1}
          roughness={0.16}
          metalness={0.55}
        />
      </mesh>
      {/* Stone entrance pillars */}
      {[-5.2, 5.2].map((px) => (
        <mesh key={`gate-pillar-${px}`} position={[px, 2.0, 0]} material={mats.stone} castShadow receiveShadow>
          <boxGeometry args={[1.15, 4.0, 1.45]} />
        </mesh>
      ))}
      {/* Estate Entrance Signboard */}
      <mesh position={[0, 4.0, 0]} castShadow receiveShadow>
        <boxGeometry args={[12.4, 0.48, 4.2]} />
        <meshStandardMaterial color="#344149" metalness={0.45} roughness={0.42} />
      </mesh>
      <mesh position={[0, 3.74, 0]}>
        <boxGeometry args={[11.8, 0.08, 3.6]} />
        <meshStandardMaterial
          color="#c89e6e"
          emissive="#ffb866"
          emissiveIntensity={nightFactor * 0.45}
          roughness={0.55}
        />
      </mesh>
      {/* Boom barrier gates (entry right, exit left) */}
      {[-3.0, 3.0].map((bx) => (
        <group key={`boom-${bx}`} position={[bx, 0, -0.5]}>
          <mesh position={[bx > 0 ? 1.5 : -1.5, 0.55, 0]} castShadow={castDetailShadows}>
            <boxGeometry args={[0.32, 1.1, 0.32]} />
            <meshStandardMaterial color="#d49b38" roughness={0.48} />
          </mesh>
          <mesh position={[0, 0.95, 0]} castShadow={castDetailShadows}>
            <boxGeometry args={[2.9, 0.08, 0.08]} />
            <meshStandardMaterial color="#d94638" roughness={0.38} />
          </mesh>
        </group>
      ))}
      {nightFactor > 0.05 && (
        <pointLight
          position={[0, 3.4, 0]}
          color="#ffd599"
          intensity={nightFactor * 3.5}
          distance={16}
          decay={2}
        />
      )}
    </group>
  )
}

export default function Buildings({
  layout,
  units,
  showStatusOverlay,
  selectedUnitId,
  nightFactor,
  enableReflector = false,
  enableInteriorLights = true,
  maxInteriorLights = 8,
  castDetailShadows = true,
  usePhysicalGlass = true,
  textureSize = 256,
  anisotropy = 4,
  finishPreset,
  selectedBuildingId,
  onSelectBuilding,
  onSelectUnit,
}: BuildingsProps) {
  const slabBandRef = useRef<THREE.InstancedMesh>(null)
  const balconySlabRef = useRef<THREE.InstancedMesh>(null)
  const balconyRailRef = useRef<THREE.InstancedMesh>(null)
  const balconyGlassRef = useRef<THREE.InstancedMesh>(null)
  const frameRef = useRef<THREE.InstancedMesh>(null)
  const sillRef = useRef<THREE.InstancedMesh>(null)
  const unlitGlassRef = useRef<THREE.InstancedMesh>(null)
  const litGlassRef = useRef<THREE.InstancedMesh>(null)
  const acUnitRef = useRef<THREE.InstancedMesh>(null)

  // Progressive initialization: mount interior chunks right after first frame (or immediately when inspecting/walking)
  const [interiorsReady, setInteriorsReady] = useState(enableInteriorLights)
  useEffect(() => {
    if (enableInteriorLights) {
      setInteriorsReady(true)
      return
    }
    const timer = window.setTimeout(() => setInteriorsReady(true), 120)
    return () => window.clearTimeout(timer)
  }, [enableInteriorLights])

  const unitsByBlock = useMemo(() => {
    const map = new Map<string, UnitConfig[]>()
    for (const u of units) {
      const list = map.get(u.blockId)
      if (list) list.push(u)
      else map.set(u.blockId, [u])
    }
    return map
  }, [units])

  const materials = useMemo<SharedBuildingMaterials>(() => {
    const lib = getMaterialLibrary(textureSize, anisotropy)
    return {
      stone: new THREE.MeshStandardMaterial({
        map: lib.stone.map,
        bumpMap: lib.stone.bumpMap,
        bumpScale: 0.028,
        roughnessMap: lib.stone.roughnessMap,
        color: '#9c9387',
        roughness: 0.85,
      }),
      concrete: new THREE.MeshStandardMaterial({
        map: lib.concrete.map,
        bumpMap: lib.concrete.bumpMap,
        bumpScale: 0.015,
        color: '#d8d0c3',
        roughness: 0.8,
      }),
      plinth: new THREE.MeshStandardMaterial({
        color: '#555859',
        roughness: 0.85,
      }),
      parapetStucco: new THREE.MeshStandardMaterial({
        color: '#e5ded2',
        map: lib.stucco.map,
        roughness: 0.78,
      }),
      solarPanel: new THREE.MeshStandardMaterial({
        color: '#1d3247',
        metalness: 0.7,
        roughness: 0.18,
      }),
      solarTank: new THREE.MeshStandardMaterial({
        color: '#d8dde0',
        metalness: 0.65,
        roughness: 0.28,
      }),
      handleSteel: new THREE.MeshStandardMaterial({
        color: '#d4d8db',
        metalness: 0.88,
        roughness: 0.2,
      }),
      keycard: new THREE.MeshStandardMaterial({
        color: '#1d2226',
        emissive: '#d94436',
        emissiveIntensity: 1.2,
      }),
      storefrontGlass: usePhysicalGlass
        ? new THREE.MeshPhysicalMaterial({
            color: '#7fa4b5',
            emissive: '#ffcf8c',
            emissiveIntensity: 0,
            transparent: true,
            opacity: 0.44,
            roughness: 0.08,
            metalness: 0.28,
            reflectivity: 0.85,
            ior: 1.45,
          })
        : new THREE.MeshStandardMaterial({
            color: '#7fa4b5',
            emissive: '#ffcf8c',
            emissiveIntensity: 0,
            transparent: true,
            opacity: 0.44,
            roughness: 0.12,
            metalness: 0.35,
          }),
      doorGlass: usePhysicalGlass
        ? new THREE.MeshPhysicalMaterial({
            color: '#8eb4c5',
            transparent: true,
            opacity: 0.48,
            roughness: 0.08,
          })
        : new THREE.MeshStandardMaterial({
            color: '#8eb4c5',
            transparent: true,
            opacity: 0.48,
            roughness: 0.12,
            metalness: 0.2,
          }),
      vestibuleGlass: usePhysicalGlass
        ? new THREE.MeshPhysicalMaterial({
            color: '#4d6d7d',
            emissive: '#ffd28a',
            emissiveIntensity: 0,
            transparent: true,
            opacity: 0.72,
            roughness: 0.12,
            metalness: 0.35,
          })
        : new THREE.MeshStandardMaterial({
            color: '#4d6d7d',
            emissive: '#ffd28a',
            emissiveIntensity: 0,
            transparent: true,
            opacity: 0.72,
            roughness: 0.14,
            metalness: 0.38,
          }),
      vestibuleBackdrop: new THREE.MeshStandardMaterial({
        color: '#7c634a',
        emissive: '#ffca80',
        emissiveIntensity: 0.25,
        roughness: 0.75,
      }),
      stairwellGlass: new THREE.MeshStandardMaterial({
        color: '#3b5a6c',
        emissive: '#ffca7a',
        emissiveIntensity: 0,
        roughness: 0.18,
        metalness: 0.5,
      }),
      soffit: new THREE.MeshStandardMaterial({
        color: '#b98e62',
        emissive: '#ffcb85',
        emissiveIntensity: 0,
        roughness: 0.6,
      }),
      stuccoMap: lib.stucco.map,
      stuccoBump: lib.stucco.bumpMap,
      stuccoRough: lib.stucco.roughnessMap,
    }
  }, [textureSize, anisotropy, usePhysicalGlass])

  useEffect(() => {
    ;(materials.storefrontGlass as THREE.MeshStandardMaterial).emissiveIntensity = nightFactor * 0.42
    ;(materials.vestibuleGlass as THREE.MeshStandardMaterial).emissiveIntensity = nightFactor * 0.55
    materials.vestibuleBackdrop.emissiveIntensity = 0.25 + nightFactor * 0.7
    materials.stairwellGlass.emissiveIntensity = nightFactor * 0.55
    materials.soffit.emissiveIntensity = nightFactor * 0.35
  }, [materials, nightFactor])

  useEffect(() => {
    return () => {
      materials.stone.dispose()
      materials.concrete.dispose()
      materials.plinth.dispose()
      materials.parapetStucco.dispose()
      materials.solarPanel.dispose()
      materials.solarTank.dispose()
      materials.handleSteel.dispose()
      materials.keycard.dispose()
      materials.storefrontGlass.dispose()
      materials.doorGlass.dispose()
      materials.vestibuleGlass.dispose()
      materials.vestibuleBackdrop.dispose()
      materials.stairwellGlass.dispose()
      materials.soffit.dispose()
    }
  }, [materials])

  const instances = useMemo(() => {
    const slabBands: InstanceTransform[] = []
    const balconySlabs: InstanceTransform[] = []
    const balconyRails: InstanceTransform[] = []
    const balconyGlasses: InstanceTransform[] = []
    const frames: InstanceTransform[] = []
    const sills: InstanceTransform[] = []
    const unlitGlasses: InstanceTransform[] = []
    const litGlasses: InstanceTransform[] = []
    const acUnits: InstanceTransform[] = []

    const bayXs = [-5.75, -2.05, 2.05, 5.75]
    const sideZs = [-2.5, 2.5]

    layout.buildings.forEach((b) => {
      const [bx, , bz] = b.position

      // Horizontal floor slab cornices
      for (let f = 1; f < b.floors; f++) {
        const y = 3.2 + (f - 1) * b.floorHeight
        slabBands.push({
          position: [bx, y, bz],
          scale: [b.width + 0.34, 0.22, b.depth + 0.34],
        })
      }

      // Upper residential floors
      for (let f = 1; f < b.floors; f++) {
        const floorBaseY = 3.2 + (f - 1) * b.floorHeight
        const winY = floorBaseY + 1.45

        for (const side of [-1, 1] as const) {
          const faceZ = bz + side * (b.depth / 2)

          bayXs.forEach((ox, bayIdx) => {
            const wx = bx + ox
            // Skip middle stairwell slot on street-facing side
            if (side === -b.facing && Math.abs(ox) < 2.5) return

            // Skip open balcony sliding door & Unit 101 exterior slots on Floor 1 of explorable blocks
            const isOpenBalconyBay =
              b.hasExplorableInterior &&
              f === 1 &&
              side === b.facing &&
              ox > 0 &&
              ox < 4
            if (isOpenBalconyBay) return

            // Window / sliding door frame & concrete sill
            frames.push({
              position: [wx, winY, faceZ + side * 0.05],
              scale: [2.18, 1.88, 0.16],
            })
            sills.push({
              position: [wx, floorBaseY + 0.48, faceZ + side * 0.12],
              scale: [2.32, 0.08, 0.22],
            })

            const isLit = ((f * 7 + bayIdx * 3 + b.warmLitSeed + (side > 0 ? 1 : 2)) % 10) < 6
            const glassTarget = isLit ? litGlasses : unlitGlasses
            glassTarget.push({
              position: [wx, winY, faceZ + side * 0.09],
              scale: [1.92, 1.64, 0.08],
            })

            // Projecting balcony on outer bays and courtyard-facing bays (except Unit 101 which has custom walkable balcony)
            const isUnit101CustomBalcony =
              b.hasExplorableInterior && f === 1 && side === b.facing && ox > -1 && ox < 4.2
            const hasBalcony = !isUnit101CustomBalcony && (side === b.facing || Math.abs(ox) > 4)
            if (hasBalcony) {
              balconySlabs.push({
                position: [wx, floorBaseY + 0.08, faceZ + side * 0.6],
                scale: [2.65, 0.15, 1.2],
              })
              balconyGlasses.push({
                position: [wx, floorBaseY + 0.56, faceZ + side * 1.15],
                scale: [2.58, 0.84, 0.05],
              })
              balconyRails.push({
                position: [wx, floorBaseY + 1.0, faceZ + side * 1.15],
                scale: [2.64, 0.06, 0.08],
              })
              // Exterior AC condenser unit tucked on rear/outer balconies
              if (side === -b.facing && f % 2 === 1) {
                acUnits.push({
                  position: [wx + (ox > 0 ? 0.72 : -0.72), floorBaseY + 0.55, faceZ + side * 0.35],
                  scale: [0.68, 0.52, 0.28],
                })
              }
            }
          })
        }

        // Side gable windows (West & East)
        for (const sideX of [-1, 1] as const) {
          const faceX = bx + sideX * (b.width / 2)
          sideZs.forEach((oz, zIdx) => {
            const wz = bz + oz
            frames.push({
              position: [faceX + sideX * 0.05, winY, wz],
              scale: [1.78, 1.52, 0.14],
              rotationY: Math.PI / 2,
            })
            sills.push({
              position: [faceX + sideX * 0.11, floorBaseY + 0.62, wz],
              scale: [1.9, 0.08, 0.2],
              rotationY: Math.PI / 2,
            })
            const isLit = ((f * 5 + zIdx * 4 + b.warmLitSeed) % 10) < 5
            const glassTarget = isLit ? litGlasses : unlitGlasses
            glassTarget.push({
              position: [faceX + sideX * 0.09, winY, wz],
              scale: [1.52, 1.28, 0.07],
              rotationY: Math.PI / 2,
            })
          })
        }
      }
    })

    return {
      slabBands,
      balconySlabs,
      balconyRails,
      balconyGlasses,
      frames,
      sills,
      unlitGlasses,
      litGlasses,
      acUnits,
    }
  }, [layout.buildings])

  useLayoutEffect(() => {
    populateInstances(slabBandRef.current, instances.slabBands)
    populateInstances(balconySlabRef.current, instances.balconySlabs)
    populateInstances(balconyRailRef.current, instances.balconyRails)
    populateInstances(balconyGlassRef.current, instances.balconyGlasses)
    populateInstances(frameRef.current, instances.frames)
    populateInstances(sillRef.current, instances.sills)
    populateInstances(unlitGlassRef.current, instances.unlitGlasses)
    populateInstances(litGlassRef.current, instances.litGlasses)
    populateInstances(acUnitRef.current, instances.acUnits)
  }, [instances])

  return (
    <group name="buildings-layer">
      {layout.buildings.map((spec) => {
        const proceduralBody = (
          <ApartmentBlockBody
            key={spec.id}
            spec={spec}
            blockUnits={unitsByBlock.get(spec.id) ?? []}
            showStatusOverlay={showStatusOverlay}
            selectedUnitId={selectedUnitId}
            nightFactor={nightFactor}
            enableReflector={enableReflector && enableInteriorLights}
            enableInteriorLights={selectedBuildingId === spec.id}
            interiorLightsActive={enableInteriorLights}
            maxInteriorLights={maxInteriorLights}
            mountInteriors={interiorsReady}
            castDetailShadows={castDetailShadows}
            usePhysicalGlass={usePhysicalGlass}
            textureSize={textureSize}
            anisotropy={anisotropy}
            finishPreset={finishPreset}
            isSelected={selectedBuildingId === spec.id}
            onSelect={onSelectBuilding}
            onSelectUnit={onSelectUnit}
            materials={materials}
          />
        )

        // Imported exterior models replace only non-walkable block shells. Walkable
        // blocks retain the procedural exterior because it is coupled to current navigation.
        const exteriorModelUrl = spec.modelAssets?.exteriorUrl ?? spec.modelUrl
        if (exteriorModelUrl && !spec.hasExplorableInterior) {
          return (
            <BlockGltfModel
              key={spec.id}
              modelUrl={exteriorModelUrl}
              position={spec.position}
              rotationY={spec.rotation}
              blockId={spec.id}
              onSelect={onSelectBuilding}
              fallback={proceduralBody}
            />
          )
        }
        return proceduralBody
      })}

      {layout.hasGatehouse && (
        <Gatehouse
          nightFactor={nightFactor}
          zPos={layout.bounds.minZ + 1.5}
          textureSize={textureSize}
          anisotropy={anisotropy}
          castDetailShadows={castDetailShadows}
        />
      )}

      <instancedMesh
        ref={slabBandRef}
        args={[undefined, undefined, instances.slabBands.length]}
        material={materials.concrete}
        castShadow={castDetailShadows}
        receiveShadow
      >
        <boxGeometry args={[1, 1, 1]} />
      </instancedMesh>

      <instancedMesh
        ref={balconySlabRef}
        args={[undefined, undefined, instances.balconySlabs.length]}
        material={materials.concrete}
        castShadow={castDetailShadows}
        receiveShadow
      >
        <boxGeometry args={[1, 1, 1]} />
      </instancedMesh>

      <instancedMesh
        ref={balconyRailRef}
        args={[undefined, undefined, instances.balconyRails.length]}
      >
        <boxGeometry args={[1, 1, 1]} />
        <meshStandardMaterial color="#36424a" metalness={0.7} roughness={0.28} />
      </instancedMesh>

      <instancedMesh
        ref={balconyGlassRef}
        args={[undefined, undefined, instances.balconyGlasses.length]}
      >
        <boxGeometry args={[1, 1, 1]} />
        {usePhysicalGlass ? (
          <meshPhysicalMaterial
            color="#7fa4b5"
            transparent
            opacity={0.46}
            roughness={0.1}
            metalness={0.22}
          />
        ) : (
          <meshStandardMaterial
            color="#7fa4b5"
            transparent
            opacity={0.46}
            roughness={0.14}
            metalness={0.25}
          />
        )}
      </instancedMesh>

      <instancedMesh
        ref={frameRef}
        args={[undefined, undefined, instances.frames.length]}
      >
        <boxGeometry args={[1, 1, 1]} />
        <meshStandardMaterial color="#364047" roughness={0.45} metalness={0.5} />
      </instancedMesh>

      <instancedMesh
        ref={sillRef}
        args={[undefined, undefined, instances.sills.length]}
        material={materials.concrete}
      >
        <boxGeometry args={[1, 1, 1]} />
      </instancedMesh>

      <instancedMesh
        ref={unlitGlassRef}
        args={[undefined, undefined, instances.unlitGlasses.length]}
      >
        <boxGeometry args={[1, 1, 1]} />
        <meshStandardMaterial color="#243c4a" roughness={0.14} metalness={0.62} />
      </instancedMesh>

      <instancedMesh
        ref={litGlassRef}
        args={[undefined, undefined, instances.litGlasses.length]}
      >
        <boxGeometry args={[1, 1, 1]} />
        <meshStandardMaterial
          color="#2c4452"
          emissive="#ffbe6b"
          emissiveIntensity={nightFactor * 1.45}
          roughness={0.18}
          metalness={0.5}
        />
      </instancedMesh>

      <instancedMesh
        ref={acUnitRef}
        args={[undefined, undefined, instances.acUnits.length]}
        castShadow={castDetailShadows}
      >
        <boxGeometry args={[1, 1, 1]} />
        <meshStandardMaterial color="#d2d5d6" roughness={0.55} metalness={0.25} />
      </instancedMesh>
    </group>
  )
}
