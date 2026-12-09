import { BlockModelAssets, BlockRepresentation, ProjectConfig } from '../config/schema'
import {
  BoxCollider3D,
  StairRamp,
  WalkSurface,
  WorldPhysicsData,
  createColliderGrid,
} from './physics'

export type Vec2 = [number, number]
export type Vec3 = [number, number, number]

export interface BuildingSpec {
  id: string
  blockNumber: string
  name: string
  subtitle: string
  position: Vec3
  rotation: number
  width: number
  depth: number
  floors: number
  floorHeight: number
  facadeColor: string
  accentColor: string
  trimColor: string
  warmLitSeed: number
  facing: 1 | -1 // 1 = faces +Z (courtyard), -1 = faces -Z (courtyard)
  hasExplorableInterior: boolean
  modelUrl?: string
  modelAssets?: BlockModelAssets
  representation: BlockRepresentation
  architecturalApproval: boolean
}

export interface ParkingBaySpec {
  id: string
  position: Vec3
  rotationY: number
  occupied: boolean
  carColor?: string
  carVariant?: 'sedan' | 'suv' | 'compact'
}

export interface VehicleRoute {
  id: string
  waypoints: Vec3[]
  closed: boolean
}

export interface PedestrianRoute {
  id: string
  waypoints: Vec3[]
  closed: boolean
}

export interface TreeSpec {
  position: Vec3
  scale: number
  kind: 'broadleaf' | 'palm' | 'cypress'
  rotationY: number
}

export interface StreetLightSpec {
  position: Vec3
  rotationY: number
  kind: 'road' | 'bollard'
}

export interface GardenBedSpec {
  id: string
  position: Vec3
  size: [number, number]
  shrubCount: number
  flowerColor: string
}

export interface BenchSpec {
  id: string
  position: Vec3
  rotationY: number
}

export interface WasteBinSpec {
  id: string
  position: Vec3
  rotationY: number
}

export interface EstateBounds {
  minX: number
  maxX: number
  minZ: number
  maxZ: number
  walkMinX: number
  walkMaxX: number
  walkMinZ: number
  walkMaxZ: number
}

export interface EstateLayoutData {
  projectId: string
  projectName: string
  bounds: EstateBounds
  hasGatehouse: boolean
  hasCentralCourtyard: boolean
  buildings: BuildingSpec[]
  parkingBays: ParkingBaySpec[]
  gardenBeds: GardenBedSpec[]
  benches: BenchSpec[]
  wasteBins: WasteBinSpec[]
  trees: TreeSpec[]
  streetlights: StreetLightSpec[]
  vehicleRoutes: VehicleRoute[]
  pedestrianRoutes: PedestrianRoute[]
  aerialViewpoint: {
    position: Vec3
    target: Vec3
  }
}

function deriveBoundsFromBuildings(buildings: BuildingSpec[]): EstateBounds {
  let minX = -30
  let maxX = 30
  let minZ = -24
  let maxZ = 24

  for (const b of buildings) {
    const halfW = b.width / 2 + 12
    const halfD = b.depth / 2 + 16
    minX = Math.min(minX, b.position[0] - halfW)
    maxX = Math.max(maxX, b.position[0] + halfW)
    minZ = Math.min(minZ, b.position[2] - halfD)
    maxZ = Math.max(maxZ, b.position[2] + halfD)
  }

  return {
    minX,
    maxX,
    minZ,
    maxZ,
    walkMinX: minX - 8,
    walkMaxX: maxX + 8,
    walkMinZ: minZ - 10,
    walkMaxZ: maxZ + 6,
  }
}

