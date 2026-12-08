import { DynamicObstacle } from './physics'

export interface LiveActor {
  id: string
  x: number
  y: number
  z: number
  vx: number
  vz: number
  radius: number
  height: number
}

/**
 * Shared mutable frame-rate store for zero-re-render cross-system awareness
 * (vehicles <-> pedestrians <-> player physics & location HUD).
 */
export const simulationStore = {
  player: {
    x: -22,
    y: 0.14,
    z: 4,
    yaw: -Math.PI / 2,
    moving: false,
    sprinting: false,
    grounded: true,
    zoneLabel: 'Central Courtyard Promenade',
  },
  vehicles: [] as LiveActor[],
  pedestrians: [] as LiveActor[],
  dynamicObstaclesBuffer: [] as DynamicObstacle[],
}

export function getDynamicObstaclesSnapshot(): DynamicObstacle[] {
  const buf = simulationStore.dynamicObstaclesBuffer
  buf.length = 0
  for (let i = 0; i < simulationStore.vehicles.length; i++) {
    const v = simulationStore.vehicles[i]
    buf.push({
      id: v.id,
      x: v.x,
      y: v.y,
      z: v.z,
      radius: v.radius,
      height: v.height,
    })
  }
  for (let i = 0; i < simulationStore.pedestrians.length; i++) {
    const p = simulationStore.pedestrians[i]
    buf.push({
      id: p.id,
      x: p.x,
      y: p.y,
      z: p.z,
      radius: p.radius,
      height: p.height,
    })
  }
  return buf
}
