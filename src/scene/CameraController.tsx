import { useEffect, useMemo, useRef } from 'react'
import { useFrame, useThree } from '@react-three/fiber'
import { OrbitControls } from '@react-three/drei'
import type { OrbitControls as OrbitControlsImpl } from 'three-stdlib'
import * as THREE from 'three'
import {
  EstateLayoutData,
  buildWorldPhysicsData,
  resolveZoneLabel,
} from './estateLayout'
import {
  CharacterPhysicsState,
  PLAYER_EYE_HEIGHT,
  pushCameraOutOfBoxes,
  resolveCameraBoomCollision,
  stepCharacterPhysics,
} from './physics'
import { getDynamicObstaclesSnapshot, simulationStore } from './simulationStore'
import PlayerAvatar from './PlayerAvatar'

export type NavMode = 'aerial' | 'first-person' | 'third-person' | 'inspect'
export type ViewpointPreset =
  | 'aerial'
  | 'courtyard'
  | 'entrance'
  | 'jacaranda-lobby'
  | 'unit-101'
  | 'balcony'

export type InteriorSpot =
  | 'lobby'
  | 'corridor'
  | 'unit-101'
  | 'living-room'
  | 'dining-area'
  | 'kitchen'
  | 'bedroom'
  | 'bathroom'
  | 'balcony'

export interface ViewpointRequest {
  preset?: ViewpointPreset
  buildingId?: string
  interiorSpot?: InteriorSpot
  customTarget?: {
    position: [number, number, number]
    target: [number, number, number]
  }
  nonce: number
}

export interface WalkInput {
  moveX: number // -1 left .. +1 right
  moveZ: number // -1 back .. +1 forward
  sprint: boolean
  jump: boolean
}

interface CameraControllerProps {
  layout: EstateLayoutData
  mode: NavMode
  viewpoint: ViewpointRequest | null
  selectedBuildingId: string
  buildingsVisible: boolean
  mouseSensitivity: number
  prefersReducedMotion?: boolean
  walkInputRef: React.MutableRefObject<WalkInput>
  onZoneChange?: (zone: string) => void
  onPointerLockChange?: (locked: boolean) => void
  onFlyActiveChange?: (active: boolean) => void
}

const AERIAL_VIEWPOINTS: Record<
  'aerial' | 'courtyard' | 'entrance',
  { pos: [number, number, number]; target: [number, number, number] }
> = {
  aerial: { pos: [68, 44, 72], target: [0, 8, 2] },
  courtyard: { pos: [-26, 12, 26], target: [4, 6, 2] },
  entrance: { pos: [14, 11, -58], target: [0, 5, -24] },
}

const WALK_SPAWNS: Record<
  'courtyard' | 'entrance',
  { pos: [number, number, number]; yaw: number; pitch: number }
> = {
  courtyard: { pos: [-22, 0.14, 4], yaw: -Math.PI / 2, pitch: 0.02 },
  entrance: { pos: [0, 0.05, -37], yaw: Math.PI, pitch: 0.05 },
}

export function getBuildingInteriorSpawn(
  building: { position: [number, number, number]; facing: 1 | -1 },
  spot: InteriorSpot,
): { pos: [number, number, number]; yaw: number; pitch: number } {
  const [bx, , bz] = building.position
  const f = building.facing
  if (spot === 'lobby') {
    return {
      // Start beyond the entrance threshold, inside the lobby, not beneath the exterior canopy.
      pos: [bx, 0.22, bz + f * 2.0],
      yaw: f === 1 ? 0 : Math.PI,
      pitch: 0.03,
    }
  }
  const roomSpawns: Record<
    Exclude<InteriorSpot, 'lobby'>,
    { pos: [number, number, number]; yaw: number; pitch: number }
  > = {
    corridor: {
      pos: [bx + 2.55, 3.2, bz - f * 3.25],
      yaw: f === 1 ? Math.PI : 0,
      pitch: -0.02,
    },
    'unit-101': {
      pos: [bx + 2.55, 3.2, bz - f * 1.4],
      yaw: f === 1 ? Math.PI : 0,
      pitch: -0.02,
    },
    'living-room': {
      pos: [bx + 1.4, 3.2, bz + f * 1.5],
      yaw: f === 1 ? Math.PI : 0,
      pitch: -0.02,
    },
    'dining-area': {
      pos: [bx + 1.6, 3.2, bz + f * 3.8],
      yaw: f === 1 ? -Math.PI / 2 : Math.PI / 2,
      pitch: -0.02,
    },
    kitchen: {
      pos: [bx + 2.55, 3.2, bz - f * 1.6],
      yaw: f === 1 ? Math.PI : 0,
      pitch: -0.02,
    },
    bedroom: {
      pos: [bx - 1.6, 3.2, bz + f * 2.7],
      yaw: f === 1 ? -Math.PI / 2 : Math.PI / 2,
      pitch: -0.02,
    },
    bathroom: {
      pos: [bx - 1.5, 3.2, bz - f * 1.0],
      yaw: f === 1 ? Math.PI : 0,
      pitch: -0.02,
    },
    balcony: {
      pos: [bx + 1.8, 3.2, bz + f * 5.8],
      yaw: f === 1 ? Math.PI : 0,
      pitch: -0.14,
    },
  }
  return roomSpawns[spot]
}

