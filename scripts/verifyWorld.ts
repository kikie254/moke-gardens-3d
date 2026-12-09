import assert from 'node:assert/strict'
import fs from 'node:fs'
import path from 'node:path'
import * as THREE from 'three'
import { ProjectConfigSchema } from '../src/config/schema'
import { getBuildingInteriorSpawn, type InteriorSpot } from '../src/scene/CameraController'
import {
  buildEstateLayout,
  buildWorldPhysicsData,
  resolveZoneLabel,
} from '../src/scene/estateLayout'
import {
  CharacterPhysicsState,
  stepCharacterPhysics,
} from '../src/scene/physics'

const mokeRaw: unknown = JSON.parse(
  fs.readFileSync(path.resolve('public/projects/moke-gardens.json'), 'utf-8'),
)
const mokeConfig = ProjectConfigSchema.parse(mokeRaw)
const layout = buildEstateLayout(mokeConfig)
const world = buildWorldPhysicsData(layout)

assert.equal(
  layout.buildings.filter((building) => building.hasExplorableInterior).length,
  6,
  'All six Moke Gardens blocks must expose a walkable interior or concept visit',
)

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

// 1. Test walking around every building's exterior perimeter
for (const b of layout.buildings) {
  const [bx, , bz] = b.position
  const rx = b.width / 2 + 1.6
  const rz = b.depth / 2 + 2.3
  const startX = bx - rx
  const startZ = bz - rz
  const s = createState(startX, 0, startZ)
  const corners: Array<[number, number]> = [
    [bx + rx, bz - rz],
    [bx + rx, bz + rz],
    [bx - rx, bz + rz],
    [bx - rx, bz - rz],
  ]
  for (const [cx, cz] of corners) {
    walkToward(s, cx, cz, 800)
    const err = Math.hypot(s.position.x - cx, s.position.z - cz)
    assert(err < 0.45, `Failed walking around ${b.id} to (${cx}, ${cz}): err=${err.toFixed(2)}`)
  }
}
console.log('PASS 1: Walked unobstructed around exterior of all 6 buildings')

// 2. Test walking between buildings along cross-paths (X = -12.5 and X = +12.5)
for (const x of [-12.5, 12.5]) {
  const s = createState(x, 0.14, -18)
  walkToward(s, x, 26, 1200)
  assert(Math.abs(s.position.z - 26) < 0.3, `Failed walking cross-path x=${x}, z=${s.position.z}`)
}
console.log('PASS 2: Walked smoothly between buildings along both cross-paths')

// 3. Test an explorable show block's rear facade and the perimeter walls
{
  const s = createState(0, 0.22, -7)
  walkToward(s, 0, -18, 300)
  assert(s.position.z > -13.8 && s.position.z < -13.4, `Player penetrated Jacaranda Residence rear facade! z=${s.position.z}`)

  const w = createState(0, 0, 40)
  walkToward(w, 0, 46, 300)
  assert(w.position.z < 41.7, `Player penetrated south boundary wall! z=${w.position.z}`)
}
console.log('PASS 3: Building facade and perimeter walls block penetration')

// 4. Test gravity, ground detection & jump arc
{
  const s = createState(-22, 0.14, 4)
  stepCharacterPhysics(s, 0, 0, true, 1 / 60, world, [])
  assert(!s.grounded && s.velocityY > 5, 'Jump did not launch character')
  let peakY = s.position.y
  for (let i = 0; i < 90; i++) {
    stepCharacterPhysics(s, 0, 0, false, 1 / 60, world, [])
    if (s.position.y > peakY) peakY = s.position.y
  }
  assert(peakY > 0.8, `Jump peak too low: ${peakY}`)
  assert(s.grounded && Math.abs(s.position.y - 0.14) < 0.02, `Did not land cleanly on promenade: y=${s.position.y}`)
}
console.log('PASS 4: Gravity, jump arc, and ground landing verified')

// 5. Test full interior walkthrough for BOTH explorable buildings
for (const b of layout.buildings.filter((x) => x.hasExplorableInterior)) {
  const [bx, , bz] = b.position
  const f = b.facing
  const wz = (lz: number) => bz + f * lz

  const s = createState(bx, 0.13, wz(7.5))

  walkToward(s, bx, wz(2.0), 400)
  assert(Math.abs(s.position.y - 0.22) < 0.05, `${b.id} Lobby floor height mismatch: ${s.position.y}`)
  assert(resolveZoneLabel(s.position.x, s.position.y, s.position.z, layout).includes('Ground Lobby'))

  walkToward(s, bx + 2.5, wz(-2.75), 400)
  walkToward(s, bx + 5.4, wz(-2.75), 300)
  assert(Math.abs(s.position.x - (bx + 5.4)) < 0.3, `${b.id} Failed entering stairwell: x=${s.position.x}`)

  walkToward(s, bx + 5.4, wz(3.6), 500)
  assert(Math.abs(s.position.y - 1.71) < 0.08, `${b.id} Half-landing height mismatch: ${s.position.y}`)

  walkToward(s, bx + 7.1, wz(3.6), 300)
  walkToward(s, bx + 7.1, wz(-2.8), 500)
  assert(Math.abs(s.position.y - 3.2) < 0.08, `${b.id} Floor 1 top landing height mismatch: ${s.position.y}`)

  if (!b.subtitle.includes('Show Lobby')) {
    assert(resolveZoneLabel(s.position.x, s.position.y, s.position.z, layout).includes('Floor 1 Concept Layout'))
    continue
  }

  walkToward(s, bx + 2.55, wz(-3.2), 400)
  walkToward(s, bx + 2.55, wz(0.0), 400)
  assert(
    resolveZoneLabel(s.position.x, s.position.y, s.position.z, layout).includes('Unit 101 Living'),
    `${b.id} Expected Unit 101 Living zone, got ${resolveZoneLabel(s.position.x, s.position.y, s.position.z, layout)}`,
  )

  walkToward(s, bx + 1.65, wz(2.5), 400)
  walkToward(s, bx + 1.8, wz(5.7), 400)
  assert(Math.abs(s.position.y - 3.2) < 0.08, `${b.id} Balcony height mismatch: ${s.position.y}`)
  assert(
    resolveZoneLabel(s.position.x, s.position.y, s.position.z, layout).includes('Balcony'),
    `${b.id} Expected Balcony zone, got ${resolveZoneLabel(s.position.x, s.position.y, s.position.z, layout)}`,
  )

  walkToward(s, bx + 1.8, wz(8.5), 250)
  const localZ = (s.position.z - bz) * f
  assert(localZ < 6.1, `${b.id} Player walked past balcony railing! localZ=${localZ}`)
}
console.log('PASS 5: Ground lobby, first-floor concept/show layout and balcony navigation verified across all six blocks')