function generatePerimeterTrees(bounds: EstateBounds): TreeSpec[] {
  const trees: TreeSpec[] = []
  const kinds: TreeSpec['kind'][] = ['broadleaf', 'palm', 'cypress']
  let idx = 0

  for (let x = bounds.minX + 6; x <= bounds.maxX - 6; x += 14) {
    if (Math.abs(x) < 7) continue
    trees.push({
      position: [x, 0, bounds.minZ - 3.5],
      scale: 1.05 + (idx % 3) * 0.12,
      kind: kinds[idx % kinds.length],
      rotationY: idx * 0.8,
    })
    trees.push({
      position: [x, 0, bounds.maxZ + 2.5],
      scale: 1.0 + ((idx + 1) % 3) * 0.12,
      kind: kinds[(idx + 1) % kinds.length],
      rotationY: idx * 1.1,
    })
    idx++
  }

  for (let z = bounds.minZ + 8; z <= bounds.maxZ - 8; z += 14) {
    trees.push({
      position: [bounds.minX + 3, 0, z],
      scale: 1.0,
      kind: 'cypress',
      rotationY: idx * 0.6,
    })
    trees.push({
      position: [bounds.maxX - 3, 0, z],
      scale: 1.0,
      kind: 'cypress',
      rotationY: idx * 0.9,
    })
    idx++
  }

  return trees
}

function generateDefaultLights(bounds: EstateBounds): StreetLightSpec[] {
  const lights: StreetLightSpec[] = []
  for (let x = bounds.minX + 12; x <= bounds.maxX - 12; x += 16) {
    lights.push({ position: [x, 0, bounds.minZ + 6], rotationY: Math.PI, kind: 'road' })
    lights.push({ position: [x, 0, bounds.maxZ - 6], rotationY: 0, kind: 'road' })
  }
  return lights
}

/**
 * Generates the runtime estate layout from a validated ProjectConfig.
 */
export function buildEstateLayout(project: ProjectConfig): EstateLayoutData {
  const buildings: BuildingSpec[] = project.blocks.map((b, idx) => {
    const cos = Math.cos(b.rotation)
    const facing: 1 | -1 = cos >= 0 ? 1 : -1
    return {
      id: b.id,
      blockNumber: b.number,
      name: b.name,
      subtitle: b.subtitle,
      position: b.position,
      rotation: b.rotation,
      width: b.size.width,
      depth: b.size.depth,
      floors: b.floors,
      floorHeight: b.size.floorHeight,
      facadeColor: b.facadeColor,
      accentColor: b.accentColor,
      trimColor: b.trimColor,
      warmLitSeed: b.warmLitSeed ?? idx + 1,
      facing,
      hasExplorableInterior: b.hasExplorableInterior,
      modelUrl: b.modelUrl,
      modelAssets: b.modelAssets,
      representation: b.representation,
      architecturalApproval: b.architecturalApproval,
    }
  })

  const site = project.site
  const bounds = site?.bounds ?? deriveBoundsFromBuildings(buildings)
  const hasGatehouse = site?.hasGatehouse ?? true
  const hasCentralCourtyard = site?.hasCentralCourtyard ?? false

  const defaultWalkZ = (bounds.minZ + bounds.maxZ) * 0.5
  const pedestrianRoutes: PedestrianRoute[] = site?.pedestrianRoutes ?? [
    {
      id: 'default-promenade',
      closed: true,
      waypoints: [
        [bounds.minX + 12, 0.14, defaultWalkZ - 1],
        [bounds.maxX - 12, 0.14, defaultWalkZ - 1],
        [bounds.maxX - 12, 0.14, defaultWalkZ + 1],
        [bounds.minX + 12, 0.14, defaultWalkZ + 1],
      ],
    },
  ]

  const vehicleRoutes: VehicleRoute[] = site?.vehicleRoutes ?? []

  return {
    projectId: project.id,
    projectName: project.name,
    bounds,
    hasGatehouse,
    hasCentralCourtyard,
    buildings,
    parkingBays: site?.parkingBays ?? [],
    gardenBeds: site?.gardenBeds ?? [],
    benches: site?.benches ?? [],
    wasteBins: site?.wasteBins ?? [],
    trees: site?.trees ?? generatePerimeterTrees(bounds),
    streetlights: site?.streetlights ?? generateDefaultLights(bounds),
    vehicleRoutes,
    pedestrianRoutes,
    aerialViewpoint: site?.aerialViewpoint ?? {
      position: [
        Math.max(46, bounds.maxX * 1.25),
        Math.max(32, buildings.reduce((m, b) => Math.max(m, b.floors * b.floorHeight), 18) * 1.9),
        Math.max(48, bounds.maxZ * 1.65),
      ],
      target: [0, 8, (bounds.minZ + bounds.maxZ) * 0.05],
    },
  }
}

