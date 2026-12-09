import { useLayoutEffect, useMemo, useRef } from 'react'
import * as THREE from 'three'
import { EstateLayoutData } from './estateLayout'

interface TreesAndLightsProps {
  layout: EstateLayoutData
  nightFactor: number
  showLandscape: boolean
  castDetailShadows?: boolean
  maxPointLights?: number
}

export default function TreesAndLights({
  layout,
  nightFactor,
  showLandscape,
  castDetailShadows = true,
  maxPointLights = 8,
}: TreesAndLightsProps) {
  // Broadleaf instanced meshes (trunk + 2 secondary branches + 4 canopy clusters)
  const broadTrunkRef = useRef<THREE.InstancedMesh>(null)
  const broadBranchRef = useRef<THREE.InstancedMesh>(null)
  const broadCanopyARef = useRef<THREE.InstancedMesh>(null)
  const broadCanopyBRef = useRef<THREE.InstancedMesh>(null)
  const broadCanopyCRef = useRef<THREE.InstancedMesh>(null)

  // Palm instanced meshes (segmented trunk + 9 arched fronds)
  const palmTrunkRef = useRef<THREE.InstancedMesh>(null)
  const palmCrownRef = useRef<THREE.InstancedMesh>(null)
  const palmFrondRef = useRef<THREE.InstancedMesh>(null)

  // Cypress instanced meshes (trunk + 2 layered cones)
  const cypressTrunkRef = useRef<THREE.InstancedMesh>(null)
  const cypressConeLowRef = useRef<THREE.InstancedMesh>(null)
  const cypressConeTopRef = useRef<THREE.InstancedMesh>(null)

  // Streetlight instanced meshes
  const poleRef = useRef<THREE.InstancedMesh>(null)
  const armRef = useRef<THREE.InstancedMesh>(null)
  const roadLampRef = useRef<THREE.InstancedMesh>(null)
  const bollardBodyRef = useRef<THREE.InstancedMesh>(null)
  const bollardLampRef = useRef<THREE.InstancedMesh>(null)

  const { broadleaf, palms, cypresses, roadLights, bollards, pooledLights } =
    useMemo(() => {
      const bl = layout.trees.filter((t) => t.kind === 'broadleaf')
      const pm = layout.trees.filter((t) => t.kind === 'palm')
      const cy = layout.trees.filter((t) => t.kind === 'cypress')
      const rl = layout.streetlights.filter((l) => l.kind === 'road')
      const bd = layout.streetlights.filter((l) => l.kind === 'bollard')

      const pools: Array<{ pos: [number, number, number]; intensity: number; dist: number }> = [
        { pos: [-26, 4.4, -22], intensity: 5.5, dist: 24 },
        { pos: [26, 4.4, -22], intensity: 5.5, dist: 24 },
        { pos: [-26, 4.4, 30], intensity: 5.5, dist: 24 },
        { pos: [26, 4.4, 30], intensity: 5.5, dist: 24 },
        { pos: [-41, 4.4, 4], intensity: 5.0, dist: 24 },
        { pos: [41, 4.4, 4], intensity: 5.0, dist: 24 },
        { pos: [-18, 2.2, 4], intensity: 3.4, dist: 18 },
        { pos: [18, 2.2, 4], intensity: 3.4, dist: 18 },
      ]

      return {
        broadleaf: bl,
        palms: pm,
        cypresses: cy,
        roadLights: rl,
        bollards: bd,
        pooledLights: pools,
      }
    }, [layout.trees, layout.streetlights])

  useLayoutEffect(() => {
    const dummy = new THREE.Object3D()

    if (showLandscape) {
      broadleaf.forEach((t, i) => {
        const [x, y, z] = t.position
        const s = t.scale
        dummy.rotation.set(0, t.rotationY, 0)

        dummy.position.set(x, y + 1.35 * s, z)
        dummy.scale.set(s, s, s)
        dummy.updateMatrix()
        broadTrunkRef.current?.setMatrixAt(i, dummy.matrix)

        // Two natural splayed branches per broadleaf
        for (let b = 0; b < 2; b++) {
          const ang = t.rotationY + b * Math.PI * 0.9 + 0.3
          dummy.position.set(
            x + Math.cos(ang) * 0.36 * s,
            y + 2.35 * s,
            z + Math.sin(ang) * 0.36 * s,
          )
          dummy.rotation.set(0.45 * Math.sin(ang), ang, -0.45 * Math.cos(ang))
          dummy.scale.set(s, s, s)
          dummy.updateMatrix()
          broadBranchRef.current?.setMatrixAt(i * 2 + b, dummy.matrix)
        }

        dummy.rotation.set(0, t.rotationY, 0)
        dummy.position.set(x, y + 3.45 * s, z)
        dummy.scale.set(1.42 * s, 1.15 * s, 1.42 * s)
        dummy.updateMatrix()
        broadCanopyARef.current?.setMatrixAt(i, dummy.matrix)

        const ox = Math.cos(t.rotationY) * 0.72 * s
        const oz = Math.sin(t.rotationY) * 0.72 * s
        dummy.position.set(x + ox, y + 2.9 * s, z + oz)
        dummy.scale.set(1.05 * s, 0.9 * s, 1.05 * s)
        dummy.updateMatrix()
        broadCanopyBRef.current?.setMatrixAt(i, dummy.matrix)

        dummy.position.set(x - ox * 0.78, y + 3.05 * s, z - oz * 0.78)
        dummy.scale.set(0.98 * s, 0.88 * s, 0.98 * s)
        dummy.updateMatrix()
        broadCanopyCRef.current?.setMatrixAt(i, dummy.matrix)
      })
      if (broadTrunkRef.current) broadTrunkRef.current.instanceMatrix.needsUpdate = true
      if (broadBranchRef.current) broadBranchRef.current.instanceMatrix.needsUpdate = true
      if (broadCanopyARef.current) broadCanopyARef.current.instanceMatrix.needsUpdate = true
      if (broadCanopyBRef.current) broadCanopyBRef.current.instanceMatrix.needsUpdate = true
      if (broadCanopyCRef.current) broadCanopyCRef.current.instanceMatrix.needsUpdate = true

      // Palms (9 arched fronds in 2 tiers per palm)
      palms.forEach((t, i) => {
        const [x, y, z] = t.position
        const s = t.scale
        dummy.position.set(x, y + 2.45 * s, z)
        dummy.rotation.set(0.03, t.rotationY, 0.025)
        dummy.scale.set(s, s, s)
        dummy.updateMatrix()
        palmTrunkRef.current?.setMatrixAt(i, dummy.matrix)

        dummy.position.set(x, y + 4.8 * s, z)
        dummy.rotation.set(0, t.rotationY, 0)
        dummy.scale.set(s, s, s)
        dummy.updateMatrix()
        palmCrownRef.current?.setMatrixAt(i, dummy.matrix)

        for (let f = 0; f < 9; f++) {
          const tier = f >= 6 ? 1 : 0
          const angle = t.rotationY + (f * Math.PI * 2) / 9 + tier * 0.25
          const reach = (tier === 0 ? 0.95 : 0.75) * s
          dummy.position.set(
            x + Math.cos(angle) * reach,
            y + (tier === 0 ? 4.78 : 5.02) * s,
            z + Math.sin(angle) * reach,
          )
          dummy.rotation.set(0, -angle, tier === 0 ? -0.42 : -0.18)
          dummy.scale.set(1.85 * s, 0.06 * s, 0.36 * s)
          dummy.updateMatrix()
          palmFrondRef.current?.setMatrixAt(i * 9 + f, dummy.matrix)
        }
      })
      if (palmTrunkRef.current) palmTrunkRef.current.instanceMatrix.needsUpdate = true
      if (palmCrownRef.current) palmCrownRef.current.instanceMatrix.needsUpdate = true
      if (palmFrondRef.current) palmFrondRef.current.instanceMatrix.needsUpdate = true

      // Cypresses
      cypresses.forEach((t, i) => {
        const [x, y, z] = t.position
        const s = t.scale
        dummy.rotation.set(0, t.rotationY, 0)

        dummy.position.set(x, y + 0.6 * s, z)
        dummy.scale.set(s, s, s)
        dummy.updateMatrix()
        cypressTrunkRef.current?.setMatrixAt(i, dummy.matrix)

        dummy.position.set(x, y + 2.25 * s, z)
        dummy.scale.set(0.9 * s, 1.55 * s, 0.9 * s)
        dummy.updateMatrix()
        cypressConeLowRef.current?.setMatrixAt(i, dummy.matrix)

        dummy.position.set(x, y + 3.55 * s, z)
        dummy.scale.set(0.68 * s, 1.6 * s, 0.68 * s)
        dummy.updateMatrix()
        cypressConeTopRef.current?.setMatrixAt(i, dummy.matrix)
      })
      if (cypressTrunkRef.current) cypressTrunkRef.current.instanceMatrix.needsUpdate = true
      if (cypressConeLowRef.current) cypressConeLowRef.current.instanceMatrix.needsUpdate = true
      if (cypressConeTopRef.current) cypressConeTopRef.current.instanceMatrix.needsUpdate = true
    }

    // Road Streetlights
    roadLights.forEach((l, i) => {
      const [x, y, z] = l.position
      const dx = Math.sin(l.rotationY)
      const dz = Math.cos(l.rotationY)

      dummy.position.set(x, y + 2.4, z)
      dummy.rotation.set(0, l.rotationY, 0)
      dummy.scale.set(1, 1, 1)
      dummy.updateMatrix()
      poleRef.current?.setMatrixAt(i, dummy.matrix)

      dummy.position.set(x + dx * 0.65, y + 4.75, z + dz * 0.65)
      dummy.rotation.set(0, l.rotationY, 0)
      dummy.scale.set(0.14, 0.12, 1.4)
      dummy.updateMatrix()
      armRef.current?.setMatrixAt(i, dummy.matrix)

      dummy.position.set(x + dx * 1.15, y + 4.65, z + dz * 1.15)
      dummy.rotation.set(0, l.rotationY, 0)
      dummy.scale.set(0.32, 0.08, 0.56)
      dummy.updateMatrix()
      roadLampRef.current?.setMatrixAt(i, dummy.matrix)
    })
    if (poleRef.current) poleRef.current.instanceMatrix.needsUpdate = true
    if (armRef.current) armRef.current.instanceMatrix.needsUpdate = true
    if (roadLampRef.current) roadLampRef.current.instanceMatrix.needsUpdate = true

    // Garden Bollard Lights
    bollards.forEach((b, i) => {
      const [x, y, z] = b.position
      dummy.rotation.set(0, 0, 0)
      dummy.scale.set(1, 1, 1)
      dummy.position.set(x, y + 0.36, z)
      dummy.updateMatrix()
      bollardBodyRef.current?.setMatrixAt(i, dummy.matrix)

      dummy.position.set(x, y + 0.72, z)
      dummy.updateMatrix()
      bollardLampRef.current?.setMatrixAt(i, dummy.matrix)
    })
    if (bollardBodyRef.current) bollardBodyRef.current.instanceMatrix.needsUpdate = true
    if (bollardLampRef.current) bollardLampRef.current.instanceMatrix.needsUpdate = true
  }, [showLandscape, broadleaf, palms, cypresses, roadLights, bollards])

  return (
    <group name="trees-and-lights">
      {showLandscape && (
        <group name="instanced-trees">
          {broadleaf.length > 0 && (
            <>
              <instancedMesh ref={broadTrunkRef} args={[undefined, undefined, broadleaf.length]} castShadow={castDetailShadows}>
                <cylinderGeometry args={[0.16, 0.28, 2.7, 9]} />
                <meshStandardMaterial color="#5c4330" roughness={0.92} />
              </instancedMesh>
              <instancedMesh ref={broadBranchRef} args={[undefined, undefined, broadleaf.length * 2]} castShadow={castDetailShadows}>
                <cylinderGeometry args={[0.07, 0.12, 1.4, 7]} />
                <meshStandardMaterial color="#5c4330" roughness={0.92} />
              </instancedMesh>
              <instancedMesh ref={broadCanopyARef} args={[undefined, undefined, broadleaf.length]} castShadow receiveShadow>
                <dodecahedronGeometry args={[1.18, 1]} />
                <meshStandardMaterial color="#34603f" roughness={0.88} />
              </instancedMesh>
              <instancedMesh ref={broadCanopyBRef} args={[undefined, undefined, broadleaf.length]} castShadow={castDetailShadows}>
                <dodecahedronGeometry args={[0.96, 1]} />
                <meshStandardMaterial color="#447349" roughness={0.88} />
              </instancedMesh>
              <instancedMesh ref={broadCanopyCRef} args={[undefined, undefined, broadleaf.length]} castShadow={castDetailShadows}>
                <dodecahedronGeometry args={[0.92, 1]} />
                <meshStandardMaterial color="#2c5337" roughness={0.88} />
              </instancedMesh>
            </>
          )}

          {palms.length > 0 && (
            <>
              <instancedMesh ref={palmTrunkRef} args={[undefined, undefined, palms.length]} castShadow={castDetailShadows}>
                <cylinderGeometry args={[0.13, 0.24, 4.9, 10]} />
                <meshStandardMaterial color="#705740" roughness={0.92} />
              </instancedMesh>
              <instancedMesh ref={palmCrownRef} args={[undefined, undefined, palms.length]}>
                <sphereGeometry args={[0.24, 8, 8]} />
                <meshStandardMaterial color="#4c6438" roughness={0.85} />
              </instancedMesh>
              <instancedMesh ref={palmFrondRef} args={[undefined, undefined, palms.length * 9]} castShadow={castDetailShadows}>
                <boxGeometry args={[1, 1, 1]} />
                <meshStandardMaterial color="#3d703d" roughness={0.82} />
              </instancedMesh>
            </>
          )}

          {cypresses.length > 0 && (
            <>
              <instancedMesh ref={cypressTrunkRef} args={[undefined, undefined, cypresses.length]} castShadow={castDetailShadows}>
                <cylinderGeometry args={[0.12, 0.19, 1.2, 8]} />
                <meshStandardMaterial color="#594331" roughness={0.92} />
              </instancedMesh>
              <instancedMesh ref={cypressConeLowRef} args={[undefined, undefined, cypresses.length]} castShadow receiveShadow>
                <coneGeometry args={[1, 1.75, 10]} />
                <meshStandardMaterial color="#294f37" roughness={0.88} />
              </instancedMesh>
              <instancedMesh ref={cypressConeTopRef} args={[undefined, undefined, cypresses.length]} castShadow={castDetailShadows} receiveShadow>
                <coneGeometry args={[1, 1.85, 10]} />
                <meshStandardMaterial color="#336143" roughness={0.88} />
              </instancedMesh>
            </>
          )}
        </group>
      )}

      {/* Streetlights & Courtyard Bollards */}
      <group name="streetlights">
        {roadLights.length > 0 && (
          <>
            <instancedMesh ref={poleRef} args={[undefined, undefined, roadLights.length]} castShadow={castDetailShadows}>
              <cylinderGeometry args={[0.07, 0.11, 4.8, 8]} />
              <meshStandardMaterial color="#2a3238" metalness={0.65} roughness={0.35} />
            </instancedMesh>
            <instancedMesh ref={armRef} args={[undefined, undefined, roadLights.length]}>
              <boxGeometry args={[1, 1, 1]} />
              <meshStandardMaterial color="#2a3238" metalness={0.65} roughness={0.35} />
            </instancedMesh>
            <instancedMesh ref={roadLampRef} args={[undefined, undefined, roadLights.length]}>
              <boxGeometry args={[1, 1, 1]} />
              <meshStandardMaterial
                color="#e7dec8"
                emissive="#ffd68c"
                emissiveIntensity={nightFactor * 3.0}
                roughness={0.25}
              />
            </instancedMesh>
          </>
        )}

        {bollards.length > 0 && (
          <>
            <instancedMesh ref={bollardBodyRef} args={[undefined, undefined, bollards.length]} castShadow={castDetailShadows}>
              <cylinderGeometry args={[0.09, 0.1, 0.72, 10]} />
              <meshStandardMaterial color="#2e363c" metalness={0.5} roughness={0.4} />
            </instancedMesh>
            <instancedMesh ref={bollardLampRef} args={[undefined, undefined, bollards.length]}>
              <cylinderGeometry args={[0.085, 0.085, 0.14, 10]} />
              <meshStandardMaterial
                color="#f0e4c8"
                emissive="#ffca72"
                emissiveIntensity={nightFactor * 2.8}
                roughness={0.2}
              />
            </instancedMesh>
          </>
        )}

        {nightFactor > 0.05 &&
          pooledLights.slice(0, maxPointLights).map((pl, idx) => (
            <pointLight
              key={`pool-${idx}`}
              position={pl.pos}
              color="#ffd28c"
              intensity={nightFactor * pl.intensity}
              distance={pl.dist}
              decay={1.8}
            />
          ))}
      </group>
    </group>
  )
}
