import React, { Component, useMemo } from 'react'
import { Canvas } from '@react-three/fiber'
import { PerspectiveCamera } from '@react-three/drei'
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
  hour: number
  layers: SceneLayers
  navMode: NavMode
  viewpoint: ViewpointRequest | null
  selectedBuildingId: string
  mouseSensitivity: number
  walkInputRef: React.MutableRefObject<WalkInput>
  onSelectBuilding?: (id: string) => void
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
  hour,
  layers,
  navMode,
  viewpoint,
  selectedBuildingId,
  mouseSensitivity,
  walkInputRef,
  onSelectBuilding,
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
        <PerspectiveCamera makeDefault position={[68, 44, 72]} fov={45} near={0.18} far={460} />

        <LightingAndSky hour={hour} />

        <EnvironmentAndRoads
          nightFactor={nightFactor}
          showRoads={layers.roads}
          showLandscape={layers.landscape}
        />

        {layers.buildings && (
          <Buildings
            nightFactor={nightFactor}
            selectedBuildingId={navMode === 'inspect' ? selectedBuildingId : null}
            onSelectBuilding={onSelectBuilding}
          />
        )}

        <TreesAndLights
          nightFactor={nightFactor}
          showLandscape={layers.landscape}
        />

        {layers.vehicles && <Vehicles nightFactor={nightFactor} />}

        {layers.pedestrians && <Pedestrians />}

        <CameraController
          mode={navMode}
          viewpoint={viewpoint}
          selectedBuildingId={selectedBuildingId}
          buildingsVisible={layers.buildings}
          mouseSensitivity={mouseSensitivity}
          walkInputRef={walkInputRef}
          onZoneChange={onZoneChange}
          onPointerLockChange={onPointerLockChange}
        />
      </Canvas>
    </SceneErrorBoundary>
  )
}