function localBoxToWorld(
  id: string,
  bx: number,
  bz: number,
  facing: 1 | -1,
  lx0: number,
  lx1: number,
  minY: number,
  maxY: number,
  lz0: number,
  lz1: number,
  category: BoxCollider3D['category'] = 'interior',
): BoxCollider3D {
  const wz0 = bz + facing * lz0
  const wz1 = bz + facing * lz1
  return {
    id,
    minX: bx + Math.min(lx0, lx1),
    maxX: bx + Math.max(lx0, lx1),
    minY,
    maxY,
    minZ: Math.min(wz0, wz1),
    maxZ: Math.max(wz0, wz1),
    category,
  }
}

function localSurfaceToWorld(
  id: string,
  bx: number,
  bz: number,
  facing: 1 | -1,
  lx0: number,
  lx1: number,
  lz0: number,
  lz1: number,
  y: number,
): WalkSurface {
  const wz0 = bz + facing * lz0
  const wz1 = bz + facing * lz1
  return {
    id,
    minX: bx + Math.min(lx0, lx1),
    maxX: bx + Math.max(lx0, lx1),
    minZ: Math.min(wz0, wz1),
    maxZ: Math.max(wz0, wz1),
    y,
  }
}

function localRampToWorld(
  id: string,
  bx: number,
  bz: number,
  facing: 1 | -1,
  lx0: number,
  lx1: number,
  lzStart: number,
  lzEnd: number,
  startY: number,
  endY: number,
): StairRamp {
  const wzStart = bz + facing * lzStart
  const wzEnd = bz + facing * lzEnd
  return {
    id,
    minX: bx + Math.min(lx0, lx1),
    maxX: bx + Math.max(lx0, lx1),
    minZ: Math.min(wzStart, wzEnd),
    maxZ: Math.max(wzStart, wzEnd),
    axis: 'z',
    startCoord: wzStart,
    endCoord: wzEnd,
    startY,
    endY,
  }
}

/**
 * Generates the complete 3D collision & walkable-surface world dataset from layout.
 */
