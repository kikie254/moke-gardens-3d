import React, { Component, useMemo } from 'react'
import { Canvas } from '@react-three/fiber'
import { PerspectiveCamera } from '@react-three/drei'
import { UnitConfig } from '../config/schema'
import { EstateLayoutData } from './estateLayout'
import * as THREE from 'three'
import Buildings from './Buildings'
import EnvironmentAndRoads from './EnvironmentAndRoads'
import TreesAndLights from './TreesAndLights'
import Vehicles from './Vehicles'
import Pedestrians from './Pedestrians'
import LightingAndSky, { computeLighting } from './LightingAndSky'
import CameraController, {
  NavMode,
  ViewpointRequest,
  WalkInput,
} from './CameraController'

export interface SceneLayers {
  buildings: boolean
  landscape: boolean
  vehicles: boolean
  roads: boolean
  pedestrians: boolean
}

interface DevelopmentSceneProps {
  layout: EstateLayoutData
  units: UnitConfig[]
  showStatusOverlay: boolean
  selectedUnitId: string | null
  hour: number
  layers: SceneLayers
  navMode: NavMode
  viewpoint: ViewpointRequest | null
  selectedBuildingId: string
  mouseSensitivity: number
  prefersReducedMotion?: boolean
  walkInputRef: React.MutableRefObject<WalkInput>
  onSelectBuilding?: (id: string) => void
  onSelectUnit?: (unit: UnitConfig) => void
  onZoneChange?: (zone: string) => void
  onPointerLockChange?: (locked: boolean) => void
}

interface ErrorBoundaryState {
  hasError: boolean
  message: string
}

class SceneErrorBoundary extends Component<
  { children: React.ReactNode },
  ErrorBoundaryState
> {
  state: ErrorBoundaryState = { hasError: false, message: '' }

  static getDerivedStateFromError(error: Error): ErrorBoundaryState {
    return { hasError: true, message: error.message }
  }

  render() {
    if (this.state.hasError) {
      return (
        <div className="scene-fallback">
          <h2>3D Viewport Unavailable</h2>
          <p>
            Unable to initialize the WebGL scene ({this.state.message || 'renderer error'}).
          </p>
        </div>
      )
    }
    return this.props.children
  }
}

export default function DevelopmentScene({
  layout,
  units,
  showStatusOverlay,
  selectedUnitId,
  hour,
  layers,
  navMode,
  viewpoint,
  selectedBuildingId,
  mouseSensitivity,
  prefersReducedMotion = false,
  walkInputRef,
  onSelectBuilding,
  onSelectUnit,
  onZoneChange,
  onPointerLockChange,
}: DevelopmentSceneProps) {
  const { nightFactor } = useMemo(() => computeLighting(hour), [hour])

  return (
    <SceneErrorBoundary>
      <Canvas
        shadows
        dpr={[1, 1.5]}
        gl={{
          antialias: true,
          toneMapping: THREE.ACESFilmicToneMapping,
          toneMappingExposure: 1.02,
          powerPreference: 'high-performance',
        }}
      >
        <PerspectiveCamera
          makeDefault
          position={layout.aerialViewpoint.position}
          fov={45}
          near={0.18}
          far={460}
        />

        <LightingAndSky hour={hour} />

        <EnvironmentAndRoads
          layout={layout}
          nightFactor={nightFactor}
          showRoads={layers.roads}
          showLandscape={layers.landscape}
        />

        {layers.buildings && (
          <Buildings
            layout={layout}
            units={units}
            showStatusOverlay={showStatusOverlay}
            selectedUnitId={selectedUnitId}
            nightFactor={nightFactor}
            selectedBuildingId={navMode === 'inspect' || selectedUnitId ? selectedBuildingId : null}
            onSelectBuilding={onSelectBuilding}
            onSelectUnit={onSelectUnit}
          />
        )}

        <TreesAndLights
          layout={layout}
          nightFactor={nightFactor}
          showLandscape={layers.landscape}
        />

        {layers.vehicles && <Vehicles layout={layout} nightFactor={nightFactor} />}

        {layers.pedestrians && <Pedestrians layout={layout} />}

        <CameraController
          layout={layout}
          mode={navMode}
          viewpoint={viewpoint}
          selectedBuildingId={selectedBuildingId}
          buildingsVisible={layers.buildings}
          mouseSensitivity={mouseSensitivity}
          prefersReducedMotion={prefersReducedMotion}
          walkInputRef={walkInputRef}
          onZoneChange={onZoneChange}
          onPointerLockChange={onPointerLockChange}
        />
      </Canvas>
    </SceneErrorBoundary>
  )
}
