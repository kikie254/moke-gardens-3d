import * as THREE from 'three'
import { describe, expect, it } from 'vitest'
import mokeRaw from '../../../public/projects/moke-gardens.json'
import sampleRaw from '../../../public/projects/sample-estate.json'
import { ProjectConfigSchema } from '../../config/schema'
import {
  buildEstateLayout,
  buildWorldPhysicsData,
  resolveZoneLabel,
} from '../estateLayout'
import { getBuildingInteriorSpawn } from '../CameraController'
import {
  CharacterPhysicsState,
  PLAYER_HEIGHT,
  PLAYER_RADIUS,
  resolveCameraBoomCollision,
  resolveHorizontalBoxes,
  sampleCeilingHeight,
  stepCharacterPhysics,
} from '../physics'

const mokeConfig = ProjectConfigSchema.parse(mokeRaw)
const layout = buildEstateLayout(mokeConfig)
const world = buildWorldPhysicsData(layout)

function createState(x: number, y: number, z: number): CharacterPhysicsState {
  return {
    position: new THREE.Vector3(x, y, z),
    velocityY: 0,
    grounded: true,
    groundY: y,
    onStairs: false,
  }
}

function walkToward(
  state: CharacterPhysicsState,
  targetX: number,
  targetZ: number,
  maxSteps = 400,
  speed = 3.85,
) {
  const dt = 1 / 60
  for (let i = 0; i < maxSteps; i++) {
    const dx = targetX - state.position.x
    const dz = targetZ - state.position.z
    const dist = Math.hypot(dx, dz)
    if (dist < 0.12) break
    const step = Math.min(dist, speed * dt)
    stepCharacterPhysics(
      state,
      (dx / dist) * step,
      (dz / dist) * step,
      false,
      dt,
      world,
      [],
    )
  }
}

