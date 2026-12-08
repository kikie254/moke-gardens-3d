import { BoxCollider3D, StairRamp, WalkSurface, WorldPhysicsData } from './physics'

export type Vec2 = [number, number]
export type Vec3 = [number, number, number]

export interface BuildingSpec {
  id: string
  blockNumber: string
  name: string
  subtitle: string
  position: Vec3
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

// Estate masterplan bounds
export const ESTATE_BOUNDS = {
  minX: -53.5,
  maxX: 53.5,
  minZ: -33.5,
  maxZ: 42.0,
  walkMinX: -62,
  walkMaxX: 62,
  walkMinZ: -44,
  walkMaxZ: 48,
}

// Six 7-8 storey apartment blocks arranged around a central landscaped courtyard
export const BUILDINGS: BuildingSpec[] = [
  {
    id: 'block-a1',
    blockNumber: '01',
    name: 'Acacia Court',
    subtitle: '2 & 3 Bedroom Residences',
    position: [-25, 0, -9],
    width: 16,
    depth: 10,
    floors: 7,
    floorHeight: 2.85,
    facadeColor: '#e7dfd2',
    accentColor: '#c99e75',
    trimColor: '#3c4952',
    warmLitSeed: 1,
    facing: 1,
    hasExplorableInterior: false,
  },
  {
    id: 'block-a2',
    blockNumber: '02',
    name: 'Jacaranda Residence',
    subtitle: 'Show Lobby · Unit 101',
    position: [0, 0, -9],
    width: 16,
    depth: 10,
    floors: 8,
    floorHeight: 2.85,
    facadeColor: '#efeae0',
    accentColor: '#b9885c',
    trimColor: '#344149',
    warmLitSeed: 2,
    facing: 1,
    hasExplorableInterior: true,
  },
  {
    id: 'block-a3',
    blockNumber: '03',
    name: 'Cedar Heights',
    subtitle: 'Garden & Courtyard Suites',
    position: [25, 0, -9],
    width: 16,
    depth: 10,
    floors: 7,
    floorHeight: 2.85,
    facadeColor: '#e4ddd0',
    accentColor: '#8d9b87',
    trimColor: '#3a464e',
    warmLitSeed: 3,
    facing: 1,
    hasExplorableInterior: false,
  },
  {
    id: 'block-b1',
    blockNumber: '04',
    name: 'Olive Terrace',
    subtitle: 'Duplex & Terrace Homes',
    position: [-25, 0, 17],
    width: 16,
    depth: 10,
    floors: 8,
    floorHeight: 2.85,
    facadeColor: '#eae3d6',
    accentColor: '#c3956a',
    trimColor: '#37444c',
    warmLitSeed: 4,
    facing: -1,
    hasExplorableInterior: false,
  },
  {
    id: 'block-b2',
    blockNumber: '05',
    name: 'Moke Pavilion',
    subtitle: 'Show Lobby · Unit 101',
    position: [0, 0, 17],
    width: 16,
    depth: 10,
    floors: 7,
    floorHeight: 2.85,
    facadeColor: '#f0ebe2',
    accentColor: '#9c8369',
    trimColor: '#344048',
    warmLitSeed: 5,
    facing: -1,
    hasExplorableInterior: true,
  },
  {
    id: 'block-b3',
    blockNumber: '06',
    name: 'Savanna View',
    subtitle: 'Executive Penthouses',
    position: [25, 0, 17],
    width: 16,
    depth: 10,
    floors: 8,
    floorHeight: 2.85,
    facadeColor: '#e5ddd0',
    accentColor: '#b78962',
    trimColor: '#3b4851',
    warmLitSeed: 6,
    facing: -1,
    hasExplorableInterior: false,
  },
]

// Parking bays along outer side of North & South internal drives
const CAR_COLORS = ['#d3d5d0', '#31495b', '#9e382e', '#c9a646', '#286b5c', '#586168', '#ece8df', '#3b3f45']
const CAR_VARIANTS: Array<'sedan' | 'suv' | 'compact'> = ['sedan', 'suv', 'compact']

export const PARKING_BAYS: ParkingBaySpec[] = [
  ...[-36, -32.6, -29.2, -25.8, -22.4, -19, -15.6, -12.2].map((x, idx) => ({
    id: `park-nw-${idx}`,
    position: [x, 0.04, -29.8] as Vec3,
    rotationY: Math.PI / 2,
    occupied: idx % 3 !== 1,
    carColor: CAR_COLORS[idx % CAR_COLORS.length],
    carVariant: CAR_VARIANTS[idx % CAR_VARIANTS.length],
  })),
  ...[12.2, 15.6, 19, 22.4, 25.8, 29.2, 32.6, 36].map((x, idx) => ({
    id: `park-ne-${idx}`,
    position: [x, 0.04, -29.8] as Vec3,
    rotationY: Math.PI / 2,
    occupied: idx % 2 === 0,
    carColor: CAR_COLORS[(idx + 3) % CAR_COLORS.length],
    carVariant: CAR_VARIANTS[(idx + 1) % CAR_VARIANTS.length],
  })),
  ...[-34, -30.6, -27.2, -23.8, -14, -10.6, -7.2, 7.2, 10.6, 14, 23.8, 27.2, 30.6, 34].map((x, idx) => ({
    id: `park-s-${idx}`,
    position: [x, 0.04, 37.8] as Vec3,
    rotationY: -Math.PI / 2,
    occupied: idx % 3 !== 2,
    carColor: CAR_COLORS[(idx + 5) % CAR_COLORS.length],
    carVariant: CAR_VARIANTS[(idx + 2) % CAR_VARIANTS.length],
  })),
]

export const GARDEN_BEDS: GardenBedSpec[] = [
  { id: 'bed-c1', position: [-19, 0, 1.0], size: [10.5, 1.4], shrubCount: 8, flowerColor: '#d96b43' },
  { id: 'bed-c2', position: [19, 0, 1.0], size: [10.5, 1.4], shrubCount: 8, flowerColor: '#8d6eb8' },
  { id: 'bed-c3', position: [-19, 0, 7.0], size: [10.5, 1.4], shrubCount: 8, flowerColor: '#d6a33c' },
  { id: 'bed-c4', position: [19, 0, 7.0], size: [10.5, 1.4], shrubCount: 8, flowerColor: '#c9576b' },
  { id: 'bed-entry-w', position: [-8.5, 0, -31.5], size: [4.2, 1.6], shrubCount: 5, flowerColor: '#d96b43' },
  { id: 'bed-entry-e', position: [8.5, 0, -31.5], size: [4.2, 1.6], shrubCount: 5, flowerColor: '#8d6eb8' },
]

export const OUTDOOR_BENCHES: BenchSpec[] = [
  { id: 'bench-perg-n', position: [0, 0.14, 1.9], rotationY: Math.PI },
  { id: 'bench-perg-s', position: [0, 0.14, 6.1], rotationY: 0 },
  { id: 'bench-prom-w', position: [-21.5, 0.14, 2.35], rotationY: 0 },
  { id: 'bench-prom-e', position: [21.5, 0.14, 5.65], rotationY: Math.PI },
  { id: 'bench-plaza-nw', position: [-7.2, 0.14, 1.9], rotationY: 0.45 },
  { id: 'bench-plaza-se', position: [7.2, 0.14, 6.1], rotationY: -2.65 },
]

export const WASTE_BINS: WasteBinSpec[] = [
  { id: 'bin-1', position: [-5.6, 0.14, 2.1], rotationY: 0 },
  { id: 'bin-2', position: [5.6, 0.14, 5.9], rotationY: Math.PI },
  { id: 'bin-3', position: [-24.2, 0.14, 2.2], rotationY: 0 },
  { id: 'bin-4', position: [24.2, 0.14, 5.8], rotationY: Math.PI },
  { id: 'bin-5', position: [-14.2, 0.14, -18.3], rotationY: 0 },
  { id: 'bin-6', position: [14.2, 0.14, 26.3], rotationY: Math.PI },
]

// Trees & palms carefully placed clear of roads, sidewalks, and buildings
export const TREES: TreeSpec[] = [
  ...[-33, -18, -7.8, 7.8, 18, 33].map((x, i) => ({
    position: [x, 0, 0.2] as Vec3,
    scale: 0.92 + (i % 3) * 0.14,
    kind: (i % 2 === 0 ? 'palm' : 'broadleaf') as TreeSpec['kind'],
    rotationY: i * 1.1,
  })),
  ...[-33, -18, -7.8, 7.8, 18, 33].map((x, i) => ({
    position: [x, 0, 7.8] as Vec3,
    scale: 0.95 + ((i + 1) % 3) * 0.14,
    kind: (i % 2 === 1 ? 'palm' : 'broadleaf') as TreeSpec['kind'],
    rotationY: i * 1.7 + 0.5,
  })),
  ...[-12.5, 12.5].flatMap((x, i) => [
    { position: [x - 2.1, 0, -13.5] as Vec3, scale: 0.85, kind: 'cypress' as const, rotationY: i * 0.9 },
    { position: [x + 2.1, 0, -4.5] as Vec3, scale: 0.95, kind: 'broadleaf' as const, rotationY: i * 1.3 },
    { position: [x - 2.1, 0, 12.5] as Vec3, scale: 0.95, kind: 'broadleaf' as const, rotationY: i * 1.5 },
    { position: [x + 2.1, 0, 21.5] as Vec3, scale: 0.85, kind: 'cypress' as const, rotationY: i * 0.7 },
  ]),
  ...[-14, -5, 4, 13, 22].flatMap((z, i) => [
    { position: [-36.2, 0, z] as Vec3, scale: 1.05 + (i % 2) * 0.15, kind: (i % 2 === 0 ? 'broadleaf' : 'palm') as TreeSpec['kind'], rotationY: i * 1.2 },
    { position: [36.2, 0, z] as Vec3, scale: 1.05 + ((i + 1) % 2) * 0.15, kind: (i % 2 === 1 ? 'broadleaf' : 'palm') as TreeSpec['kind'], rotationY: i * 1.4 },
  ]),
  ...[-64, -52, -40, -28, -16, 16, 28, 40, 52, 64].map((x, i) => ({
    position: [x, 0, -47.2] as Vec3,
    scale: 1.15 + (i % 3) * 0.12,
    kind: (i % 3 === 0 ? 'palm' : 'broadleaf') as TreeSpec['kind'],
    rotationY: i * 0.8,
  })),
  ...[-50, -35, -20, 20, 35, 50].map((x, i) => ({
    position: [x, 0, 44.5] as Vec3,
    scale: 1.1 + (i % 2) * 0.15,
    kind: 'broadleaf' as const,
    rotationY: i * 1.1,
  })),
  ...[-22, -8, 6, 20, 34].flatMap((z, i) => [
    { position: [-50.8, 0, z] as Vec3, scale: 1.0, kind: 'cypress' as const, rotationY: i * 0.6 },
    { position: [50.8, 0, z] as Vec3, scale: 1.0, kind: 'cypress' as const, rotationY: i * 0.9 },
  ]),
]

export const STREETLIGHTS: StreetLightSpec[] = [
  ...[-36, -20, -6, 6, 20, 36].map((x) => ({
    position: [x, 0, -19.5] as Vec3,
    rotationY: Math.PI,
    kind: 'road' as const,
  })),
  ...[-36, -20, -6, 6, 20, 36].map((x) => ({
    position: [x, 0, 27.5] as Vec3,
    rotationY: 0,
    kind: 'road' as const,
  })),
  ...[-10, 4, 18].flatMap((z) => [
    { position: [-39.5, 0, z] as Vec3, rotationY: -Math.PI / 2, kind: 'road' as const },
    { position: [39.5, 0, z] as Vec3, rotationY: Math.PI / 2, kind: 'road' as const },
  ]),
  { position: [-5.2, 0, -35] as Vec3, rotationY: Math.PI / 2, kind: 'road' },
  { position: [5.2, 0, -35] as Vec3, rotationY: -Math.PI / 2, kind: 'road' },
  { position: [-28, 0, -45.2] as Vec3, rotationY: 0, kind: 'road' },
  { position: [28, 0, -45.2] as Vec3, rotationY: 0, kind: 'road' },
  ...[-30, -16, -5, 5, 16, 30].flatMap((x) => [
    { position: [x, 0.14, 1.9] as Vec3, rotationY: 0, kind: 'bollard' as const },
    { position: [x, 0.14, 6.1] as Vec3, rotationY: Math.PI, kind: 'bollard' as const },
  ]),
]

export const VEHICLE_ROUTES: VehicleRoute[] = [
  {
    id: 'inner-loop-cw',
    closed: true,
    waypoints: [
      [-42.2, 0.05, -22.2],
      [42.2, 0.05, -22.2],
      [42.2, 0.05, 30.2],
      [-42.2, 0.05, 30.2],
    ],
  },
  {
    id: 'inner-loop-ccw',
    closed: true,
    waypoints: [
      [-45.8, 0.05, 33.8],
      [45.8, 0.05, 33.8],
      [45.8, 0.05, -25.8],
      [-45.8, 0.05, -25.8],
    ],
  },
  {
    id: 'avenue-eastbound',
    closed: true,
    waypoints: [
      [-105, 0.05, -38.0],
      [105, 0.05, -38.0],
    ],
  },
  {
    id: 'avenue-westbound',
    closed: true,
    waypoints: [
      [105, 0.05, -42.0],
      [-105, 0.05, -42.0],
    ],
  },
]

export const PEDESTRIAN_ROUTES: PedestrianRoute[] = [
  {
    id: 'courtyard-ew',
    closed: true,
    waypoints: [
      [-37.5, 0.14, 3.2],
      [37.5, 0.14, 3.2],
      [37.5, 0.14, 4.8],
      [-37.5, 0.14, 4.8],
    ],
  },
  {
    id: 'sidewalk-loop',
    closed: true,
    waypoints: [
      [-38.7, 0.14, -18.7],
      [38.7, 0.14, -18.7],
      [38.7, 0.14, 26.7],
      [-38.7, 0.14, 26.7],
    ],
  },
  {
    id: 'cross-west',
    closed: true,
    waypoints: [
      [-12.5, 0.14, -18.8],
      [-12.5, 0.14, 26.8],
      [-11.7, 0.14, 26.8],
      [-11.7, 0.14, -18.8],
    ],
  },
  {
    id: 'cross-east',
    closed: true,
    waypoints: [
      [12.5, 0.14, 26.8],
      [12.5, 0.14, -18.8],
      [11.7, 0.14, -18.8],
      [11.7, 0.14, 26.8],
    ],
  },
]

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
 * Generates the complete 3D collision & walkable-surface world dataset.
 */
export function buildWorldPhysicsData(buildingsVisible: boolean): WorldPhysicsData {
  const colliders: BoxCollider3D[] = []
  const surfaces: WalkSurface[] = []
  const ramps: StairRamp[] = []

  // Raised perimeter sidewalks & courtyard stone walkways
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

  if (buildingsVisible) {
    BUILDINGS.forEach((b) => {
      const [bx, , bz] = b.position
      const f = b.facing
      const totalH = b.floors * b.floorHeight

      // Courtyard entry apron in front of every block
      surfaces.push(localSurfaceToWorld(`${b.id}-apron`, bx, bz, f, -3.2, 3.2, 5.15, 9.5, 0.13))

      if (!b.hasExplorableInterior) {
        // Solid residential block (clearly marked Resident Access Only)
        colliders.push({
          id: b.id,
          minX: bx - b.width / 2 - 0.55,
          maxX: bx + b.width / 2 + 0.55,
          minY: 0,
          maxY: totalH,
          minZ: bz - b.depth / 2 - 1.1,
          maxZ: bz + b.depth / 2 + 1.1,
          category: 'building',
        })
        return
      }

      // --- EXPLORABLE BUILDING: Ground Lobby + Stairwell + Floor 1 Corridor + Unit 101 + Balcony ---
      surfaces.push(
        localSurfaceToWorld(`${b.id}-step`, bx, bz, f, -2.2, 2.2, 5.15, 5.55, 0.18),
        localSurfaceToWorld(`${b.id}-gnd-floor`, bx, bz, f, -7.85, 7.85, -4.85, 5.15, 0.22),
        localSurfaceToWorld(`${b.id}-half-land`, bx, bz, f, 4.65, 7.85, 2.6, 4.85, 1.71),
        localSurfaceToWorld(`${b.id}-f1-top-land`, bx, bz, f, 4.65, 7.85, -4.85, -1.2, 3.20),
        localSurfaceToWorld(`${b.id}-f1-slab`, bx, bz, f, -7.85, 4.65, -4.85, 4.85, 3.20),
        localSurfaceToWorld(`${b.id}-balcony`, bx, bz, f, -0.1, 3.7, 5.05, 6.42, 3.20),
      )

      ramps.push(
        localRampToWorld(`${b.id}-stair1`, bx, bz, f, 4.65, 6.15, -1.2, 2.6, 0.22, 1.71),
        localRampToWorld(`${b.id}-stair2`, bx, bz, f, 6.35, 7.85, 2.6, -1.2, 1.71, 3.20),
      )

      // Ground floor exterior walls (leaving 2.9m open double doorway at lx [-1.45, 1.45])
      colliders.push(
        localBoxToWorld(`${b.id}-gf-front-l`, bx, bz, f, -8.25, -1.45, 0, 3.2, 4.85, 5.2, 'building'),
        localBoxToWorld(`${b.id}-gf-front-r`, bx, bz, f, 1.45, 8.25, 0, 3.2, 4.85, 5.2, 'building'),
        localBoxToWorld(`${b.id}-gf-front-head`, bx, bz, f, -1.45, 1.45, 2.65, 3.2, 4.85, 5.2, 'building'),
        localBoxToWorld(`${b.id}-gf-back`, bx, bz, f, -8.25, 8.25, 0, 3.2, -5.2, -4.85, 'building'),
        localBoxToWorld(`${b.id}-gf-west`, bx, bz, f, -8.25, -7.85, 0, 3.2, -5.2, 5.2, 'building'),
        localBoxToWorld(`${b.id}-gf-east`, bx, bz, f, 7.85, 8.25, 0, 3.2, -5.2, 5.2, 'building'),
        // Ground floor canopy columns
        localBoxToWorld(`${b.id}-canopy-col-l`, bx, bz, f, -2.55, -2.25, 0, 3.1, 6.55, 6.85, 'building'),
        localBoxToWorld(`${b.id}-canopy-col-r`, bx, bz, f, 2.25, 2.55, 0, 3.1, 6.55, 6.85, 'building'),
        // Ground floor lobby partitions & furniture
        localBoxToWorld(`${b.id}-gf-stair-wall-f`, bx, bz, f, 4.45, 4.65, 0.22, 3.2, -1.4, 4.85, 'interior'),
        localBoxToWorld(`${b.id}-gf-stair-wall-b`, bx, bz, f, 4.45, 4.65, 0.22, 3.2, -4.85, -4.1, 'interior'),
        localBoxToWorld(`${b.id}-gf-reception`, bx, bz, f, -5.7, -3.2, 0.22, 1.35, 0.4, 1.35, 'interior'),
        localBoxToWorld(`${b.id}-gf-lounge`, bx, bz, f, 2.2, 4.2, 0.22, 1.0, 0.5, 3.1, 'interior'),
        localBoxToWorld(`${b.id}-gf-lift-core`, bx, bz, f, -6.9, -3.4, 0.22, 3.2, -4.85, -3.4, 'interior'),
        // Stairwell center spine divider + upper floor guardrails
        localBoxToWorld(`${b.id}-stair-spine`, bx, bz, f, 6.14, 6.36, 0.22, 4.25, -1.2, 2.6, 'interior'),
        localBoxToWorld(`${b.id}-top-guardrail`, bx, bz, f, 4.65, 6.25, 3.2, 4.3, -1.26, -1.08, 'interior'),
        // Floor 1 slab ceiling blocks (leaving stairwell shaft open at lx [4.65..7.85], lz [-1.2..4.85])
        localBoxToWorld(`${b.id}-slab-main`, bx, bz, f, -8.25, 4.65, 2.98, 3.2, -4.85, 4.85, 'interior'),
        localBoxToWorld(`${b.id}-slab-land`, bx, bz, f, 4.65, 8.25, 2.98, 3.2, -4.85, -1.2, 'interior'),
        // Floor 1 outer walls (open 2.8m balcony patio door at lx [0.4..3.2])
        localBoxToWorld(`${b.id}-f1-front-l`, bx, bz, f, -8.25, 0.4, 3.2, 6.05, 4.85, 5.2, 'building'),
        localBoxToWorld(`${b.id}-f1-front-r`, bx, bz, f, 3.2, 8.25, 3.2, 6.05, 4.85, 5.2, 'building'),
        localBoxToWorld(`${b.id}-f1-front-head`, bx, bz, f, 0.4, 3.2, 5.55, 6.05, 4.85, 5.2, 'building'),
        localBoxToWorld(`${b.id}-f1-back`, bx, bz, f, -8.25, 8.25, 3.2, 6.05, -5.2, -4.85, 'building'),
        localBoxToWorld(`${b.id}-f1-west`, bx, bz, f, -8.25, -7.85, 3.2, 6.05, -5.2, 5.2, 'building'),
        localBoxToWorld(`${b.id}-f1-east`, bx, bz, f, 7.85, 8.25, 3.2, 6.05, -5.2, 5.2, 'building'),
        // Floor 1 accessible balcony railings
        localBoxToWorld(`${b.id}-bal-rail-f`, bx, bz, f, -0.18, 3.78, 3.2, 4.35, 6.32, 6.48, 'interior'),
        localBoxToWorld(`${b.id}-bal-rail-l`, bx, bz, f, -0.22, -0.05, 3.2, 4.35, 5.15, 6.45, 'interior'),
        localBoxToWorld(`${b.id}-bal-rail-r`, bx, bz, f, 3.65, 3.82, 3.2, 4.35, 5.15, 6.45, 'interior'),
        // Floor 1 interior partitions
        localBoxToWorld(`${b.id}-f1-stair-wall-f`, bx, bz, f, 4.45, 4.65, 3.2, 6.05, -1.4, 4.85, 'interior'),
        localBoxToWorld(`${b.id}-f1-stair-wall-b`, bx, bz, f, 4.45, 4.65, 3.2, 6.05, -4.85, -4.1, 'interior'),
        localBoxToWorld(`${b.id}-f1-corr-w`, bx, bz, f, -7.85, 1.85, 3.2, 6.05, -2.35, -2.15, 'interior'),
        localBoxToWorld(`${b.id}-f1-corr-e`, bx, bz, f, 3.25, 4.45, 3.2, 6.05, -2.35, -2.15, 'interior'),
        localBoxToWorld(`${b.id}-f1-unit-west`, bx, bz, f, -4.75, -4.55, 3.2, 6.05, -2.15, 4.85, 'interior'),
        localBoxToWorld(`${b.id}-f1-bed-div-1`, bx, bz, f, -0.45, -0.25, 3.2, 6.05, -2.15, -1.55, 'interior'),
        localBoxToWorld(`${b.id}-f1-bed-div-2`, bx, bz, f, -0.45, -0.25, 3.2, 6.05, -0.55, 1.05, 'interior'),
        localBoxToWorld(`${b.id}-f1-bed-div-3`, bx, bz, f, -0.45, -0.25, 3.2, 6.05, 2.15, 4.85, 'interior'),
        localBoxToWorld(`${b.id}-f1-bath-div`, bx, bz, f, -4.55, -0.45, 3.2, 6.05, 0.25, 0.45, 'interior'),
        // Unit 101 furniture colliders
        localBoxToWorld(`${b.id}-furn-sofa`, bx, bz, f, 3.15, 4.35, 3.2, 4.1, 1.05, 3.25, 'interior'),
        localBoxToWorld(`${b.id}-furn-table`, bx, bz, f, 2.2, 2.85, 3.2, 3.7, 1.55, 2.65, 'interior'),
        localBoxToWorld(`${b.id}-furn-kitchen`, bx, bz, f, -0.2, 1.55, 3.2, 4.2, -2.15, -1.2, 'interior'),
        localBoxToWorld(`${b.id}-furn-dining`, bx, bz, f, -0.1, 1.05, 3.2, 4.1, 3.3, 4.4, 'interior'),
        localBoxToWorld(`${b.id}-furn-bed`, bx, bz, f, -4.45, -2.15, 3.2, 4.0, 2.25, 4.55, 'interior'),
        localBoxToWorld(`${b.id}-furn-wardrobe`, bx, bz, f, -4.55, -3.7, 3.2, 5.4, 0.55, 2.05, 'interior'),
        // Upper floors solid volume (Floor 2 to Roof)
        localBoxToWorld(`${b.id}-upper`, bx, bz, f, -8.35, 8.35, 5.95, totalH + 0.8, -5.3, 5.3, 'building'),
      )
    })
  }

  // Gatehouse security kiosk & side entrance stone pillars
  colliders.push(
    { id: 'gatehouse-kiosk', minX: -1.65, maxX: 1.65, minY: 0, maxY: 4.2, minZ: -33.7, maxZ: -30.3, category: 'building' },
    { id: 'gate-pillar-w', minX: -5.85, maxX: -4.55, minY: 0, maxY: 4.2, minZ: -32.8, maxZ: -31.2, category: 'wall' },
    { id: 'gate-pillar-e', minX: 4.55, maxX: 5.85, minY: 0, maxY: 4.2, minZ: -32.8, maxZ: -31.2, category: 'wall' },
  )

  // Courtyard central pergola 4 corner pillars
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

  // Outdoor benches & waste bins
  OUTDOOR_BENCHES.forEach((b) => {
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
  WASTE_BINS.forEach((bin) => {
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

  // Tree trunks
  TREES.forEach((t, idx) => {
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

  // Perimeter walls (leaving entrance gap at X: [-4.6, 4.6] on North side Z = -33.5)
  colliders.push(
    { id: 'wall-nw', minX: -54.0, maxX: -4.6, minY: 0, maxY: 2.3, minZ: -33.9, maxZ: -33.1, category: 'wall' },
    { id: 'wall-ne', minX: 4.6, maxX: 54.0, minY: 0, maxY: 2.3, minZ: -33.9, maxZ: -33.1, category: 'wall' },
    { id: 'wall-s', minX: -54.0, maxX: 54.0, minY: 0, maxY: 2.3, minZ: 41.6, maxZ: 42.4, category: 'wall' },
    { id: 'wall-w', minX: -53.9, maxX: -53.1, minY: 0, maxY: 2.3, minZ: -33.9, maxZ: 42.4, category: 'wall' },
    { id: 'wall-e', minX: 53.1, maxX: 53.9, minY: 0, maxY: 2.3, minZ: -33.9, maxZ: 42.4, category: 'wall' },
  )

  // Occupied parked vehicles
  PARKING_BAYS.filter((p) => p.occupied).forEach((p) => {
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
    surfaces,
    ramps,
    bounds: {
      minX: ESTATE_BOUNDS.walkMinX,
      maxX: ESTATE_BOUNDS.walkMaxX,
      minZ: ESTATE_BOUNDS.walkMinZ,
      maxZ: ESTATE_BOUNDS.walkMaxZ,
    },
  }
}

/**
 * Computes a human-readable current zone label for HUD breadcrumbs.
 */
export function resolveZoneLabel(x: number, y: number, z: number): string {
  for (const b of BUILDINGS) {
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
      if (lz > 5.0) return `${b.name} — Unit 101 Balcony`
      if (lx > 4.5) return `${b.name} — 1st Floor Stairwell`
      if (lz < -2.2) return `${b.name} — 1st Floor Corridor`
      if (lx < -0.35 && lz > 0.35) return `${b.name} — Unit 101 Bedroom`
      if (lx < -0.35 && lz <= 0.35) return `${b.name} — Unit 101 Bathroom`
      return `${b.name} — Unit 101 Living & Dining`
    }
  }

  if (Math.abs(x) < 6 && z > -35 && z < -28) return 'Main Entrance Gatehouse'
  if (Math.abs(x) < 6 && z >= -1.5 && z <= 9.5) return 'Central Courtyard Plaza'
  if (z >= 1.5 && z <= 6.5 && Math.abs(x) <= 38.5) return 'Central Courtyard Promenade'
  if (z < -34) return 'North Public Boulevard'
  if (z < -26 || z > 34) return 'Resident Parking Apron'
  return 'Moke Gardens Grounds'
}
