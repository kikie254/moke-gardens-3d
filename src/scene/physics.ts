import * as THREE from 'three'

export interface BoxCollider3D {
  id: string
  minX: number
  maxX: number
  minY: number
  maxY: number
  minZ: number
  maxZ: number
  category?: 'building' | 'interior' | 'wall' | 'prop' | 'vehicle'
}

export interface WalkSurface {
  id: string
  minX: number
  maxX: number
  minZ: number
  maxZ: number
  y: number
  /** Optional ceiling height directly above this slab (for upper-floor clearance). */
  ceilingY?: number
}

export interface StairRamp {
  id: string
  minX: number
  maxX: number
  minZ: number
  maxZ: number
  axis: 'x' | 'z'
  startCoord: number
  endCoord: number
  startY: number
  endY: number
}

export interface DynamicObstacle {
  id: string
  x: number
  y: number
  z: number
  radius: number
  height: number
}

export interface WorldPhysicsData {
  colliders: BoxCollider3D[]
  surfaces: WalkSurface[]
  ramps: StairRamp[]
  bounds: {
    minX: number
    maxX: number
    minZ: number
    maxZ: number
  }
}

export interface CharacterPhysicsState {
  position: THREE.Vector3 // Feet position (x, y, z)
  velocityY: number
  grounded: boolean
  groundY: number
  onStairs: boolean
}

export const PLAYER_RADIUS = 0.36
export const PLAYER_HEIGHT = 1.78
export const PLAYER_EYE_HEIGHT = 1.66
export const GRAVITY = 21.0
export const JUMP_SPEED = 6.2
export const STEP_UP_HEIGHT = 0.32

/**
 * Computes the highest walkable surface / stair ramp beneath (x, z)
 * that is reachable from the character's current feet elevation `feetY`.
 */
export function sampleSupportHeight(
  x: number,
  z: number,
  feetY: number,
  surfaces: WalkSurface[],
  ramps: StairRamp[],
): { groundY: number; onStairs: boolean } {
  let bestY = 0
  let onStairs = false
  const maxStepReach = feetY + STEP_UP_HEIGHT + 0.15

  for (let i = 0; i < surfaces.length; i++) {
    const s = surfaces[i]
    if (x >= s.minX && x <= s.maxX && z >= s.minZ && z <= s.maxZ) {
      if (s.y <= maxStepReach && s.y >= bestY) {
        bestY = s.y
        onStairs = false
      }
    }
  }

  for (let i = 0; i < ramps.length; i++) {
    const r = ramps[i]
    if (x >= r.minX && x <= r.maxX && z >= r.minZ && z <= r.maxZ) {
      const coord = r.axis === 'x' ? x : z
      const span = r.endCoord - r.startCoord
      const t = Math.abs(span) > 1e-5
        ? Math.max(0, Math.min(1, (coord - r.startCoord) / span))
        : 0
      const rampY = r.startY + (r.endY - r.startY) * t
      if (rampY <= maxStepReach + 0.25 && rampY >= bestY - 0.05) {
        bestY = Math.max(bestY, rampY)
        onStairs = true
      }
    }
  }

  return { groundY: bestY, onStairs }
}

/**
 * Checks horizontal collision against 3D AABB colliders using vertical overlap
 * with step-up clearance so low kerbs/steps can be walked onto.
 */