export function buildWorldPhysicsData(layout: EstateLayoutData): WorldPhysicsData {
  const colliders: BoxCollider3D[] = []
  const surfaces: WalkSurface[] = []
  const ramps: StairRamp[] = []
  const { bounds } = layout

  if (layout.hasCentralCourtyard) {
    surfaces.push(
      { id: 'sw-north', minX: -40.4, maxX: 40.4, minZ: -20.4, maxZ: -18.2, y: 0.14 },
      { id: 'sw-south', minX: -40.4, maxX: 40.4, minZ: 26.2, maxZ: 28.4, y: 0.14 },
      { id: 'sw-west', minX: -40.4, maxX: -38.2, minZ: -20.4, maxZ: 28.4, y: 0.14 },
      { id: 'sw-east', minX: 38.2, maxX: 40.4, minZ: -20.4, maxZ: 28.4, y: 0.14 },
      { id: 'promenade-ew', minX: -38.2, maxX: 38.2, minZ: 2.2, maxZ: 5.8, y: 0.14 },
      { id: 'plaza-pad', minX: -5.4, maxX: 5.4, minZ: -1.4, maxZ: 9.4, y: 0.15 },
      { id: 'cross-w', minX: -13.7, maxX: -11.3, minZ: -19.0, maxZ: 27.0, y: 0.13 },
      { id: 'cross-c', minX: -1.2, maxX: 1.2, minZ: -19.0, maxZ: 27.0, y: 0.13 },
      { id: 'cross-e', minX: 11.3, maxX: 13.7, minZ: -19.0, maxZ: 27.0, y: 0.13 },
    )
  }

  layout.buildings.forEach((b) => {
      const [bx, , bz] = b.position
      const f = b.facing
      const totalH = b.floors * b.floorHeight

      // Courtyard entry apron in front of every block
      surfaces.push(localSurfaceToWorld(`${b.id}-apron`, bx, bz, f, -3.2, 3.2, 5.15, 9.5, 0.13))

      if (!b.hasExplorableInterior) {
        colliders.push({
          id: b.id,
          minX: bx - b.width / 2 - 0.05,
          maxX: bx + b.width / 2 + 0.05,
          minY: 0,
          maxY: totalH,
          minZ: bz - b.depth / 2 - 0.05,
          maxZ: bz + b.depth / 2 + 0.05,
          category: 'building',
        })
        return
      }

      // Explorable Interior: Ground Lobby + Stairwell + Floor 1 Corridor + Unit 101 + Balcony
      surfaces.push(
        localSurfaceToWorld(`${b.id}-step`, bx, bz, f, -2.2, 2.2, 5.15, 5.55, 0.18),
        localSurfaceToWorld(`${b.id}-gnd-floor`, bx, bz, f, -7.85, 7.85, -4.85, 5.15, 0.22),
        localSurfaceToWorld(`${b.id}-half-land`, bx, bz, f, 4.65, 7.85, 2.6, 4.85, 1.71),
        localSurfaceToWorld(`${b.id}-f1-top-land`, bx, bz, f, 4.65, 7.85, -4.85, -1.2, 3.2),
        localSurfaceToWorld(`${b.id}-f1-slab`, bx, bz, f, -7.85, 4.65, -4.85, 4.85, 3.2),
        localSurfaceToWorld(`${b.id}-balcony`, bx, bz, f, -0.1, 3.7, 4.85, 6.42, 3.2),
      )

      ramps.push(
        localRampToWorld(`${b.id}-stair1`, bx, bz, f, 4.65, 6.15, -1.2, 2.6, 0.22, 1.71),
        localRampToWorld(`${b.id}-stair2`, bx, bz, f, 6.35, 7.85, 2.6, -1.2, 1.71, 3.2),
      )

      // Upper storeys are deliberately presented as concept circulation floors.
      // Their room partitions remain subject to approved, dimensioned architectural plans.
      for (let floor = 2; floor <= b.floors - 1; floor++) {
        const floorY = 3.2 + (floor - 1) * b.floorHeight
        const lowerY = floorY - b.floorHeight
        const midY = (lowerY + floorY) / 2
        surfaces.push(
          localSurfaceToWorld(`${b.id}-floor-${floor}`, bx, bz, f, -7.85, 4.65, -4.85, 4.85, floorY),
          localSurfaceToWorld(`${b.id}-landing-${floor}`, bx, bz, f, 4.65, 7.85, -4.85, -1.2, floorY),
          localSurfaceToWorld(`${b.id}-stair-mid-${floor}`, bx, bz, f, 4.65, 7.85, 2.6, 4.85, midY),
        )
        ramps.push(
          localRampToWorld(`${b.id}-stair-${floor}-a`, bx, bz, f, 4.65, 6.15, -1.2, 2.6, lowerY, midY),
          localRampToWorld(`${b.id}-stair-${floor}-b`, bx, bz, f, 6.35, 7.85, 2.6, -1.2, midY, floorY),
        )
        colliders.push(
          localBoxToWorld(`${b.id}-floor-${floor}-main-slab`, bx, bz, f, -8.25, 4.65, floorY - 0.22, floorY, -4.85, 4.85, 'interior'),
          localBoxToWorld(`${b.id}-floor-${floor}-landing-slab`, bx, bz, f, 4.65, 8.25, floorY - 0.22, floorY, -4.85, -1.2, 'interior'),
          localBoxToWorld(`${b.id}-floor-${floor}-stair-mid-slab`, bx, bz, f, 4.65, 8.25, midY - 0.22, midY, 2.6, 4.85, 'interior'),
          localBoxToWorld(`${b.id}-floor-${floor}-front`, bx, bz, f, -8.25, 8.25, floorY, floorY + 2.7, 4.85, 5.2, 'building'),
          localBoxToWorld(`${b.id}-floor-${floor}-back`, bx, bz, f, -8.25, 8.25, floorY, floorY + 2.7, -5.2, -4.85, 'building'),
          localBoxToWorld(`${b.id}-floor-${floor}-west`, bx, bz, f, -8.25, -7.85, floorY, floorY + 2.7, -5.2, 5.2, 'building'),
          localBoxToWorld(`${b.id}-floor-${floor}-east`, bx, bz, f, 7.85, 8.25, floorY, floorY + 2.7, -5.2, 5.2, 'building'),
          localBoxToWorld(`${b.id}-floor-${floor}-stair-wall`, bx, bz, f, 4.45, 4.65, floorY, floorY + 2.7, -1.4, 4.85, 'interior'),
          localBoxToWorld(`${b.id}-floor-${floor}-stair-spine`, bx, bz, f, 6.14, 6.36, floorY, floorY + 2.7, -1.2, 2.6, 'interior'),
        )
      }

      colliders.push(
        localBoxToWorld(`${b.id}-gf-front-l`, bx, bz, f, -8.25, -1.45, 0, 3.2, 4.85, 5.2, 'building'),
        localBoxToWorld(`${b.id}-gf-front-r`, bx, bz, f, 1.45, 8.25, 0, 3.2, 4.85, 5.2, 'building'),
        localBoxToWorld(`${b.id}-gf-front-head`, bx, bz, f, -1.45, 1.45, 2.65, 3.2, 4.85, 5.2, 'building'),
        localBoxToWorld(`${b.id}-gf-back`, bx, bz, f, -8.25, 8.25, 0, 3.2, -5.2, -4.85, 'building'),
        localBoxToWorld(`${b.id}-gf-west`, bx, bz, f, -8.25, -7.85, 0, 3.2, -5.2, 5.2, 'building'),
        localBoxToWorld(`${b.id}-gf-east`, bx, bz, f, 7.85, 8.25, 0, 3.2, -5.2, 5.2, 'building'),
        localBoxToWorld(`${b.id}-canopy-col-l`, bx, bz, f, -2.55, -2.25, 0, 3.1, 6.55, 6.85, 'building'),
        localBoxToWorld(`${b.id}-canopy-col-r`, bx, bz, f, 2.25, 2.55, 0, 3.1, 6.55, 6.85, 'building'),
        localBoxToWorld(`${b.id}-gf-stair-wall-f`, bx, bz, f, 4.45, 4.65, 0.22, 3.2, -1.4, 4.85, 'interior'),
        localBoxToWorld(`${b.id}-gf-stair-wall-b`, bx, bz, f, 4.45, 4.65, 0.22, 3.2, -4.85, -4.1, 'interior'),
        localBoxToWorld(`${b.id}-gf-reception`, bx, bz, f, -5.65, -3.25, 0.22, 1.35, 0.44, 1.31, 'interior'),
        localBoxToWorld(`${b.id}-gf-lounge`, bx, bz, f, 2.675, 3.725, 0.22, 1.0, 0.7, 2.9, 'interior'),
        localBoxToWorld(`${b.id}-gf-lift-core`, bx, bz, f, -6.9, -3.4, 0.22, 3.2, -4.85, -3.4, 'interior'),
        localBoxToWorld(`${b.id}-stair-spine`, bx, bz, f, 6.14, 6.36, 0.22, 3.2, -1.2, 2.6, 'interior'),
        localBoxToWorld(`${b.id}-slab-main`, bx, bz, f, -8.25, 4.65, 2.98, 3.2, -4.85, 4.85, 'interior'),
        localBoxToWorld(`${b.id}-slab-land`, bx, bz, f, 4.65, 8.25, 2.98, 3.2, -4.85, -1.2, 'interior'),
        localBoxToWorld(`${b.id}-f1-front-l`, bx, bz, f, -8.25, 0.4, 3.2, 6.05, 4.85, 5.2, 'building'),
        localBoxToWorld(`${b.id}-f1-front-r`, bx, bz, f, 3.2, 8.25, 3.2, 6.05, 4.85, 5.2, 'building'),
        localBoxToWorld(`${b.id}-f1-front-head`, bx, bz, f, 0.4, 3.2, 5.55, 6.05, 4.85, 5.2, 'building'),
        localBoxToWorld(`${b.id}-f1-back`, bx, bz, f, -8.25, 8.25, 3.2, 6.05, -5.2, -4.85, 'building'),
        localBoxToWorld(`${b.id}-f1-west`, bx, bz, f, -8.25, -7.85, 3.2, 6.05, -5.2, 5.2, 'building'),
        localBoxToWorld(`${b.id}-f1-east`, bx, bz, f, 7.85, 8.25, 3.2, 6.05, -5.2, 5.2, 'building'),
        localBoxToWorld(`${b.id}-bal-rail-f`, bx, bz, f, -0.18, 3.78, 3.2, 4.35, 6.32, 6.48, 'interior'),
        localBoxToWorld(`${b.id}-bal-rail-l`, bx, bz, f, -0.22, -0.05, 3.2, 4.35, 5.15, 6.45, 'interior'),
        localBoxToWorld(`${b.id}-bal-rail-r`, bx, bz, f, 3.65, 3.82, 3.2, 4.35, 5.15, 6.45, 'interior'),
        localBoxToWorld(`${b.id}-f1-stair-wall-f`, bx, bz, f, 4.45, 4.65, 3.2, 6.05, -1.4, 4.85, 'interior'),
        localBoxToWorld(`${b.id}-f1-stair-wall-b`, bx, bz, f, 4.45, 4.65, 3.2, 6.05, -4.85, -4.1, 'interior'),
        localBoxToWorld(`${b.id}-f1-corr-w`, bx, bz, f, -7.85, 1.85, 3.2, 6.05, -2.35, -2.15, 'interior'),
        localBoxToWorld(`${b.id}-f1-corr-e`, bx, bz, f, 3.25, 4.45, 3.2, 6.05, -2.35, -2.15, 'interior'),
        localBoxToWorld(`${b.id}-f1-unit-west`, bx, bz, f, -4.75, -4.55, 3.2, 6.05, -2.15, 4.85, 'interior'),
        localBoxToWorld(`${b.id}-f1-bed-div-1`, bx, bz, f, -0.45, -0.25, 3.2, 6.05, -2.15, -1.55, 'interior'),
        localBoxToWorld(`${b.id}-f1-bed-div-2`, bx, bz, f, -0.45, -0.25, 3.2, 6.05, -0.55, 1.05, 'interior'),
        localBoxToWorld(`${b.id}-f1-bed-div-3`, bx, bz, f, -0.45, -0.25, 3.2, 6.05, 2.15, 4.85, 'interior'),
        localBoxToWorld(`${b.id}-f1-bath-div`, bx, bz, f, -4.55, -0.45, 3.2, 6.05, 0.25, 0.45, 'interior'),
        localBoxToWorld(`${b.id}-furn-sofa`, bx, bz, f, 3.15, 4.35, 3.2, 4.1, 1.05, 3.25, 'interior'),
        localBoxToWorld(`${b.id}-furn-table`, bx, bz, f, 2.2, 2.85, 3.2, 3.7, 1.55, 2.65, 'interior'),
        localBoxToWorld(`${b.id}-furn-kitchen`, bx, bz, f, -0.2, 1.55, 3.2, 4.2, -2.15, -1.35, 'interior'),
        localBoxToWorld(`${b.id}-furn-fridge`, bx, bz, f, 1.06, 1.74, 3.2, 5.2, -2.15, -1.35, 'interior'),
        localBoxToWorld(`${b.id}-furn-dining`, bx, bz, f, -0.1, 1.05, 3.2, 4.1, 3.3, 4.4, 'interior'),
        localBoxToWorld(`${b.id}-furn-bed`, bx, bz, f, -4.45, -2.15, 3.2, 4.0, 2.25, 4.55, 'interior'),
        localBoxToWorld(`${b.id}-furn-wardrobe`, bx, bz, f, -4.58, -3.92, 3.2, 5.4, 0.55, 2.05, 'interior'),
      )
  })

  if (layout.hasGatehouse) {
    const gz = bounds.minZ + 1.5
    colliders.push(
      { id: 'gatehouse-kiosk', minX: -1.65, maxX: 1.65, minY: 0, maxY: 4.2, minZ: gz - 1.7, maxZ: gz + 1.7, category: 'building' },
      { id: 'gate-pillar-w', minX: -5.85, maxX: -4.55, minY: 0, maxY: 4.2, minZ: gz - 0.8, maxZ: gz + 0.8, category: 'wall' },
      { id: 'gate-pillar-e', minX: 4.55, maxX: 5.85, minY: 0, maxY: 4.2, minZ: gz - 0.8, maxZ: gz + 0.8, category: 'wall' },
    )
  }

  if (layout.hasCentralCourtyard) {
    ;[
      [-3.0, 1.7],
      [3.0, 1.7],
      [-3.0, 6.3],
      [3.0, 6.3],
    ].forEach(([px, pz], idx) => {
      colliders.push({
        id: `pergola-pillar-${idx}`,
        minX: px - 0.34,
        maxX: px + 0.34,
        minY: 0,
        maxY: 3.6,
        minZ: pz - 0.34,
        maxZ: pz + 0.34,
        category: 'prop',
      })
    })
  }

  layout.benches.forEach((b) => {
    colliders.push({
      id: b.id,
      minX: b.position[0] - 0.9,
      maxX: b.position[0] + 0.9,
      minY: 0,
      maxY: 1.1,
      minZ: b.position[2] - 0.45,
      maxZ: b.position[2] + 0.45,
      category: 'prop',
    })
  })

  layout.wasteBins.forEach((bin) => {
    colliders.push({
      id: bin.id,
      minX: bin.position[0] - 0.3,
      maxX: bin.position[0] + 0.3,
      minY: 0,
      maxY: 1.0,
      minZ: bin.position[2] - 0.3,
      maxZ: bin.position[2] + 0.3,
      category: 'prop',
    })
  })

  layout.trees.forEach((t, idx) => {
    colliders.push({
      id: `tree-trunk-${idx}`,
      minX: t.position[0] - 0.38,
      maxX: t.position[0] + 0.38,
      minY: 0,
      maxY: 4.5,
      minZ: t.position[2] - 0.38,
      maxZ: t.position[2] + 0.38,
      category: 'prop',
    })
  })

  // Perimeter walls (with entrance gap at X: [-4.6, 4.6] on North side when gatehouse present)
  if (layout.hasGatehouse) {
    colliders.push(
      { id: 'wall-nw', minX: bounds.minX - 0.5, maxX: -4.6, minY: 0, maxY: 2.3, minZ: bounds.minZ - 0.4, maxZ: bounds.minZ + 0.4, category: 'wall' },
      { id: 'wall-ne', minX: 4.6, maxX: bounds.maxX + 0.5, minY: 0, maxY: 2.3, minZ: bounds.minZ - 0.4, maxZ: bounds.minZ + 0.4, category: 'wall' },
    )
  } else {
    colliders.push({
      id: 'wall-n',
      minX: bounds.minX - 0.5,
      maxX: bounds.maxX + 0.5,
      minY: 0,
      maxY: 2.3,
      minZ: bounds.minZ - 0.4,
      maxZ: bounds.minZ + 0.4,
      category: 'wall',
    })
  }

  colliders.push(
    { id: 'wall-s', minX: bounds.minX - 0.5, maxX: bounds.maxX + 0.5, minY: 0, maxY: 2.3, minZ: bounds.maxZ - 0.4, maxZ: bounds.maxZ + 0.4, category: 'wall' },
    { id: 'wall-w', minX: bounds.minX - 0.4, maxX: bounds.minX + 0.4, minY: 0, maxY: 2.3, minZ: bounds.minZ - 0.4, maxZ: bounds.maxZ + 0.4, category: 'wall' },
    { id: 'wall-e', minX: bounds.maxX - 0.4, maxX: bounds.maxX + 0.4, minY: 0, maxY: 2.3, minZ: bounds.minZ - 0.4, maxZ: bounds.maxZ + 0.4, category: 'wall' },
  )

  layout.parkingBays
    .filter((p) => p.occupied)
    .forEach((p) => {
      colliders.push({
        id: p.id,
        minX: p.position[0] - 1.05,
        maxX: p.position[0] + 1.05,
        minY: 0,
        maxY: 1.65,
        minZ: p.position[2] - 2.05,
        maxZ: p.position[2] + 2.05,
        category: 'vehicle',
      })
    })

  return {
    colliders,
    colliderGrid: createColliderGrid(colliders),
    surfaces,
    ramps,
    bounds: {
      minX: bounds.walkMinX,
      maxX: bounds.walkMaxX,
      minZ: bounds.walkMinZ,
      maxZ: bounds.walkMaxZ,
    },
  }
}

