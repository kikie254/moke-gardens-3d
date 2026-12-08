import { useEffect, useLayoutEffect, useMemo, useRef } from 'react'
import * as THREE from 'three'
import { EstateLayoutData } from './estateLayout'
import { getMaterialLibrary, getWayfindingSignTexture } from './materials'

interface EnvironmentAndRoadsProps {
  layout: EstateLayoutData
  nightFactor: number
  showRoads: boolean
  showLandscape: boolean
  textureSize?: number
  anisotropy?: number
  castDetailShadows?: boolean
}

export default function EnvironmentAndRoads({
  layout,
  nightFactor,
  showRoads,
  showLandscape,
  textureSize = 256,
  anisotropy = 4,
  castDetailShadows = true,
}: EnvironmentAndRoadsProps) {
  const dashRef = useRef<THREE.InstancedMesh>(null)
  const bayLineRef = useRef<THREE.InstancedMesh>(null)
  const hedgeRef = useRef<THREE.InstancedMesh>(null)
  const drainGrateRef = useRef<THREE.InstancedMesh>(null)
  const pierRef = useRef<THREE.InstancedMesh>(null)
  const shrubRef = useRef<THREE.InstancedMesh>(null)
  const flowerRef = useRef<THREE.InstancedMesh>(null)

  const materials = useMemo(() => {
    const lib = getMaterialLibrary(textureSize, anisotropy)
    return {
      grass: new THREE.MeshStandardMaterial({
        map: lib.grass.map,
        bumpMap: lib.grass.bumpMap,
        bumpScale: 0.04,
        roughnessMap: lib.grass.roughnessMap,
        color: '#b4c8ab',
        roughness: 0.94,
      }),
      asphalt: new THREE.MeshStandardMaterial({
        map: lib.asphalt.map,
        bumpMap: lib.asphalt.bumpMap,
        bumpScale: 0.025,
        roughnessMap: lib.asphalt.roughnessMap,
        color: '#aeb4ba',
        roughness: 0.88,
      }),
      paver: new THREE.MeshStandardMaterial({
        map: lib.paver.map,
        bumpMap: lib.paver.bumpMap,
        bumpScale: 0.025,
        roughnessMap: lib.paver.roughnessMap,
        color: '#ede6da',
        roughness: 0.82,
      }),
      curb: new THREE.MeshStandardMaterial({
        map: lib.concrete.map,
        bumpMap: lib.concrete.bumpMap,
        bumpScale: 0.015,
        color: '#c2bab0',
        roughness: 0.84,
      }),
      wood: new THREE.MeshStandardMaterial({
        map: lib.wood.map,
        bumpMap: lib.wood.bumpMap,
        bumpScale: 0.02,
        color: '#a37a57',
        roughness: 0.68,
      }),
      stucco: new THREE.MeshStandardMaterial({
        map: lib.stucco.map,
        bumpMap: lib.stucco.bumpMap,
        bumpScale: 0.015,
        color: '#dfd8cb',
        roughness: 0.84,
      }),
      stone: new THREE.MeshStandardMaterial({
        map: lib.stone.map,
        bumpMap: lib.stone.bumpMap,
        bumpScale: 0.025,
        color: '#9e968a',
        roughness: 0.86,
      }),
      darkMetal: new THREE.MeshStandardMaterial({
        color: '#2c353c',
        metalness: 0.65,
        roughness: 0.35,
      }),
      binBody: new THREE.MeshStandardMaterial({
        color: '#344047',
        metalness: 0.5,
        roughness: 0.45,
      }),
      binRim: new THREE.MeshStandardMaterial({
        color: '#b98e62',
        metalness: 0.4,
        roughness: 0.4,
      }),
      soil: new THREE.MeshStandardMaterial({
        color: '#423326',
        roughness: 0.96,
      }),
    }
  }, [textureSize, anisotropy])

  useEffect(() => {
    return () => {
      Object.values(materials).forEach((m) => m.dispose())
    }
  }, [materials])

  const wayfindingTex = useMemo(() => {
    const lines = layout.buildings.slice(0, 4).map((b) => {
      const openTag = b.hasExplorableInterior ? ' (Open)' : ''
      return `${b.blockNumber} ${b.name}${openTag}`
    })
    return getWayfindingSignTexture(
      lines,
      `${layout.projectName.toUpperCase()} DIRECTORY`,
    )
  }, [layout.buildings, layout.projectName])

  const dashes = useMemo(() => {
    const items: Array<{ pos: [number, number, number]; rotY: number; len: number; width?: number }> = []
    const aveZ = layout.bounds.minZ - 6.5
    for (let x = -98; x <= 98; x += 5) {
      if (Math.abs(x) < 6) continue
      items.push({ pos: [x, 0.055, aveZ], rotY: 0, len: 2.4 })
    }
    if (layout.hasCentralCourtyard) {
      for (let x = -38; x <= 38; x += 4.5) {
        items.push({ pos: [x, 0.055, -24], rotY: 0, len: 2.0 })
        items.push({ pos: [x, 0.055, 32], rotY: 0, len: 2.0 })
      }
      for (let z = -19; z <= 27; z += 4.5) {
        items.push({ pos: [-44, 0.055, z], rotY: Math.PI / 2, len: 2.0 })
        items.push({ pos: [44, 0.055, z], rotY: Math.PI / 2, len: 2.0 })
      }
      for (let dx = -2.0; dx <= 2.0; dx += 0.8) {
        items.push({ pos: [dx, 0.058, -24], rotY: Math.PI / 2, len: 3.4, width: 0.38 })
        items.push({ pos: [dx, 0.058, 32], rotY: Math.PI / 2, len: 3.4, width: 0.38 })
        items.push({ pos: [-12.5 + dx * 0.6, 0.058, -24], rotY: Math.PI / 2, len: 3.2, width: 0.34 })
        items.push({ pos: [12.5 + dx * 0.6, 0.058, 32], rotY: Math.PI / 2, len: 3.2, width: 0.34 })
      }
    }
    return items
  }, [layout.bounds.minZ, layout.hasCentralCourtyard])

  const bayLines = useMemo(() => {
    return layout.parkingBays.map(
      (b) => [b.position[0] - 1.65, 0.055, b.position[2]] as [number, number, number],
    )
  }, [layout.parkingBays])

  const drainGrates = useMemo(() => {
    const items: Array<[number, number, number]> = []
    for (let x = -34; x <= 34; x += 17) {
      items.push([x, 0.05, -20.8], [x, 0.05, 28.8])
    }
    for (let z = -14; z <= 22; z += 18) {
      items.push([-40.8, 0.05, z], [40.8, 0.05, z])
    }
    return items
  }, [])

  const hedges = useMemo(() => {
    const list: Array<{ pos: [number, number, number]; scale: [number, number, number] }> = []
    layout.buildings.forEach((b) => {
      const [bx, , bz] = b.position
      list.push({ pos: [bx - 5.4, 0.42, bz + b.facing * 5.8], scale: [4.2, 0.58, 0.8] })
      list.push({ pos: [bx + 5.4, 0.42, bz + b.facing * 5.8], scale: [4.2, 0.58, 0.8] })
    })
    return list
  }, [layout.buildings])

  const wallPiers = useMemo(() => {
    const { minX, maxX, minZ, maxZ } = layout.bounds
    const pts: Array<[number, number, number]> = []
    for (let x = minX; x <= -8; x += 9.1) pts.push([x, 1.18, minZ])
    for (let x = 8; x <= maxX; x += 9.1) pts.push([x, 1.18, minZ])
    for (let x = minX; x <= maxX; x += 10.7) pts.push([x, 1.18, maxZ])
    for (let z = minZ + 7.5; z <= maxZ - 6; z += 12) {
      pts.push([minX, 1.18, z], [maxX, 1.18, z])
    }
    return pts
  }, [layout.bounds])

  const { shrubTransforms, flowerTransforms } = useMemo(() => {
    const shrubs: Array<{ pos: [number, number, number]; even: boolean }> = []
    const flowers: Array<{ pos: [number, number, number]; color: string }> = []
    layout.gardenBeds.forEach((bed) => {
      for (let idx = 0; idx < bed.shrubCount; idx++) {
        const frac = bed.shrubCount > 1 ? idx / (bed.shrubCount - 1) - 0.5 : 0
        const sx = bed.position[0] + frac * (bed.size[0] - 1.1)
        const sz = bed.position[2] + (idx % 2 === 0 ? -1 : 1) * 0.18
        shrubs.push({ pos: [sx, bed.position[1] + 0.36, sz], even: idx % 2 === 0 })
        if (idx % 2 === 1) {
          flowers.push({
            pos: [sx + 0.08, bed.position[1] + 0.58, sz + 0.06],
            color: bed.flowerColor,
          })
        }
      }
    })
    return { shrubTransforms: shrubs, flowerTransforms: flowers }
  }, [layout.gardenBeds])

  useLayoutEffect(() => {
    const dummy = new THREE.Object3D()
    if (dashRef.current) {
      dashes.forEach((d, i) => {
        dummy.position.set(...d.pos)
        dummy.rotation.set(0, d.rotY, 0)
        dummy.scale.set(d.len, 0.02, d.width ?? 0.22)
        dummy.updateMatrix()
        dashRef.current!.setMatrixAt(i, dummy.matrix)
      })
      dashRef.current.instanceMatrix.needsUpdate = true
    }
    if (bayLineRef.current) {
      bayLines.forEach((pos, i) => {
        dummy.position.set(...pos)
        dummy.rotation.set(0, 0, 0)
        dummy.scale.set(0.12, 0.02, 4.1)
        dummy.updateMatrix()
        bayLineRef.current!.setMatrixAt(i, dummy.matrix)
      })
      bayLineRef.current.instanceMatrix.needsUpdate = true
    }
    if (drainGrateRef.current) {
      drainGrates.forEach((pos, i) => {
        dummy.position.set(...pos)
        dummy.rotation.set(0, 0, 0)
        dummy.scale.set(0.85, 0.03, 0.48)
        dummy.updateMatrix()
        drainGrateRef.current!.setMatrixAt(i, dummy.matrix)
      })
      drainGrateRef.current.instanceMatrix.needsUpdate = true
    }
    if (hedgeRef.current) {
      hedges.forEach((h, i) => {
        dummy.position.set(...h.pos)
        dummy.rotation.set(0, 0, 0)
        dummy.scale.set(...h.scale)
        dummy.updateMatrix()
        hedgeRef.current!.setMatrixAt(i, dummy.matrix)
      })
      hedgeRef.current.instanceMatrix.needsUpdate = true
    }
    if (pierRef.current) {
      wallPiers.forEach((p, i) => {
        dummy.position.set(...p)
        dummy.rotation.set(0, 0, 0)
        dummy.scale.set(0.62, 2.36, 0.62)
        dummy.updateMatrix()
        pierRef.current!.setMatrixAt(i, dummy.matrix)
      })
      pierRef.current.instanceMatrix.needsUpdate = true
    }
    if (shrubRef.current) {
      shrubTransforms.forEach((s, i) => {
        dummy.position.set(...s.pos)
        dummy.rotation.set(0, 0, 0)
        dummy.scale.set(1, 1, 1)
        dummy.updateMatrix()
        shrubRef.current!.setMatrixAt(i, dummy.matrix)
      })
      shrubRef.current.instanceMatrix.needsUpdate = true
    }
    if (flowerRef.current) {
      const col = new THREE.Color()
      flowerTransforms.forEach((f, i) => {
        dummy.position.set(...f.pos)
        dummy.rotation.set(0, 0, 0)
        dummy.scale.set(1, 1, 1)
        dummy.updateMatrix()
        flowerRef.current!.setMatrixAt(i, dummy.matrix)
        col.set(f.color)
        flowerRef.current!.setColorAt(i, col)
      })
      flowerRef.current.instanceMatrix.needsUpdate = true
      if (flowerRef.current.instanceColor) flowerRef.current.instanceColor.needsUpdate = true
    }
  }, [dashes, bayLines, drainGrates, hedges, wallPiers, shrubTransforms, flowerTransforms, showRoads, showLandscape])

  const isNightShrubs = nightFactor > 0.5
  useLayoutEffect(() => {
    if (!shrubRef.current) return
    const col = new THREE.Color()
    shrubTransforms.forEach((s, i) => {
      col.set(isNightShrubs ? '#203824' : s.even ? '#37643b' : '#437345')
      shrubRef.current!.setColorAt(i, col)
    })
    if (shrubRef.current.instanceColor) shrubRef.current.instanceColor.needsUpdate = true
  }, [shrubTransforms, isNightShrubs, showLandscape])

  return (
    <group name="environment-and-roads">
      {/* Ground terrain with natural variegated turf texture */}
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0, 0]} material={materials.grass} receiveShadow>
        <planeGeometry args={[320, 320]} />
      </mesh>

      {showRoads && (
        <group name="roads-layer">
          {/* North Public Avenue */}
          <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.04, layout.bounds.minZ - 6.5]} material={materials.asphalt} receiveShadow>
            <planeGeometry args={[240, 9.2]} />
          </mesh>
          {/* Entry Boulevard */}
          <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.042, layout.bounds.minZ + 2.0]} material={materials.asphalt} receiveShadow>
            <planeGeometry args={[8.4, 15]} />
          </mesh>

          {layout.hasCentralCourtyard && (
            <>
              {/* Internal Loop Drives */}
              <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.04, -24]} material={materials.asphalt} receiveShadow>
                <planeGeometry args={[95.2, 7.2]} />
              </mesh>
              <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.04, 32]} material={materials.asphalt} receiveShadow>
                <planeGeometry args={[95.2, 7.2]} />
              </mesh>
              <mesh rotation={[-Math.PI / 2, 0, 0]} position={[-44, 0.041, 4]} material={materials.asphalt} receiveShadow>
                <planeGeometry args={[7.2, 63.2]} />
              </mesh>
              <mesh rotation={[-Math.PI / 2, 0, 0]} position={[44, 0.041, 4]} material={materials.asphalt} receiveShadow>
                <planeGeometry args={[7.2, 63.2]} />
              </mesh>

              {/* Speed Bumps at courtyard pedestrian crossings */}
              {[-24, 32].map((z) => (
                <mesh key={`bump-${z}`} position={[0, 0.055, z - 2.6]} receiveShadow>
                  <boxGeometry args={[7.0, 0.05, 0.42]} />
                  <meshStandardMaterial color="#d8a836" roughness={0.65} />
                </mesh>
              ))}

              {/* Parking Bay Aprons */}
              <mesh rotation={[-Math.PI / 2, 0, 0]} position={[-24.2, 0.038, -29.8]} material={materials.asphalt} receiveShadow>
                <planeGeometry args={[28.5, 4.6]} />
              </mesh>
              <mesh rotation={[-Math.PI / 2, 0, 0]} position={[24.2, 0.038, -29.8]} material={materials.asphalt} receiveShadow>
                <planeGeometry args={[28.5, 4.6]} />
              </mesh>
              <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.038, 37.8]} material={materials.asphalt} receiveShadow>
                <planeGeometry args={[74, 4.6]} />
              </mesh>

              {/* Raised Inner Perimeter Sidewalks with Kerb Edges */}
              <mesh position={[0, 0.07, -19.3]} material={materials.curb} receiveShadow>
                <boxGeometry args={[80.8, 0.14, 2.2]} />
              </mesh>
              <mesh position={[0, 0.07, 27.3]} material={materials.curb} receiveShadow>
                <boxGeometry args={[80.8, 0.14, 2.2]} />
              </mesh>
              <mesh position={[-39.3, 0.07, 4]} material={materials.curb} receiveShadow>
                <boxGeometry args={[2.2, 0.14, 48.8]} />
              </mesh>
              <mesh position={[39.3, 0.07, 4]} material={materials.curb} receiveShadow>
                <boxGeometry args={[2.2, 0.14, 48.8]} />
              </mesh>
            </>
          )}

          {/* Road Markings, Crosswalks, Bay Lines & Stormwater Drainage Grates */}
          <instancedMesh ref={dashRef} args={[undefined, undefined, dashes.length]}>
            <boxGeometry args={[1, 1, 1]} />
            <meshStandardMaterial color="#e6dec8" roughness={0.6} />
          </instancedMesh>
          {bayLines.length > 0 && (
            <instancedMesh ref={bayLineRef} args={[undefined, undefined, bayLines.length]}>
              <boxGeometry args={[1, 1, 1]} />
              <meshStandardMaterial color="#d4d7d9" roughness={0.65} />
            </instancedMesh>
          )}
          <instancedMesh ref={drainGrateRef} args={[undefined, undefined, drainGrates.length]}>
            <boxGeometry args={[1, 1, 1]} />
            <meshStandardMaterial color="#3c4348" metalness={0.75} roughness={0.42} />
          </instancedMesh>
        </group>
      )}

      {showLandscape && (
        <group name="landscape-walkways-and-amenities">
          {layout.hasCentralCourtyard && (
            <>
              {/* Central Courtyard Interlocking Stone Paver Promenade */}
              <mesh position={[0, 0.075, 4]} material={materials.paver} receiveShadow>
                <boxGeometry args={[76.4, 0.13, 3.6]} />
              </mesh>

              {/* Central Courtyard Plaza Pad + Decorative Feature Border */}
              <mesh position={[0, 0.08, 4]} material={materials.paver} receiveShadow>
                <cylinderGeometry args={[5.4, 5.4, 0.14, 32]} />
              </mesh>
              <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.155, 4]}>
                <ringGeometry args={[4.9, 5.35, 32]} />
                <meshStandardMaterial color="#7a7367" roughness={0.85} />
              </mesh>

              {/* Three North-South Cross Walkways */}
              {[-12.5, 0, 12.5].map((x) => (
                <mesh key={`cross-${x}`} position={[x, 0.072, 4]} material={materials.paver} receiveShadow>
                  <boxGeometry args={[2.4, 0.12, 46]} />
                </mesh>
              ))}

              {/* Walk-through Courtyard Timber & Stone Pergola */}
              <group position={[0, 0.14, 4]}>
                {[
                  [-3.0, -2.3],
                  [3.0, -2.3],
                  [-3.0, 2.3],
                  [3.0, 2.3],
                ].map(([px, pz], idx) => (
                  <mesh key={`perg-col-${idx}`} position={[px, 1.65, pz]} material={materials.stone} castShadow receiveShadow>
                    <boxGeometry args={[0.44, 3.3, 0.44]} />
                  </mesh>
                ))}
                {[-2.3, 2.3].map((pz) => (
                  <mesh key={`beam-z-${pz}`} position={[0, 3.38, pz]} material={materials.wood} castShadow>
                    <boxGeometry args={[6.8, 0.24, 0.28]} />
                  </mesh>
                ))}
                {[-2.6, -1.7, -0.85, 0, 0.85, 1.7, 2.6].map((rx) => (
                  <mesh key={`rafter-${rx}`} position={[rx, 3.55, 0]} material={materials.wood} castShadow>
                    <boxGeometry args={[0.14, 0.16, 5.4]} />
                  </mesh>
                ))}
              </group>
            </>
          )}

          {/* Building Lobby Entry Aprons */}
          {layout.buildings.map((b) => (
            <mesh
              key={`apron-${b.id}`}
              position={[b.position[0], 0.072, b.position[2] + b.facing * 7.1]}
              material={materials.paver}
              receiveShadow
            >
              <boxGeometry args={[6.4, 0.12, 4.4]} />
            </mesh>
          ))}

          {/* Detailed Timber & Steel Outdoor Benches */}
          {layout.benches.map((bench) => (
            <group key={bench.id} position={bench.position} rotation={[0, bench.rotationY, 0]}>
              <mesh position={[0, 0.42, 0]} material={materials.wood} castShadow={castDetailShadows} receiveShadow>
                <boxGeometry args={[1.7, 0.08, 0.52]} />
              </mesh>
              <mesh position={[0, 0.72, -0.22]} rotation={[-0.15, 0, 0]} material={materials.wood} castShadow={castDetailShadows}>
                <boxGeometry args={[1.7, 0.34, 0.07]} />
              </mesh>
              {[-0.7, 0.7].map((lx) => (
                <mesh key={lx} position={[lx, 0.21, 0]} material={materials.darkMetal} castShadow={castDetailShadows}>
                  <boxGeometry args={[0.08, 0.42, 0.46]} />
                </mesh>
              ))}
            </group>
          ))}

          {/* Street Waste & Recycling Bins */}
          {layout.wasteBins.map((bin) => (
            <group key={bin.id} position={bin.position} rotation={[0, bin.rotationY, 0]}>
              <mesh position={[0, 0.42, 0]} material={materials.binBody} castShadow={castDetailShadows}>
                <cylinderGeometry args={[0.2, 0.18, 0.84, 10]} />
              </mesh>
              <mesh position={[0, 0.86, 0]} material={materials.binRim}>
                <cylinderGeometry args={[0.22, 0.22, 0.08, 10]} />
              </mesh>
            </group>
          ))}

          {/* Estate Wayfinding Directory Signpost near Central Plaza */}
          <group position={[-4.5, 0.14, -0.4]} rotation={[0, 0.35, 0]}>
            <mesh position={[-0.7, 0.95, 0]} material={materials.darkMetal} castShadow={castDetailShadows}>
              <cylinderGeometry args={[0.05, 0.05, 1.9, 8]} />
            </mesh>
            <mesh position={[0.7, 0.95, 0]} material={materials.darkMetal} castShadow={castDetailShadows}>
              <cylinderGeometry args={[0.05, 0.05, 1.9, 8]} />
            </mesh>
            <mesh position={[0, 1.48, 0]} castShadow={castDetailShadows}>
              <boxGeometry args={[1.65, 0.85, 0.07]} />
              <meshStandardMaterial map={wayfindingTex} roughness={0.38} />
            </mesh>
          </group>

          {/* Landscaped Garden Beds with Soil, Edging & Instanced Flowering Shrubs */}
          {layout.gardenBeds.map((bed) => (
            <group key={bed.id} position={bed.position}>
              {/* Stone planter border */}
              <mesh position={[0, 0.1, 0]} material={materials.stone} receiveShadow>
                <boxGeometry args={[bed.size[0], 0.2, bed.size[1]]} />
              </mesh>
              {/* Rich garden soil bed */}
              <mesh position={[0, 0.18, 0]} material={materials.soil} receiveShadow>
                <boxGeometry args={[bed.size[0] - 0.22, 0.08, bed.size[1] - 0.22]} />
              </mesh>
            </group>
          ))}
          {shrubTransforms.length > 0 && (
            <instancedMesh
              ref={shrubRef}
              args={[undefined, undefined, shrubTransforms.length]}
              castShadow={castDetailShadows}
            >
              <dodecahedronGeometry args={[0.34, 1]} />
              <meshStandardMaterial color="#ffffff" roughness={0.9} />
            </instancedMesh>
          )}
          {flowerTransforms.length > 0 && (
            <instancedMesh
              ref={flowerRef}
              args={[undefined, undefined, flowerTransforms.length]}
            >
              <sphereGeometry args={[0.1, 6, 6]} />
              <meshStandardMaterial color="#ffffff" roughness={0.75} />
            </instancedMesh>
          )}

          {/* Estate Perimeter Boundary Walls + Architectural Stone Piers */}
          {(() => {
            const { minX, maxX, minZ, maxZ } = layout.bounds
            const spanX = maxX - minX
            const spanZ = maxZ - minZ
            const midZ = (minZ + maxZ) / 2
            const midX = (minX + maxX) / 2
            const nwLen = Math.max(2, -4.6 - minX)
            const neLen = Math.max(2, maxX - 4.6)
            return (
              <>
                {layout.hasGatehouse ? (
                  <>
                    <mesh position={[minX + nwLen / 2, 1.05, minZ]} material={materials.stucco} castShadow receiveShadow>
                      <boxGeometry args={[nwLen, 2.1, 0.4]} />
                    </mesh>
                    <mesh position={[4.6 + neLen / 2, 1.05, minZ]} material={materials.stucco} castShadow receiveShadow>
                      <boxGeometry args={[neLen, 2.1, 0.4]} />
                    </mesh>
                  </>
                ) : (
                  <mesh position={[midX, 1.05, minZ]} material={materials.stucco} castShadow receiveShadow>
                    <boxGeometry args={[spanX + 0.4, 2.1, 0.4]} />
                  </mesh>
                )}
                <mesh position={[midX, 1.05, maxZ]} material={materials.stucco} castShadow receiveShadow>
                  <boxGeometry args={[spanX + 0.4, 2.1, 0.4]} />
                </mesh>
                <mesh position={[minX, 1.05, midZ]} material={materials.stucco} castShadow receiveShadow>
                  <boxGeometry args={[0.4, 2.1, spanZ + 0.4]} />
                </mesh>
                <mesh position={[maxX, 1.05, midZ]} material={materials.stucco} castShadow receiveShadow>
                  <boxGeometry args={[0.4, 2.1, spanZ + 0.4]} />
                </mesh>
              </>
            )
          })()}

          {wallPiers.length > 0 && (
            <instancedMesh ref={pierRef} args={[undefined, undefined, wallPiers.length]} material={materials.stone} castShadow={castDetailShadows} receiveShadow>
              <boxGeometry args={[1, 1, 1]} />
            </instancedMesh>
          )}

          {hedges.length > 0 && (
            <instancedMesh
              ref={hedgeRef}
              args={[undefined, undefined, hedges.length]}
              castShadow={castDetailShadows}
              receiveShadow
            >
              <boxGeometry args={[1, 1, 1]} />
              <meshStandardMaterial
                color={nightFactor > 0.5 ? '#203824' : '#356039'}
                roughness={0.9}
              />
            </instancedMesh>
          )}
        </group>
      )}
    </group>
  )
}