describe('ProjectConfig & World Physics', () => {
  it('validates both moke-gardens.json and sample-estate.json against ProjectConfigSchema', () => {
    expect(mokeConfig.blocks).toHaveLength(6)
    const sampleConfig = ProjectConfigSchema.parse(sampleRaw)
    expect(sampleConfig.blocks).toHaveLength(3)
    const sampleLayout = buildEstateLayout(sampleConfig)
    const sampleWorld = buildWorldPhysicsData(sampleLayout)
    expect(sampleWorld.colliders.length).toBeGreaterThan(0)
  })

  it('rejects duplicate identifiers and units assigned beyond a block floor count', () => {
    const duplicateBlock = structuredClone(mokeRaw) as typeof mokeRaw
    duplicateBlock.blocks[1].id = duplicateBlock.blocks[0].id
    expect(() => ProjectConfigSchema.parse(duplicateBlock)).toThrow(/Duplicate block id/)

    const duplicateUnit = structuredClone(mokeRaw) as typeof mokeRaw
    duplicateUnit.units[1].id = duplicateUnit.units[0].id
    expect(() => ProjectConfigSchema.parse(duplicateUnit)).toThrow(/Duplicate unit id/)

    const invalidFloor = structuredClone(mokeRaw) as typeof mokeRaw
    const unit = invalidFloor.units[0]
    const block = invalidFloor.blocks.find((item) => item.id === unit.blockId)
    if (!block) throw new Error('Test fixture unit has no matching block')
    unit.floor = block.floors + 1
    expect(() => ProjectConfigSchema.parse(invalidFloor)).toThrow(/outside block/)
  })

  it('allows unobstructed walking around the exterior of all 6 buildings', () => {
    for (const b of layout.buildings) {
      const [bx, , bz] = b.position
      const rx = b.width / 2 + 1.6
      const rz = b.depth / 2 + 2.3
      const s = createState(bx - rx, 0, bz - rz)
      const corners: Array<[number, number]> = [
        [bx + rx, bz - rz],
        [bx + rx, bz + rz],
        [bx - rx, bz + rz],
        [bx - rx, bz - rz],
      ]
      for (const [cx, cz] of corners) {
        walkToward(s, cx, cz, 800)
        const err = Math.hypot(s.position.x - cx, s.position.z - cz)
        expect(err).toBeLessThan(0.45)
      }
    }
  })

  it('allows walking between buildings along both cross-paths', () => {
    for (const x of [-12.5, 12.5]) {
      const s = createState(x, 0.14, -18)
      walkToward(s, x, 26, 1200)
      expect(Math.abs(s.position.z - 26)).toBeLessThan(0.3)
    }
  })

  it('blocks penetration through building rear facades and perimeter walls', () => {
    const s = createState(0, 0.22, -7)
    walkToward(s, 0, -18, 300)
    expect(s.position.z).toBeGreaterThan(-13.8)
    expect(s.position.z).toBeLessThan(-13.4)

    const w = createState(0, 0, 40)
    walkToward(w, 0, 46, 300)
    expect(w.position.z).toBeLessThan(41.7)
  })

  it('keeps the third-person camera boom outside solid building walls', () => {
    const wall = world.colliders.find(
      (collider) =>
        collider.maxY - collider.minY > 1 &&
        collider.maxX - collider.minX > 0.2 &&
        collider.maxX - collider.minX < 2,
    )
    expect(wall).toBeDefined()
    if (!wall) return

    const centerY = (wall.minY + wall.maxY) / 2
    const centerZ = (wall.minZ + wall.maxZ) / 2
    const origin = new THREE.Vector3(wall.minX - 2, centerY, centerZ)
    const desired = new THREE.Vector3(wall.maxX + 2, centerY, centerZ)
    const safe = resolveCameraBoomCollision(origin, desired, world, 0.25)

    expect(safe.distanceTo(origin)).toBeLessThan(desired.distanceTo(origin))
    expect(
      safe.x > wall.minX - 0.25 &&
        safe.x < wall.maxX + 0.25 &&
        safe.y > wall.minY - 0.25 &&
        safe.y < wall.maxY + 0.25 &&
        safe.z > wall.minZ - 0.25 &&
        safe.z < wall.maxZ + 0.25,
    ).toBe(false)
  })

  it('handles gravity, jump arc, and ground landing cleanly', () => {
    const s = createState(-22, 0.14, 4)
    stepCharacterPhysics(s, 0, 0, true, 1 / 60, world, [])
    expect(s.grounded).toBe(false)
    expect(s.velocityY).toBeGreaterThan(5)

    let peakY = s.position.y
    for (let i = 0; i < 90; i++) {
      stepCharacterPhysics(s, 0, 0, false, 1 / 60, world, [])
      if (s.position.y > peakY) peakY = s.position.y
    }
    expect(peakY).toBeGreaterThan(0.8)
    expect(s.grounded).toBe(true)
    expect(Math.abs(s.position.y - 0.14)).toBeLessThan(0.02)
  })

  it('verifies no walk spawn point lies inside any 3D collider across all six explorable blocks', () => {
    const spawns: Array<{ name: string; pos: [number, number, number] }> = [
      { name: 'courtyard', pos: [-22, 0.14, 4] },
      { name: 'entrance', pos: [0, 0.05, -37] },
    ]
    for (const b of layout.buildings.filter((x) => x.hasExplorableInterior)) {
      for (const spot of ['lobby', 'corridor', 'unit-101', 'living-room', 'dining-area', 'kitchen', 'bedroom', 'bathroom', 'balcony'] as const) {
        const s = getBuildingInteriorSpawn(b, spot)
        const localLobbyZ = (s.pos[2] - b.position[2]) * b.facing
        const zone = resolveZoneLabel(s.pos[0], s.pos[1], s.pos[2], layout)
        if (spot === 'lobby') {
          expect(localLobbyZ).toBeGreaterThan(1.5)
          expect(localLobbyZ).toBeLessThan(2.5)
          expect(zone).toContain('Ground Lobby')
        } else if (b.subtitle.includes('Show Lobby')) {
          if (spot === 'corridor') expect(zone).toContain('1st Floor Corridor')
          else if (spot === 'living-room') expect(zone).toContain('Living Room')
          else if (spot === 'dining-area') expect(zone).toContain('Dining Area')
          else if (spot === 'kitchen') expect(zone).toContain('Kitchen')
        } else {
          expect(zone).toContain('Floor 1 Concept Layout')
        }
        spawns.push({ name: `${b.id}-${spot}`, pos: s.pos })
      }
    }

    for (const spawn of spawns) {
      const [sx, sy, sz] = spawn.pos
      expect(sx).toBeGreaterThanOrEqual(world.bounds.minX)
      expect(sx).toBeLessThanOrEqual(world.bounds.maxX)
      expect(sz).toBeGreaterThanOrEqual(world.bounds.minZ)
      expect(sz).toBeLessThanOrEqual(world.bounds.maxZ)

      const footY = sy + 0.28
      const headY = sy + PLAYER_HEIGHT - 0.08
      for (const c of world.colliders) {
        const yOverlap = headY > c.minY && footY < c.maxY
        const xzOverlap =
          sx > c.minX - PLAYER_RADIUS &&
          sx < c.maxX + PLAYER_RADIUS &&
          sz > c.minZ - PLAYER_RADIUS &&
          sz < c.maxZ + PLAYER_RADIUS
        expect(
          yOverlap && xzOverlap,
          `Spawn "${spawn.name}" overlaps collider "${c.id}"`,
        ).toBe(false)
      }
    }
  })


  it('walks from each real lobby spawn through the stairwell to every occupied upper floor', () => {
    expect(layout.buildings).toHaveLength(6)
    const explorable = layout.buildings.filter((b) => b.hasExplorableInterior)
    expect(explorable.map((b) => b.id).sort()).toEqual(['block-a1', 'block-a2', 'block-a3', 'block-b1', 'block-b2', 'block-b3'])
    for (const b of explorable) {
      const [bx, , bz] = b.position
      const f = b.facing
      const wz = (localZ: number) => bz + f * localZ
      const lobby = getBuildingInteriorSpawn(b, 'lobby')
      const state = createState(lobby.pos[0], lobby.pos[1], lobby.pos[2])
      walkToward(state, bx + 3.5, wz(-2.7))
      walkToward(state, bx + 5.4, wz(-2.7))
      walkToward(state, bx + 5.4, wz(-1.15))
      const climbOneFlight = () => {
        walkToward(state, bx + 5.4, wz(2.55), 600, 2.4)
        walkToward(state, bx + 5.4, wz(3.2), 160, 2.4)
        walkToward(state, bx + 7.1, wz(3.2), 180, 2.4)
        walkToward(state, bx + 7.1, wz(2.55), 100, 2.4)
        walkToward(state, bx + 7.1, wz(-2.8), 600, 2.4)
      }
      climbOneFlight()
      expect(state.position.y).toBeCloseTo(3.2, 1)
      for (let floor = 2; floor <= b.floors - 1; floor++) {
        walkToward(state, bx + 5.4, wz(-1.15), 300, 2.4)
        climbOneFlight()
        const floorY = 3.2 + (floor - 1) * b.floorHeight
        expect(world.surfaces.some((surface) => surface.id === b.id + '-floor-' + floor)).toBe(true)
        expect(world.surfaces.some((surface) => surface.id === b.id + '-landing-' + floor)).toBe(true)
        expect(world.surfaces.some((surface) => surface.id === b.id + '-stair-mid-' + floor)).toBe(true)
        expect(world.ramps.some((ramp) => ramp.id === b.id + '-stair-' + floor + '-a')).toBe(true)
        expect(world.ramps.some((ramp) => ramp.id === b.id + '-stair-' + floor + '-b')).toBe(true)
        expect(state.position.y).toBeCloseTo(floorY, 1)
        walkToward(state, bx + 2.4, wz(-2.8), 220, 2.4)
        expect(resolveZoneLabel(state.position.x, state.position.y, state.position.z, layout)).toContain('Floor ' + floor + ' Concept Circulation')
      }
    }
  })

  it('supports full multi-storey show-apartment walkthrough on both show blocks', () => {
    for (const b of layout.buildings.filter((x) => x.subtitle.includes('Show Lobby'))) {
      const [bx, , bz] = b.position
      const f = b.facing
      const wz = (lz: number) => bz + f * lz

      const s = createState(bx, 0.13, wz(7.5))

      walkToward(s, bx, wz(2.0), 400)
      expect(Math.abs(s.position.y - 0.22)).toBeLessThan(0.05)
      expect(resolveZoneLabel(s.position.x, s.position.y, s.position.z, layout)).toContain('Ground Lobby')

      walkToward(s, bx + 2.5, wz(-2.75), 400)
      walkToward(s, bx + 5.4, wz(-2.75), 300)
      expect(Math.abs(s.position.x - (bx + 5.4))).toBeLessThan(0.3)

      walkToward(s, bx + 5.4, wz(3.6), 500)
      expect(Math.abs(s.position.y - 1.71)).toBeLessThan(0.08)

      walkToward(s, bx + 7.1, wz(3.6), 300)
      walkToward(s, bx + 7.1, wz(-2.8), 500)
      expect(Math.abs(s.position.y - 3.2)).toBeLessThan(0.08)

      walkToward(s, bx + 2.55, wz(-3.2), 400)
      walkToward(s, bx + 2.55, wz(0.0), 400)
      expect(resolveZoneLabel(s.position.x, s.position.y, s.position.z, layout)).toContain(
        'Unit 101 Living',
      )

      walkToward(s, bx + 1.65, wz(2.5), 400)
      walkToward(s, bx + 1.8, wz(5.7), 400)
      expect(Math.abs(s.position.y - 3.2)).toBeLessThan(0.08)
      expect(resolveZoneLabel(s.position.x, s.position.y, s.position.z, layout)).toContain('Balcony')

      walkToward(s, bx + 1.8, wz(8.5), 250)
      const localZ = (s.position.z - bz) * f
      expect(localZ).toBeLessThan(6.1)
    }
  })

  it('allows comfortable movement between every room in the two furnished show apartments', () => {
    for (const b of layout.buildings.filter((x) => x.subtitle.includes('Show Lobby'))) {
      const [bx, , bz] = b.position
      const f = b.facing
      const wz = (lz: number) => bz + f * lz
      const state = createState(bx + 2.55, 3.2, wz(-3.2))

      // Corridor into the living room and kitchen.
      walkToward(state, bx + 2.55, wz(0))
      expect(resolveZoneLabel(state.position.x, state.position.y, state.position.z, layout)).toContain('Unit 101 Living')
      walkToward(state, bx + 2.55, wz(-1.6))
      expect(resolveZoneLabel(state.position.x, state.position.y, state.position.z, layout)).toContain('Unit 101 Kitchen')

      // Return through the open-plan living/dining area and enter the bedroom
      // through its actual doorway rather than teleporting to a room preset.
      walkToward(state, bx + 2.55, wz(0))
      walkToward(state, bx + 1.6, wz(1.6))
      walkToward(state, bx - 1.6, wz(1.6))
      walkToward(state, bx - 1.6, wz(2.7))
      expect(resolveZoneLabel(state.position.x, state.position.y, state.position.z, layout)).toContain('Unit 101 Bedroom')

      // The bathroom is reached back through the living area and its doorway.
      walkToward(state, bx + 1.6, wz(1.6))
      walkToward(state, bx + 2.55, wz(1.6))
      walkToward(state, bx + 2.55, wz(-1.05))
      walkToward(state, bx - 1.6, wz(-1.05))
      expect(resolveZoneLabel(state.position.x, state.position.y, state.position.z, layout)).toContain('Unit 101 Bathroom')

      // Dining and balcony remain connected to the main living space.
      walkToward(state, bx + 2.55, wz(-1.05))
      walkToward(state, bx + 2.55, wz(0))
      walkToward(state, bx + 1.6, wz(3.8))
      expect(resolveZoneLabel(state.position.x, state.position.y, state.position.z, layout)).toContain('Unit 101 Dining Area')
      walkToward(state, bx + 1.8, wz(5.7))
      expect(resolveZoneLabel(state.position.x, state.position.y, state.position.z, layout)).toContain('Unit 101 Balcony')
    }
  })

  it('produces identical results with uniform spatial grid vs brute-force across sampled positions', () => {
    const sampleCoords: Array<[number, number, number]> = []
    for (let x = -48; x <= 48; x += 8) {
      for (let z = -34; z <= 42; z += 8) {
        sampleCoords.push([x, 0.14, z])
      }
    }
    // Include dense interior points inside Block 02 (Jacaranda) & Block 05 (Moke Pavilion)
    for (const bz of [-9, 17]) {
      for (let lx = -7; lx <= 7; lx += 2.3) {
        for (let lz = -4.5; lz <= 6; lz += 2.1) {
          sampleCoords.push([lx, 0.22, bz + lz])
          sampleCoords.push([lx, 3.2, bz + lz])
        }
      }
    }

    for (const [x, y, z] of sampleCoords) {
      const pBrute = new THREE.Vector3(x, y, z)
      const pGrid = new THREE.Vector3(x, y, z)
      resolveHorizontalBoxes(pBrute, PLAYER_RADIUS, PLAYER_HEIGHT, world.colliders)
      resolveHorizontalBoxes(pGrid, PLAYER_RADIUS, PLAYER_HEIGHT, world.colliders, world.colliderGrid)
      expect(pGrid.x).toBeCloseTo(pBrute.x, 6)
      expect(pGrid.y).toBeCloseTo(pBrute.y, 6)
      expect(pGrid.z).toBeCloseTo(pBrute.z, 6)

      const ceilBrute = sampleCeilingHeight(x, y, z, world.colliders)
      const ceilGrid = sampleCeilingHeight(x, y, z, world.colliders, world.colliderGrid)
      expect(ceilGrid).toBe(ceilBrute)

      const origin = new THREE.Vector3(x, y + 1.48, z)
      const desired = new THREE.Vector3(x + 2.4, y + 2.1, z - 2.9)
      const boomBrute = resolveCameraBoomCollision(origin, desired, world.colliders)
      const boomGrid = resolveCameraBoomCollision(origin, desired, world)
      expect(boomGrid.x).toBeCloseTo(boomBrute.x, 6)
      expect(boomGrid.y).toBeCloseTo(boomBrute.y, 6)
      expect(boomGrid.z).toBeCloseTo(boomBrute.z, 6)
    }

    // Compare full stepCharacterPhysics trajectories including large dt clamping
    const sBrute = createState(0, 0.22, -2.5)
    const sGrid = createState(0, 0.22, -2.5)
    for (let i = 0; i < 60; i++) {
      stepCharacterPhysics(sBrute, 0.08, -0.06, i === 5, 0.25, world, [], false)
      stepCharacterPhysics(sGrid, 0.08, -0.06, i === 5, 0.25, world, [], true)
      expect(sGrid.position.x).toBeCloseTo(sBrute.position.x, 6)
      expect(sGrid.position.y).toBeCloseTo(sBrute.position.y, 6)
      expect(sGrid.position.z).toBeCloseTo(sBrute.position.z, 6)
      expect(sGrid.grounded).toBe(sBrute.grounded)
    }
  })
  it('keeps the balcony threshold continuously supported at slow joystick speed', () => {
    for (const b of layout.buildings.filter((item) => item.subtitle.includes('Show Lobby'))) {
      const [bx, , bz] = b.position
      const f = b.facing
      const wz = (localZ: number) => bz + f * localZ
      const state = createState(bx + 1.8, 3.2, wz(4.65))
      walkToward(state, bx + 1.8, wz(5.35), 240, 0.5)
      expect(Math.abs(state.position.z - wz(5.35))).toBeLessThan(0.15)
      expect(state.position.y).toBeGreaterThanOrEqual(3.19)
    }
  })

  it('keeps kitchenette furniture out of the corridor wall collider', () => {
    for (const b of layout.buildings.filter((item) => item.subtitle.includes('Show Lobby'))) {
      const wall = world.colliders.find((item) => item.id === `${b.id}-f1-corr-w`)
      const furniture = world.colliders.filter((item) =>
        [`${b.id}-furn-kitchen`, `${b.id}-furn-fridge`].includes(item.id),
      )
      expect(wall).toBeDefined()
      for (const item of furniture) {
        const overlapX = Math.min(item.maxX, wall!.maxX) - Math.max(item.minX, wall!.minX)
        const overlapY = Math.min(item.maxY, wall!.maxY) - Math.max(item.minY, wall!.minY)
        const overlapZ = Math.min(item.maxZ, wall!.maxZ) - Math.max(item.minZ, wall!.minZ)
        expect(
          overlapX > 0.02 && overlapY > 0.02 && overlapZ > 0.02,
          `${item.id} overlaps ${wall!.id}`,
        ).toBe(false)
      }
    }
  })

  it('labels the balcony only after the continuous floor threshold begins', () => {
    for (const b of layout.buildings.filter((item) => item.subtitle.includes('Show Lobby'))) {
      const [bx, , bz] = b.position
      const f = b.facing
      const before = resolveZoneLabel(bx + 1.8, 3.2, bz + f * 4.7, layout)
      const onBalcony = resolveZoneLabel(bx + 1.8, 3.2, bz + f * 4.9, layout)
      expect(before).not.toContain('Balcony')
      expect(onBalcony).toContain('Balcony')
    }
  })

})