/**
 * Computes a human-readable current zone label for HUD breadcrumbs.
 */
export function resolveZoneLabel(
  x: number,
  y: number,
  z: number,
  layout: EstateLayoutData,
): string {
  for (const b of layout.buildings) {
    if (!b.hasExplorableInterior) continue
    const [bx, , bz] = b.position
    const lx = x - bx
    const lz = (z - bz) * b.facing
    if (lx >= -8.1 && lx <= 8.1 && lz >= -5.1 && lz <= 6.6) {
      if (y < 1.35) {
        if (lx > 4.5 && lz > -1.3) return `${b.name} — Stairwell`
        return `${b.name} — Ground Lobby`
      }
      if (y < 2.6) return `${b.name} — Stairwell Landing`
      if (y >= 5.95) {
        const floor = Math.min(b.floors, Math.max(2, Math.floor((y - 3.2 + 0.001) / b.floorHeight) + 1))
        return lx > 4.5
          ? `${b.name} — Floor ${floor} Stairwell`
          : `${b.name} — Floor ${floor} Concept Circulation`
      }
      if (!b.subtitle.includes('Show Lobby')) return `${b.name} — Floor 1 Concept Layout`
      if (lz >= 4.85 && lz <= 6.42) return `${b.name} — Unit 101 Balcony`
      if (lx > 4.5) return `${b.name} — 1st Floor Stairwell`
      if (lz < -2.2) return `${b.name} — 1st Floor Corridor`
      if (lx < -0.35 && lz > 0.35) return `${b.name} — Unit 101 Bedroom`
      if (lx < -0.35 && lz <= 0.35) return `${b.name} — Unit 101 Bathroom`
      if (lx > 1.1 && lz < -0.6) return `${b.name} — Unit 101 Kitchenette (open plan)`
      if (lx > 1.1 && lz > 3.0) return `${b.name} — Unit 101 Dining Area (open plan)`
      if (lx > -0.35) return `${b.name} — Unit 101 Living Room`
      return `${b.name} — Unit 101 Living & Dining`
    }
  }

  if (layout.hasGatehouse && Math.abs(x) < 6 && z > layout.bounds.minZ - 2 && z < layout.bounds.minZ + 6) {
    return 'Main Entrance Gatehouse'
  }
  if (layout.hasCentralCourtyard) {
    if (Math.abs(x) < 6 && z >= -1.5 && z <= 9.5) return 'Central Courtyard Plaza'
    if (z >= 1.5 && z <= 6.5 && Math.abs(x) <= 38.5) return 'Central Courtyard Promenade'
  }
  if (z < layout.bounds.minZ) return 'North Public Boulevard'
  if (z < layout.bounds.minZ + 8 || z > layout.bounds.maxZ - 8) return 'Resident Parking Apron'
  return `${layout.projectName} Grounds`
}