export default function CameraController({
  layout,
  mode,
  viewpoint,
  selectedBuildingId,
  buildingsVisible,
  mouseSensitivity,
  prefersReducedMotion = false,
  walkInputRef,
  onZoneChange,
  onPointerLockChange,
  onFlyActiveChange,
}: CameraControllerProps) {
  const { camera, gl, invalidate } = useThree()
  const orbitRef = useRef<OrbitControlsImpl | null>(null)
  const lastCamPosRef = useRef(new THREE.Vector3(Infinity, Infinity, Infinity))
  const lastSafePlayerPosRef = useRef(new THREE.Vector3(-22, 0.14, 4))

  const worldPhysics = useMemo(
    () => buildWorldPhysicsData(layout),
    [layout],
  )

  const keysRef = useRef<Record<string, boolean>>({})
  const yawRef = useRef(-Math.PI / 2)
  const pitchRef = useRef(0.02)
  const bobPhaseRef = useRef(0)
  const lastZoneRef = useRef('')
  const prevModeRef = useRef<NavMode>(mode)

  const charStateRef = useRef<CharacterPhysicsState>({
    position: new THREE.Vector3(-22, 0.14, 4),
    velocityY: 0,
    grounded: true,
    groundY: 0.14,
    onStairs: false,
  })

  const dragRef = useRef<{
    active: boolean
    lastX: number
    lastY: number
    pointerId: number | null
  }>({
    active: false,
    lastX: 0,
    lastY: 0,
    pointerId: null,
  })

  const forwardVec = useMemo(() => new THREE.Vector3(), [])
  const rightVec = useMemo(() => new THREE.Vector3(), [])
  const tempMove = useMemo(() => new THREE.Vector3(), [])
  const camOrigin = useMemo(() => new THREE.Vector3(), [])
  const camDesired = useMemo(() => new THREE.Vector3(), [])
  const camSafePos = useMemo(() => new THREE.Vector3(), [])
  const flyGoalRef = useRef<{
    active: boolean
    pos: THREE.Vector3
    target: THREE.Vector3
  }>({
    active: false,
    pos: new THREE.Vector3(),
    target: new THREE.Vector3(),
  })

  const isWalkMode = mode === 'first-person' || mode === 'third-person'

  // Apply viewpoint presets (aerial orbit targets OR walk-mode instant spawn points)
  useEffect(() => {
    if (!viewpoint) return

    if (viewpoint.customTarget && (mode === 'aerial' || mode === 'inspect')) {
      if (prefersReducedMotion) {
        flyGoalRef.current.active = false
        onFlyActiveChange?.(false)
        camera.position.set(...viewpoint.customTarget.position)
        if (orbitRef.current) {
          orbitRef.current.target.set(...viewpoint.customTarget.target)
          orbitRef.current.update()
        }
        invalidate()
      } else {
        flyGoalRef.current.pos.set(...viewpoint.customTarget.position)
        flyGoalRef.current.target.set(...viewpoint.customTarget.target)
        flyGoalRef.current.active = true
        onFlyActiveChange?.(true)
        invalidate()
      }
      return
    }

    const interiorSpot: InteriorSpot | undefined =
      viewpoint.interiorSpot ??
      (viewpoint.preset === 'jacaranda-lobby'
        ? 'lobby'
        : viewpoint.preset === 'unit-101' || viewpoint.preset === 'balcony'
          ? viewpoint.preset
          : undefined)

    if (
      interiorSpot ||
      (isWalkMode && (viewpoint.preset === 'courtyard' || viewpoint.preset === 'entrance'))
    ) {
      flyGoalRef.current.active = false
      onFlyActiveChange?.(false)
      let spawn: { pos: [number, number, number]; yaw: number; pitch: number } | undefined
      if (interiorSpot) {
        const targetBuilding =
          layout.buildings.find(
            (b) => b.hasExplorableInterior && b.id === (viewpoint.buildingId ?? selectedBuildingId),
          ) ?? layout.buildings.find((b) => b.hasExplorableInterior)
        if (targetBuilding) {
          spawn = getBuildingInteriorSpawn(targetBuilding, interiorSpot)
        }
      } else if (viewpoint.preset === 'courtyard' || viewpoint.preset === 'entrance') {
        spawn = WALK_SPAWNS[viewpoint.preset]
      }
      if (spawn) {
        charStateRef.current.position.set(...spawn.pos)
        lastSafePlayerPosRef.current.set(...spawn.pos)
        charStateRef.current.velocityY = 0
        charStateRef.current.grounded = true
        yawRef.current = spawn.yaw
        pitchRef.current = spawn.pitch
        const zone = resolveZoneLabel(spawn.pos[0], spawn.pos[1], spawn.pos[2], layout)
        lastZoneRef.current = zone
        onZoneChange?.(zone)
        invalidate()
      }
      return
    }

    if (mode === 'aerial' && viewpoint.preset && viewpoint.preset in AERIAL_VIEWPOINTS) {
      const vp =
        viewpoint.preset === 'aerial'
          ? {
              pos: layout.aerialViewpoint.position,
              target: layout.aerialViewpoint.target,
            }
          : AERIAL_VIEWPOINTS[viewpoint.preset as keyof typeof AERIAL_VIEWPOINTS]
      if (prefersReducedMotion) {
        flyGoalRef.current.active = false
        onFlyActiveChange?.(false)
        camera.position.set(...vp.pos)
        if (orbitRef.current) {
          orbitRef.current.target.set(...vp.target)
          orbitRef.current.update()
        }
        invalidate()
      } else {
        flyGoalRef.current.pos.set(...vp.pos)
        flyGoalRef.current.target.set(...vp.target)
        flyGoalRef.current.active = true
        onFlyActiveChange?.(true)
        invalidate()
      }
    }
  }, [
    viewpoint,
    mode,
    isWalkMode,
    camera,
    layout,
    selectedBuildingId,
    prefersReducedMotion,
    invalidate,
    onFlyActiveChange,
    onZoneChange,
  ])

  // Focus selected building in Architectural Inspection mode
  useEffect(() => {
    if (mode !== 'inspect') return
    if (viewpoint?.customTarget) return
    const spec =
      layout.buildings.find((b) => b.id === selectedBuildingId) ??
      layout.buildings[1] ??
      layout.buildings[0]
    if (!spec) return
    const totalH = spec.floors * spec.floorHeight
    const [bx, , bz] = spec.position
    const targetY = totalH * 0.42
    camera.position.set(bx + 22, totalH * 0.65, bz + spec.facing * 24)
    if (orbitRef.current) {
      orbitRef.current.target.set(bx, targetY, bz)
      orbitRef.current.update()
    }
    invalidate()
  }, [mode, selectedBuildingId, camera, layout.buildings, viewpoint?.customTarget, invalidate])

  // Handle seamless mode transitions (preserve player position when toggling 1st <-> 3rd person)
  useEffect(() => {
    const prev = prevModeRef.current
    prevModeRef.current = mode

    if (mode === 'aerial' && prev !== 'aerial') {
      if (document.pointerLockElement) {
        document.exitPointerLock?.()
      }
      camera.rotation.z = 0
      const vp = layout.aerialViewpoint
      camera.position.set(...vp.position)
      if (orbitRef.current) {
        orbitRef.current.target.set(...vp.target)
        orbitRef.current.update()
      }
    } else if (mode === 'inspect') {
      if (document.pointerLockElement) {
        document.exitPointerLock?.()
      }
    } else if (isWalkMode) {
      const wasWalking = prev === 'first-person' || prev === 'third-person'
      if (!wasWalking) {
        // Keep last player pos if valid, otherwise default to promenade
        if (charStateRef.current.position.lengthSq() < 0.01) {
          charStateRef.current.position.set(-22, 0.14, 4)
        }
      }
    }
  }, [mode, isWalkMode, camera, layout.aerialViewpoint])

  // Keyboard, Pointer Lock & Touch/Mouse Drag listeners for walking modes
  useEffect(() => {
    if (!isWalkMode) {
      onPointerLockChange?.(false)
      return
    }

    const dom = gl.domElement
    const lookMult = 0.0022 * mouseSensitivity

    const recoverPlayer = () => {
      const state = charStateRef.current
      const safePosition = lastSafePlayerPosRef.current
      // Keep a trailing safe point; the current grounded position may itself be wedged.
      if (safePosition.distanceToSquared(state.position) > 0.75 * 0.75) {
        state.position.copy(safePosition)
      } else {
        const building = layout.buildings.find((item) => item.id === selectedBuildingId)
        if (building?.hasExplorableInterior) {
          const spawn = getBuildingInteriorSpawn(building, 'lobby')
          state.position.set(...spawn.pos)
          yawRef.current = spawn.yaw
          pitchRef.current = spawn.pitch
        } else {
          state.position.set(-22, 0.14, 4)
          yawRef.current = -Math.PI / 2
          pitchRef.current = 0.02
        }
      }
      state.velocityY = 0
      state.grounded = true
      state.groundY = state.position.y
      lastSafePlayerPosRef.current.copy(state.position)
      state.onStairs = false
      walkInputRef.current.moveX = 0
      walkInputRef.current.moveZ = 0
      walkInputRef.current.jump = false
      invalidate()
    }

    const isEditingText = () => {
      const active = document.activeElement
      return (
        active instanceof HTMLElement &&
        (active.isContentEditable ||
          Boolean(active.closest('input, textarea, select, [contenteditable="true"], [role="textbox"]')))
      )
    }

    const onKeyDown = (e: KeyboardEvent) => {
      // Never steal typing keys from forms, search fields, or editable controls.
      if (isEditingText()) {
        keysRef.current[e.code] = false
        return
      }
      if (e.code === 'KeyR') {
        e.preventDefault()
        recoverPlayer()
        return
      }
      keysRef.current[e.code] = true
      if (e.code === 'Space') e.preventDefault()
    }
    const onKeyUp = (e: KeyboardEvent) => {
      keysRef.current[e.code] = false
    }
    const onWindowBlur = () => {
      keysRef.current = {}
      dragRef.current.active = false
      walkInputRef.current.moveX = 0
      walkInputRef.current.moveZ = 0
      walkInputRef.current.sprint = false
    }

    const onPointerDown = (e: PointerEvent) => {
      // On touch screens the left side is reserved for the movement joystick;
      // camera-look begins only on the right half of the viewport.
      if (e.pointerType === 'touch') {
        const rect = dom.getBoundingClientRect()
        if (e.clientX < rect.left + rect.width * 0.45) return
      }
      if (dragRef.current.active && dragRef.current.pointerId !== e.pointerId) return
      dragRef.current = {
        active: true,
        lastX: e.clientX,
        lastY: e.clientY,
        pointerId: e.pointerId,
      }
      // Request pointer lock on desktop left-click when supported
      if (e.pointerType === 'mouse' && e.button === 0 && document.pointerLockElement !== dom) {
        try {
          const promise = dom.requestPointerLock?.() as unknown as Promise<void> | undefined
          if (promise && typeof promise.catch === 'function') {
            promise.catch(() => {})
          }
        } catch {
          // Fallback to drag-look seamlessly
        }
      }
    }

    const onMouseMoveLocked = (e: MouseEvent) => {
      if (document.pointerLockElement !== dom) return
      yawRef.current -= e.movementX * lookMult
      pitchRef.current = Math.max(
        -1.2,
        Math.min(1.2, pitchRef.current - e.movementY * lookMult),
      )
    }

    const onPointerMove = (e: PointerEvent) => {
      if (document.pointerLockElement === dom) return
      if (!dragRef.current.active || dragRef.current.pointerId !== e.pointerId) return
      const dx = e.clientX - dragRef.current.lastX
      const dy = e.clientY - dragRef.current.lastY
      dragRef.current.lastX = e.clientX
      dragRef.current.lastY = e.clientY

      yawRef.current -= dx * lookMult * 1.75
      pitchRef.current = Math.max(
        -1.2,
        Math.min(1.2, pitchRef.current - dy * lookMult * 1.5),
      )
    }

    const onPointerUp = (e: PointerEvent) => {
      if (dragRef.current.pointerId === e.pointerId) {
        dragRef.current.active = false
        dragRef.current.pointerId = null
      }
    }

    const onLockChange = () => {
      onPointerLockChange?.(document.pointerLockElement === dom)
    }

    dom.style.touchAction = 'none'
    window.addEventListener('keydown', onKeyDown)
    window.addEventListener('keyup', onKeyUp)
    window.addEventListener('blur', onWindowBlur)
    window.addEventListener('showroom:recover-player', recoverPlayer as EventListener)
    dom.addEventListener('pointerdown', onPointerDown)
    window.addEventListener('mousemove', onMouseMoveLocked)
    window.addEventListener('pointermove', onPointerMove)
    window.addEventListener('pointerup', onPointerUp)
    window.addEventListener('pointercancel', onPointerUp)
    document.addEventListener('pointerlockchange', onLockChange)

    return () => {
      keysRef.current = {}
      window.removeEventListener('keydown', onKeyDown)
      window.removeEventListener('keyup', onKeyUp)
      window.removeEventListener('blur', onWindowBlur)
      window.removeEventListener('showroom:recover-player', recoverPlayer as EventListener)
      dom.style.touchAction = ''
      dom.removeEventListener('pointerdown', onPointerDown)
      window.removeEventListener('mousemove', onMouseMoveLocked)
      window.removeEventListener('pointermove', onPointerMove)
      window.removeEventListener('pointerup', onPointerUp)
      window.removeEventListener('pointercancel', onPointerUp)
      document.removeEventListener('pointerlockchange', onLockChange)
    }
  }, [isWalkMode, gl, mouseSensitivity, onPointerLockChange, invalidate, walkInputRef, layout, selectedBuildingId])

  useFrame((_, delta) => {
    const dt = Math.min(delta, 1 / 30)

    if (!isWalkMode) {
      if (flyGoalRef.current.active && orbitRef.current) {
        const lerpAlpha = 1 - Math.exp(-dt * 4.5)
        camera.position.lerp(flyGoalRef.current.pos, lerpAlpha)
        orbitRef.current.target.lerp(flyGoalRef.current.target, lerpAlpha)
        orbitRef.current.update()
        invalidate()
        if (
          camera.position.distanceTo(flyGoalRef.current.pos) < 0.25 &&
          orbitRef.current.target.distanceTo(flyGoalRef.current.target) < 0.2
        ) {
          flyGoalRef.current.active = false
          onFlyActiveChange?.(false)
        }
      }
      if (buildingsVisible && lastCamPosRef.current.distanceToSquared(camera.position) > 1e-6) {
        pushCameraOutOfBoxes(
          camera.position,
          1.1,
          worldPhysics.colliders,
          worldPhysics.colliderGrid,
        )
        lastCamPosRef.current.copy(camera.position)
      }
      return
    }

    const keys = keysRef.current
    const touch = walkInputRef.current

    if (keys['KeyQ']) yawRef.current += 1.7 * dt
    if (keys['KeyE']) yawRef.current -= 1.7 * dt

    let moveForward = touch.moveZ
    let moveStrafe = touch.moveX

    if (keys['KeyW'] || keys['ArrowUp']) moveForward += 1
    if (keys['KeyS'] || keys['ArrowDown']) moveForward -= 1
    if (keys['KeyD'] || keys['ArrowRight']) moveStrafe += 1
    if (keys['KeyA'] || keys['ArrowLeft']) moveStrafe -= 1

    const sprint = touch.sprint || keys['ShiftLeft'] || keys['ShiftRight']
    const wantsJump = touch.jump || Boolean(keys['Space'])
    touch.jump = false

    const speed = sprint ? 6.8 : 4.2
    let deltaX = 0
    let deltaZ = 0
    const isMoving = Math.abs(moveForward) > 0.03 || Math.abs(moveStrafe) > 0.03

    if (isMoving) {
      const yaw = yawRef.current
      forwardVec.set(-Math.sin(yaw), 0, -Math.cos(yaw)).normalize()
      rightVec.set(Math.cos(yaw), 0, -Math.sin(yaw)).normalize()

      tempMove
        .set(0, 0, 0)
        .addScaledVector(forwardVec, moveForward)
        .addScaledVector(rightVec, moveStrafe)
      if (tempMove.lengthSq() > 1) tempMove.normalize()
      tempMove.multiplyScalar(speed * dt)
      deltaX = tempMove.x
      deltaZ = tempMove.z
    }

    const dynObstacles = getDynamicObstaclesSnapshot()
    stepCharacterPhysics(
      charStateRef.current,
      deltaX,
      deltaZ,
      wantsJump,
      dt,
      worldPhysics,
      dynObstacles,
    )

    const p = charStateRef.current.position
    if (
      charStateRef.current.grounded &&
      p.distanceToSquared(lastSafePlayerPosRef.current) >= 0.75 * 0.75
    ) lastSafePlayerPosRef.current.copy(p)
    simulationStore.player.x = p.x
    simulationStore.player.y = p.y
    simulationStore.player.z = p.z
    simulationStore.player.yaw = yawRef.current
    simulationStore.player.moving = isMoving
    simulationStore.player.sprinting = sprint
    simulationStore.player.grounded = charStateRef.current.grounded

    const zone = resolveZoneLabel(p.x, p.y, p.z, layout)
    simulationStore.player.zoneLabel = zone
    if (zone !== lastZoneRef.current) {
      lastZoneRef.current = zone
      onZoneChange?.(zone)
    }

    if (mode === 'first-person') {
      if (isMoving && charStateRef.current.grounded) {
        bobPhaseRef.current += Math.hypot(deltaX, deltaZ) * (sprint ? 3.2 : 2.8)
      }
      const headBob =
        isMoving && charStateRef.current.grounded
          ? Math.sin(bobPhaseRef.current) * 0.022
          : 0

      camera.position.set(p.x, p.y + PLAYER_EYE_HEIGHT + headBob, p.z)
      camera.rotation.order = 'YXZ'
      camera.rotation.y = yawRef.current
      camera.rotation.x = pitchRef.current
      camera.rotation.z = 0
    } else {
      // Third-Person collision-safe follow camera
      const yaw = yawRef.current
      const pitch = Math.max(-0.55, Math.min(0.85, pitchRef.current))
      const boomDist = 3.8

      camOrigin.set(p.x, p.y + 1.48, p.z)
      const horiz = Math.cos(pitch) * boomDist
      const vert = Math.sin(pitch) * boomDist
      camDesired.set(
        p.x + Math.sin(yaw) * horiz,
        Math.max(p.y + 0.5, p.y + 1.48 - vert + 0.45),
        p.z + Math.cos(yaw) * horiz,
      )

      const safePos = resolveCameraBoomCollision(
        camOrigin,
        camDesired,
        worldPhysics,
        0.25,
        camSafePos,
      )
      camera.position.lerp(safePos, Math.min(1, dt * 16))
      camera.lookAt(p.x, p.y + 1.38, p.z)
    }
  })

  if (mode === 'third-person') {
    return <PlayerAvatar />
  }
  if (mode === 'first-person') {
    return null
  }

  return (
    <OrbitControls
      ref={orbitRef}
      makeDefault
      minDistance={mode === 'inspect' ? 11 : 12}
      maxDistance={mode === 'inspect' ? 48 : 520}
      maxPolarAngle={Math.PI / 2.04}
      target={mode === 'inspect' ? [0, 9, -9] : layout.aerialViewpoint.target}
      enableDamping
      dampingFactor={0.07}
      onStart={() => {
        flyGoalRef.current.active = false
        onFlyActiveChange?.(false)
      }}
      onChange={() => invalidate()}
    />
  )
}
