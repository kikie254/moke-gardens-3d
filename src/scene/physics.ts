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

export interface ColliderGrid {
  cellSize: number
  minX: number
  minZ: number
  cols: number
  rows: number
  colliders: BoxCollider3D[]
  buckets: number[][]
  seenStamp: Uint32Array
  stamp: number
  queryBuffer: BoxCollider3D[]
}

export interface WorldPhysicsData {
  colliders: BoxCollider3D[]
  colliderGrid?: ColliderGrid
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

export const PLAYER_RADIUS = 0.30
export const PLAYER_HEIGHT = 1.78
export const PLAYER_EYE_HEIGHT = 1.66
export const GRAVITY = 21.0
export const JUMP_SPEED = 6.2
export const STEP_UP_HEIGHT = 0.32
export const MAX_PHYSICS_DT = 1 / 30

// Reusable scratch vectors to eliminate per-frame heap allocations
const _boomDir = new THREE.Vector3()
const _boomSample = new THREE.Vector3()

/**
 * Builds a uniform 2D XZ spatial hash grid for fast O(1)-average AABB collider queries.
 */
export function createColliderGrid(
  colliders: BoxCollider3D[],
  cellSize = 8,
): ColliderGrid {
  let minX = Infinity
  let maxX = -Infinity
  let minZ = Infinity
  let maxZ = -Infinity

  for (let i = 0; i < colliders.length; i++) {
    const c = colliders[i]
    if (c.minX < minX) minX = c.minX
    if (c.maxX > maxX) maxX = c.maxX
    if (c.minZ < minZ) minZ = c.minZ
    if (c.maxZ > maxZ) maxZ = c.maxZ
  }

  if (!Number.isFinite(minX)) {
    minX = -10
    maxX = 10
    minZ = -10
    maxZ = 10
  }

  minX -= cellSize
  minZ -= cellSize
  maxX += cellSize
  maxZ += cellSize

  const cols = Math.max(1, Math.ceil((maxX - minX) / cellSize))
  const rows = Math.max(1, Math.ceil((maxZ - minZ) / cellSize))
  const buckets: number[][] = Array.from({ length: cols * rows }, () => [])

  for (let i = 0; i < colliders.length; i++) {
    const c = colliders[i]
    const c0 = Math.max(0, Math.min(cols - 1, Math.floor((c.minX - minX) / cellSize)))
    const c1 = Math.max(0, Math.min(cols - 1, Math.floor((c.maxX - minX) / cellSize)))
    const r0 = Math.max(0, Math.min(rows - 1, Math.floor((c.minZ - minZ) / cellSize)))
    const r1 = Math.max(0, Math.min(rows - 1, Math.floor((c.maxZ - minZ) / cellSize)))

    for (let r = r0; r <= r1; r++) {
      const rowOffset = r * cols
      for (let col = c0; col <= c1; col++) {
        buckets[rowOffset + col].push(i)
      }
    }
  }

  return {
    cellSize,
    minX,
    minZ,
    cols,
    rows,
    colliders,
    buckets,
    seenStamp: new Uint32Array(colliders.length),
    stamp: 0,
    queryBuffer: [],
  }
}

/**
 * Queries unique colliders overlapping an XZ query rectangle into a reused buffer.
 */
export function queryColliderGrid(
  grid: ColliderGrid,
  qMinX: number,
  qMaxX: number,
  qMinZ: number,
  qMaxZ: number,
): BoxCollider3D[] {
  grid.stamp += 1
  if (grid.stamp >= 0xfffffff0) {
    grid.seenStamp.fill(0)
    grid.stamp = 1
  }
  const stamp = grid.stamp
  const out = grid.queryBuffer
  out.length = 0

  const c0 = Math.max(0, Math.min(grid.cols - 1, Math.floor((qMinX - grid.minX) / grid.cellSize)))
  const c1 = Math.max(0, Math.min(grid.cols - 1, Math.floor((qMaxX - grid.minX) / grid.cellSize)))
  const r0 = Math.max(0, Math.min(grid.rows - 1, Math.floor((qMinZ - grid.minZ) / grid.cellSize)))
  const r1 = Math.max(0, Math.min(grid.rows - 1, Math.floor((qMaxZ - grid.minZ) / grid.cellSize)))

  for (let r = r0; r <= r1; r++) {
    const rowOffset = r * grid.cols
    for (let col = c0; col <= c1; col++) {
      const bucket = grid.buckets[rowOffset + col]
      for (let k = 0; k < bucket.length; k++) {
        const idx = bucket[k]
        if (grid.seenStamp[idx] !== stamp) {
          grid.seenStamp[idx] = stamp
          out.push(grid.colliders[idx])
        }
      }
    }
  }

  return out
}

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
    if (x >= r.minX && x <= r.maxX && z >= r.minZ && r.maxZ >= z) {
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
export function resolveHorizontalBoxes(
  pos: THREE.Vector3,
  radius: number,
  height: number,
  colliders: BoxCollider3D[],
  grid?: ColliderGrid,
) {
  const footCheckY = pos.y + STEP_UP_HEIGHT * 0.85
  const headCheckY = pos.y + height - 0.08

  for (let pass = 0; pass < 3; pass++) {
    let adjusted = false
    const candidates = grid
      ? queryColliderGrid(grid, pos.x - radius, pos.x + radius, pos.z - radius, pos.z + radius)
      : colliders

    for (let i = 0; i < candidates.length; i++) {
      const c = candidates[i]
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
 * Computes minimum overhead ceiling height at (x, z) above `feetY`.
 */
export function sampleCeilingHeight(
  x: number,
  feetY: number,
  z: number,
  colliders: BoxCollider3D[],
  grid?: ColliderGrid,
): number {
  const halfExtent = PLAYER_RADIUS * 0.7
  const candidates = grid
    ? queryColliderGrid(grid, x - halfExtent, x + halfExtent, z - halfExtent, z + halfExtent)
    : colliders

  let ceilingY = Infinity
  for (let i = 0; i < candidates.length; i++) {
    const c = candidates[i]
    if (
      x + halfExtent > c.minX &&
      x - halfExtent < c.maxX &&
      z + halfExtent > c.minZ &&
      z - halfExtent < c.maxZ &&
      c.minY >= feetY + PLAYER_HEIGHT * 0.6
    ) {
      if (c.minY < ceilingY) ceilingY = c.minY
    }
  }
  return ceilingY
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
  useSpatialGrid = true,
) {
  const clampedDt = Math.min(dt, MAX_PHYSICS_DT)
  const pos = state.position
  const grid = useSpatialGrid ? world.colliderGrid : undefined

  // Substep horizontal motion so fast sprints never tunnel through thin interior walls
  const totalDist = Math.hypot(moveDeltaX, moveDeltaZ)
  const substeps = Math.max(1, Math.min(6, Math.ceil(totalDist / 0.16)))
  const stepX = moveDeltaX / substeps
  const stepZ = moveDeltaZ / substeps

  for (let s = 0; s < substeps; s++) {
    // Resolve each horizontal axis independently. This preserves the unblocked
    // component of diagonal input, so players slide along walls and can line up
    // naturally with narrow doorways instead of getting pinned on corners.
    pos.x = Math.max(world.bounds.minX, Math.min(world.bounds.maxX, pos.x + stepX))
    resolveHorizontalBoxes(pos, PLAYER_RADIUS, PLAYER_HEIGHT, world.colliders, grid)
    resolveDynamicObstacles(pos, PLAYER_RADIUS, PLAYER_HEIGHT, dynamicObstacles)

    pos.z = Math.max(world.bounds.minZ, Math.min(world.bounds.maxZ, pos.z + stepZ))
    resolveHorizontalBoxes(pos, PLAYER_RADIUS, PLAYER_HEIGHT, world.colliders, grid)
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
    state.velocityY -= GRAVITY * clampedDt
    const nextY = pos.y + state.velocityY * clampedDt

    // Prevent head clipping through overhead floor slabs / ceilings
    if (state.velocityY > 0) {
      const ceilingY = sampleCeilingHeight(pos.x, pos.y, pos.z, world.colliders, grid)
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
 * Pass `out` to avoid per-frame allocations.
 */
export function resolveCameraBoomCollision(
  origin: THREE.Vector3,
  desired: THREE.Vector3,
  collidersOrWorld: BoxCollider3D[] | WorldPhysicsData,
  padding = 0.25,
  out?: THREE.Vector3,
): THREE.Vector3 {
  const result = out ?? new THREE.Vector3()
  _boomDir.subVectors(desired, origin)
  const maxDist = _boomDir.length()
  if (maxDist < 0.05) {
    return result.copy(desired)
  }
  _boomDir.divideScalar(maxDist)

  const colliders = Array.isArray(collidersOrWorld)
    ? collidersOrWorld
    : collidersOrWorld.colliders
  const grid = Array.isArray(collidersOrWorld)
    ? undefined
    : collidersOrWorld.colliderGrid

  const candidates = grid
    ? queryColliderGrid(
        grid,
        Math.min(origin.x, desired.x) - padding,
        Math.max(origin.x, desired.x) + padding,
        Math.min(origin.z, desired.z) - padding,
        Math.max(origin.z, desired.z) + padding,
      )
    : colliders

  const steps = 14
  for (let s = 1; s <= steps; s++) {
    const t = (s / steps) * maxDist
    _boomSample.copy(origin).addScaledVector(_boomDir, t)
    for (let i = 0; i < candidates.length; i++) {
      const c = candidates[i]
      if (
        _boomSample.x > c.minX - padding &&
        _boomSample.x < c.maxX + padding &&
        _boomSample.y > c.minY - padding &&
        _boomSample.y < c.maxY + padding &&
        _boomSample.z > c.minZ - padding &&
        _boomSample.z < c.maxZ + padding
      ) {
        const safeDist = Math.max(0.55, ((s - 1) / steps) * maxDist)
        return result.copy(origin).addScaledVector(_boomDir, safeDist)
      }
    }
  }

  return result.copy(desired)
}

/**
 * Ensures an orbit camera position is outside solid building volumes and above ground.
 */
export function pushCameraOutOfBoxes(
  pos: THREE.Vector3,
  radius: number,
  colliders: BoxCollider3D[],
  grid?: ColliderGrid,
) {
  if (pos.y < 1.1) pos.y = 1.1
  const candidates = grid
    ? queryColliderGrid(grid, pos.x - radius, pos.x + radius, pos.z - radius, pos.z + radius)
    : colliders

  for (let i = 0; i < candidates.length; i++) {
    const c = candidates[i]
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
