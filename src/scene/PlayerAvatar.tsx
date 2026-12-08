import { useRef } from 'react'
import { useFrame } from '@react-three/fiber'
import * as THREE from 'three'
import { simulationStore } from './simulationStore'

/**
 * Articulated resident/visitor avatar rendered in Third-Person exploration mode.
 */
export default function PlayerAvatar() {
  const rootRef = useRef<THREE.Group>(null)
  const bodyRef = useRef<THREE.Group>(null)
  const leftArmRef = useRef<THREE.Group>(null)
  const rightArmRef = useRef<THREE.Group>(null)
  const leftLegRef = useRef<THREE.Group>(null)
  const rightLegRef = useRef<THREE.Group>(null)

  const stridePhaseRef = useRef(0)
  const lastPosRef = useRef(new THREE.Vector3())
  const initializedRef = useRef(false)

  useFrame((_, delta) => {
    const dt = Math.min(delta, 1 / 30)
    const p = simulationStore.player
    if (!rootRef.current) return

    if (!initializedRef.current) {
      lastPosRef.current.set(p.x, p.y, p.z)
      initializedRef.current = true
    }

    const dx = p.x - lastPosRef.current.x
    const dz = p.z - lastPosRef.current.z
    const dist = Math.hypot(dx, dz)
    lastPosRef.current.set(p.x, p.y, p.z)

    rootRef.current.position.set(p.x, p.y, p.z)
    // Character faces away from camera forward (-sin(yaw), -cos(yaw))
    rootRef.current.rotation.y = p.yaw + Math.PI

    if (p.moving && dist > 0.0005) {
      stridePhaseRef.current += dist * (p.sprinting ? 4.8 : 4.2)
    } else {
      // Smoothly settle limbs back to neutral stance
      stridePhaseRef.current += (Math.round(stridePhaseRef.current / Math.PI) * Math.PI - stridePhaseRef.current) * Math.min(1, dt * 10)
    }

    const swingScale = p.moving ? (p.sprinting ? 0.72 : 0.52) : 0.04
    const swing = Math.sin(stridePhaseRef.current) * swingScale

    if (leftLegRef.current) leftLegRef.current.rotation.x = p.grounded ? swing : 0.25
    if (rightLegRef.current) rightLegRef.current.rotation.x = p.grounded ? -swing : -0.2
    if (leftArmRef.current) leftArmRef.current.rotation.x = -swing * 0.75
    if (rightArmRef.current) rightArmRef.current.rotation.x = swing * 0.75
    if (bodyRef.current) {
      bodyRef.current.position.y = p.moving && p.grounded ? Math.abs(Math.cos(stridePhaseRef.current)) * 0.032 : 0
    }
  })

  return (
    <group ref={rootRef} name="player-avatar">
      <group ref={bodyRef}>
        {/* Head & Neck */}
        <mesh position={[0, 1.6, 0]} castShadow>
          <sphereGeometry args={[0.115, 14, 14]} />
          <meshStandardMaterial color="#9e6d4b" roughness={0.72} />
        </mesh>
        <mesh position={[0, 1.47, 0]}>
          <cylinderGeometry args={[0.048, 0.055, 0.09, 8]} />
          <meshStandardMaterial color="#9e6d4b" roughness={0.72} />
        </mesh>
        <mesh position={[0, 1.65, -0.015]}>
          <sphereGeometry args={[0.118, 12, 8, 0, Math.PI * 2, 0, Math.PI * 0.58]} />
          <meshStandardMaterial color="#1f1c1b" roughness={0.88} />
        </mesh>

        {/* Smart Casual Jacket / Torso */}
        <mesh position={[0, 1.24, 0]} castShadow>
          <cylinderGeometry args={[0.175, 0.14, 0.45, 12]} />
          <meshStandardMaterial color="#2a4354" roughness={0.72} />
        </mesh>
        <mesh position={[0, 0.96, 0]} castShadow>
          <boxGeometry args={[0.28, 0.14, 0.17]} />
          <meshStandardMaterial color="#24292e" roughness={0.82} />
        </mesh>

        {/* Left Arm */}
        <group position={[-0.22, 1.4, 0]} ref={leftArmRef}>
          <mesh position={[0, -0.23, 0]} castShadow>
            <cylinderGeometry args={[0.044, 0.038, 0.46, 8]} />
            <meshStandardMaterial color="#2a4354" roughness={0.75} />
          </mesh>
        </group>

        {/* Right Arm */}
        <group position={[0.22, 1.4, 0]} ref={rightArmRef}>
          <mesh position={[0, -0.23, 0]} castShadow>
            <cylinderGeometry args={[0.044, 0.038, 0.46, 8]} />
            <meshStandardMaterial color="#2a4354" roughness={0.75} />
          </mesh>
        </group>

        {/* Left Leg */}
        <group position={[-0.085, 0.89, 0]} ref={leftLegRef}>
          <mesh position={[0, -0.42, 0]} castShadow>
            <cylinderGeometry args={[0.06, 0.046, 0.82, 8]} />
            <meshStandardMaterial color="#24292e" roughness={0.85} />
          </mesh>
          <mesh position={[0, -0.84, 0.035]}>
            <boxGeometry args={[0.09, 0.065, 0.17]} />
            <meshStandardMaterial color="#d9d4c7" roughness={0.65} />
          </mesh>
        </group>

        {/* Right Leg */}
        <group position={[0.085, 0.89, 0]} ref={rightLegRef}>
          <mesh position={[0, -0.42, 0]} castShadow>
            <cylinderGeometry args={[0.06, 0.046, 0.82, 8]} />
            <meshStandardMaterial color="#24292e" roughness={0.85} />
          </mesh>
          <mesh position={[0, -0.84, 0.035]}>
            <boxGeometry args={[0.09, 0.065, 0.17]} />
            <meshStandardMaterial color="#d9d4c7" roughness={0.65} />
          </mesh>
        </group>
      </group>
    </group>
  )
}