function resolveHorizontalBoxes(
  pos: THREE.Vector3,
  radius: number,
  height: number,
  colliders: BoxCollider3D[],
) {
  const footCheckY = pos.y + STEP_UP_HEIGHT * 0.85
  const headCheckY = pos.y + height - 0.08

  for (let pass = 0; pass < 3; pass++) {
    let adjusted = false
    for (let i = 0; i < colliders.length; i++) {
      const c = colliders[i]
      if (headCheckY <= c.minY || footCheckY >= c.maxY) continue

      const minX = c.minX - radius
      const maxX = c.maxX + radius
      const minZ = c.minZ - radius
      const maxZ = c.maxZ + radius

      if (pos.x > minX && pos.x < maxX && pos.z > minZ && pos.z < maxZ) {
        const dxLeft = pos.x - minX
        const dxRight = maxX - pos.x
        const dzFront = pos.z - minZ
        const dzBack = maxZ - pos.z
        const minPen = Math.min(dxLeft, dxRight, dzFront, dzBack)

        if (minPen === dxLeft) pos.x = minX
        else if (minPen === dxRight) pos.x = maxX
        else if (minPen === dzFront) pos.z = minZ
        else pos.z = maxZ
        adjusted = true
      }
    }
    if (!adjusted) break
  }
}

function resolveDynamicObstacles(
  pos: THREE.Vector3,
  radius: number,
  height: number,
  obstacles: DynamicObstacle[],
) {
  for (let i = 0; i < obstacles.length; i++) {
    const o = obstacles[i]
    if (pos.y + height <= o.y || pos.y >= o.y + o.height) continue
    const dx = pos.x - o.x
    const dz = pos.z - o.z
    const minDist = radius + o.radius
    const distSq = dx * dx + dz * dz
    if (distSq < minDist * minDist) {
      const dist = Math.sqrt(distSq)
      if (dist > 1e-4) {
        const push = minDist - dist
        pos.x += (dx / dist) * push
        pos.z += (dz / dist) * push
      } else {
        pos.x += minDist
      }
    }
  }
}

/**
 * Steps character movement, wall sliding, stair/floor transitions, jumping, and gravity.
 */
export function stepCharacterPhysics(
  state: CharacterPhysicsState,
  moveDeltaX: number,
  moveDeltaZ: number,
  wantsJump: boolean,
  dt: number,
  world: WorldPhysicsData,
  dynamicObstacles: DynamicObstacle[],
) {
  const pos = state.position

  // Substep horizontal motion so fast sprints never tunnel through thin interior walls
  const totalDist = Math.hypot(moveDeltaX, moveDeltaZ)
  const substeps = Math.max(1, Math.min(6, Math.ceil(totalDist / 0.16)))
  const stepX = moveDeltaX / substeps
  const stepZ = moveDeltaZ / substeps

  for (let s = 0; s < substeps; s++) {
    pos.x = Math.max(world.bounds.minX, Math.min(world.bounds.maxX, pos.x + stepX))
    pos.z = Math.max(world.bounds.minZ, Math.min(world.bounds.maxZ, pos.z + stepZ))
    resolveHorizontalBoxes(pos, PLAYER_RADIUS, PLAYER_HEIGHT, world.colliders)
    resolveDynamicObstacles(pos, PLAYER_RADIUS, PLAYER_HEIGHT, dynamicObstacles)

    // Smoothly track stair/step elevation during horizontal substeps
    const support = sampleSupportHeight(pos.x, pos.z, pos.y, world.surfaces, world.ramps)
    if (state.grounded && support.groundY > pos.y && support.groundY - pos.y <= STEP_UP_HEIGHT + 0.15) {
      pos.y = support.groundY
    }
  }

  // Clamp inside estate bounds after resolution
  pos.x = Math.max(world.bounds.minX, Math.min(world.bounds.maxX, pos.x))
  pos.z = Math.max(world.bounds.minZ, Math.min(world.bounds.maxZ, pos.z))

  // Vertical physics (jump + gravity + ceiling check + ground landing)
  const support = sampleSupportHeight(pos.x, pos.z, pos.y, world.surfaces, world.ramps)
  state.groundY = support.groundY
  state.onStairs = support.onStairs

  if (state.grounded && wantsJump) {
    state.velocityY = JUMP_SPEED
    state.grounded = false
  }

  if (!state.grounded) {
    state.velocityY -= GRAVITY * dt
    const nextY = pos.y + state.velocityY * dt

    // Prevent head clipping through overhead floor slabs / ceilings
    if (state.velocityY > 0) {
      let ceilingY = Infinity
      for (let i = 0; i < world.colliders.length; i++) {
        const c = world.colliders[i]
        if (
          pos.x + PLAYER_RADIUS * 0.7 > c.minX &&
          pos.x - PLAYER_RADIUS * 0.7 < c.maxX &&
          pos.z + PLAYER_RADIUS * 0.7 > c.minZ &&
          pos.z - PLAYER_RADIUS * 0.7 < c.maxZ &&
          c.minY >= pos.y + PLAYER_HEIGHT * 0.6
        ) {
          if (c.minY < ceilingY) ceilingY = c.minY
        }
      }
      if (nextY + PLAYER_HEIGHT > ceilingY) {
        pos.y = ceilingY - PLAYER_HEIGHT
        state.velocityY = 0
      } else {
        pos.y = nextY
      }
    } else {
      pos.y = nextY
    }

    if (pos.y <= support.groundY) {
      pos.y = support.groundY
      state.velocityY = 0
      state.grounded = true
    }
  } else {
    // Stay snapped to ground/stairs or start falling if stepping off a ledge
    const drop = pos.y - support.groundY
    if (drop <= 0.28) {
      pos.y = support.groundY
    } else {
      state.grounded = false
      state.velocityY = 0
    }
  }
}

