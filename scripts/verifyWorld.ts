import assert from 'node:assert/strict'
import * as THREE from 'three'
import {
  BUILDINGS,
  buildWorldPhysicsData,
  resolveZoneLabel,
} from '../src/scene/estateLayout'
import {
  CharacterPhysicsState,
  stepCharacterPhysics,
} from '../src/scene/physics'

const world = buildWorldPhysicsData(true)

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
for (const b of BUILDINGS) {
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

// 3. Test collision blocks entering solid non-explorable buildings and perimeter walls
{
  const s = createState(-25, 0.13, 0) // outside Acacia Court (block-a1 at z=-9, depth=10 -> south wall z=-4)
  walkToward(s, -25, -9, 300)
  assert(s.position.z > -3.5, `Player penetrated non-explorable Acacia Court! z=${s.position.z}`)

  const w = createState(0, 0, 40)
  walkToward(w, 0, 46, 300) // South perimeter wall is at z=42
  assert(w.position.z < 41.7, `Player penetrated south boundary wall! z=${w.position.z}`)
}
console.log('PASS 3: Solid walls and non-explorable buildings block penetration')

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

// 5. Test full interior walkthrough for BOTH explorable buildings (Jacaranda Residence & Moke Pavilion)
for (const b of BUILDINGS.filter((x) => x.hasExplorableInterior)) {
  const [bx, , bz] = b.position
  const f = b.facing
  const wz = (lz: number) => bz + f * lz

  const s = createState(bx, 0.13, wz(7.5))

  // Walk through open lobby entrance into Ground Lobby
  walkToward(s, bx, wz(2.0), 400)
  assert(Math.abs(s.position.y - 0.22) < 0.05, `${b.id} Lobby floor height mismatch: ${s.position.y}`)
  assert(resolveZoneLabel(s.position.x, s.position.y, s.position.z).includes('Ground Lobby'))

  // Walk to stairwell doorway (lx = 4.55, lz = -2.75) and enter Stairwell
  walkToward(s, bx + 2.5, wz(-2.75), 400)
  walkToward(s, bx + 5.4, wz(-2.75), 300)
  assert(Math.abs(s.position.x - (bx + 5.4)) < 0.3, `${b.id} Failed entering stairwell: x=${s.position.x}`)

  // Climb Stair Flight 1 to Half-Landing (y = 1.71)
  walkToward(s, bx + 5.4, wz(3.6), 500)
  assert(Math.abs(s.position.y - 1.71) < 0.08, `${b.id} Half-landing height mismatch: ${s.position.y}`)

  // Cross Half-Landing and climb Flight 2 to Floor 1 Top Landing (y = 3.20)
  walkToward(s, bx + 7.1, wz(3.6), 300)
  walkToward(s, bx + 7.1, wz(-2.8), 500)
  assert(Math.abs(s.position.y - 3.20) < 0.08, `${b.id} Floor 1 top landing height mismatch: ${s.position.y}`)

  // Walk through Corridor Doorway into Corridor, then Unit 101 Entry Door
  walkToward(s, bx + 2.55, wz(-3.2), 400)
  walkToward(s, bx + 2.55, wz(0.0), 400)
  assert(
    resolveZoneLabel(s.position.x, s.position.y, s.position.z).includes('Unit 101 Living'),
    `${b.id} Expected Unit 101 Living zone, got ${resolveZoneLabel(s.position.x, s.position.y, s.position.z)}`,
  )

  // Walk through open sliding patio door onto Accessible Balcony (via clear living walkway)
  walkToward(s, bx + 1.65, wz(2.5), 400)
  walkToward(s, bx + 1.8, wz(5.7), 400)
  assert(Math.abs(s.position.y - 3.20) < 0.08, `${b.id} Balcony height mismatch: ${s.position.y}`)
  assert(
    resolveZoneLabel(s.position.x, s.position.y, s.position.z).includes('Balcony'),
    `${b.id} Expected Balcony zone, got ${resolveZoneLabel(s.position.x, s.position.y, s.position.z)}`,
  )

  // Verify balcony glass railing stops player from walking off the edge
  walkToward(s, bx + 1.8, wz(8.5), 250)
  const localZ = (s.position.z - bz) * f
  assert(localZ < 6.1, `${b.id} Player walked past balcony railing! localZ=${localZ}`)
}
console.log('PASS 5: Full multi-storey interior walkthrough (Lobby -> Stairs -> Unit 101 -> Balcony + railing) verified on both explorable buildings')