// 6. Start from each real lobby spawn and physically walk every stair flight.
for (const b of layout.buildings.filter((item) => item.hasExplorableInterior)) {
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
  assert(Math.abs(state.position.y - 3.2) < 0.15, b.id + ' failed to climb from lobby to floor 1')
  for (let floor = 2; floor <= b.floors - 1; floor++) {
    walkToward(state, bx + 5.4, wz(-1.15), 300, 2.4)
    climbOneFlight()
    const floorY = 3.2 + (floor - 1) * b.floorHeight
    assert(world.surfaces.some((surface) => surface.id === b.id + '-floor-' + floor), b.id + ' floor ' + floor + ' deck missing')
    assert(world.surfaces.some((surface) => surface.id === b.id + '-landing-' + floor), b.id + ' floor ' + floor + ' landing missing')
    assert(world.surfaces.some((surface) => surface.id === b.id + '-stair-mid-' + floor), b.id + ' floor ' + floor + ' intermediate landing missing')
    assert(world.ramps.some((ramp) => ramp.id === b.id + '-stair-' + floor + '-a'), b.id + ' floor ' + floor + ' stair A missing')
    assert(world.ramps.some((ramp) => ramp.id === b.id + '-stair-' + floor + '-b'), b.id + ' floor ' + floor + ' stair B missing')
    assert(Math.abs(state.position.y - floorY) < 0.15, b.id + ' failed to climb to floor ' + floor + ': y=' + state.position.y + ', expected=' + floorY)
    walkToward(state, bx + 2.4, wz(-2.8), 220, 2.4)
    assert(resolveZoneLabel(state.position.x, state.position.y, state.position.z, layout).includes('Floor ' + floor + ' Concept Circulation'), b.id + ' floor ' + floor + ' zone label mismatch')
  }
}

console.log('PASS 6: Walked from each lobby through every occupied upper-floor stair flight in all six blocks')

// 7. Verify every guided visit destination resolves to its intended room in both show blocks.
const guidedVisitStops: Array<{ spot: InteriorSpot; expectedZone: string }> = [
  { spot: 'lobby', expectedZone: 'Ground Lobby' },
  { spot: 'corridor', expectedZone: '1st Floor Corridor' },
  { spot: 'living-room', expectedZone: 'Unit 101 Living Room' },
  { spot: 'dining-area', expectedZone: 'Dining Area' },
  { spot: 'kitchen', expectedZone: 'Kitchenette' },
  { spot: 'bedroom', expectedZone: 'Bedroom' },
  { spot: 'bathroom', expectedZone: 'Bathroom' },
  { spot: 'balcony', expectedZone: 'Balcony' },
]
for (const building of layout.buildings.filter(
  (item) => item.hasExplorableInterior && item.subtitle.includes('Show Lobby'),
)) {
  for (const stop of guidedVisitStops) {
    const spawn = getBuildingInteriorSpawn(building, stop.spot)
    const zone = resolveZoneLabel(spawn.pos[0], spawn.pos[1], spawn.pos[2], layout)
    assert(
      zone.includes(stop.expectedZone),
      `${building.name} guided visit stop ${stop.spot} resolved to "${zone}", expected "${stop.expectedZone}"`,
    )
  }
}
console.log('PASS 7: All eight guided room destinations resolve correctly in both furnished show apartments')

for (const building of layout.buildings.filter(
  (item) => item.hasExplorableInterior && !item.subtitle.includes('Show Lobby'),
)) {
  const conceptStops: Array<{ spot: InteriorSpot; expectedZone: string }> = [
    { spot: 'lobby', expectedZone: 'Ground Lobby' },
    { spot: 'corridor', expectedZone: 'Floor 1 Concept Layout' },
  ]
  for (const stop of conceptStops) {
    const spawn = getBuildingInteriorSpawn(building, stop.spot)
    const zone = resolveZoneLabel(spawn.pos[0], spawn.pos[1], spawn.pos[2], layout)
    assert(
      zone.includes(stop.expectedZone),
      `${building.name} concept stop ${stop.spot} resolved to "${zone}", expected "${stop.expectedZone}"`,
    )
  }
}
console.log('PASS 8: Lobby and first-floor concept destinations resolve in the four non-show blocks')