/**
 * Computes maximum safe distance along a camera ray from `origin` toward `desired`
 * so the Third-Person camera never clips behind walls or inside closed buildings.
 */
export function resolveCameraBoomCollision(
  origin: THREE.Vector3,
  desired: THREE.Vector3,
  colliders: BoxCollider3D[],
  padding = 0.25,
): THREE.Vector3 {
  const dir = new THREE.Vector3().subVectors(desired, origin)
  const maxDist = dir.length()
  if (maxDist < 0.05) return desired.clone()
  dir.divideScalar(maxDist)

  const steps = 14
  let safeDist = maxDist
  const sample = new THREE.Vector3()

  for (let s = 1; s <= steps; s++) {
    const t = (s / steps) * maxDist
    sample.copy(origin).addScaledVector(dir, t)
    for (let i = 0; i < colliders.length; i++) {
      const c = colliders[i]
      if (
        sample.x > c.minX - padding &&
        sample.x < c.maxX + padding &&
        sample.y > c.minY - padding &&
        sample.y < c.maxY + padding &&
        sample.z > c.minZ - padding &&
        sample.z < c.maxZ + padding
      ) {
        safeDist = Math.max(0.55, ((s - 1) / steps) * maxDist)
        return origin.clone().addScaledVector(dir, safeDist)
      }
    }
  }

  return desired.clone()
}

/**
 * Ensures an orbit camera position is outside solid building volumes and above ground.
 */
export function pushCameraOutOfBoxes(
  pos: THREE.Vector3,
  radius: number,
  colliders: BoxCollider3D[],
) {
  if (pos.y < 1.1) pos.y = 1.1
  for (let i = 0; i < colliders.length; i++) {
    const c = colliders[i]
    if (c.category !== 'building' && c.category !== 'wall') continue
    const minX = c.minX - radius
    const maxX = c.maxX + radius
    const minZ = c.minZ - radius
    const maxZ = c.maxZ + radius
    if (pos.x > minX && pos.x < maxX && pos.z > minZ && pos.z < maxZ && pos.y < c.maxY + 0.5) {
      const dxLeft = Math.abs(pos.x - minX)
      const dxRight = Math.abs(maxX - pos.x)
      const dzFront = Math.abs(pos.z - minZ)
      const dzBack = Math.abs(maxZ - pos.z)
      const minPen = Math.min(dxLeft, dxRight, dzFront, dzBack)
      if (minPen === dxLeft) pos.x = minX
      else if (minPen === dxRight) pos.x = maxX
      else if (minPen === dzFront) pos.z = minZ
      else pos.z = maxZ
    }
  }
}
