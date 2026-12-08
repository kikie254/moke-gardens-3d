import React, { Component, Suspense, lazy, useEffect, useMemo, useState } from 'react'
import { Canvas, useThree } from '@react-three/fiber'
import { PerformanceMonitor, PerspectiveCamera } from '@react-three/drei'
import * as THREE from 'three'
import { ContactConfig, UnitConfig } from '../config/schema'
import { buildWhatsAppUrl } from '../services/leads'
import LoadingOverlay from '../ui/LoadingOverlay'
import Buildings from './Buildings'
import CameraController, {
  NavMode,
  ViewpointRequest,
  WalkInput,
} from './CameraController'
import EnvironmentAndRoads from './EnvironmentAndRoads'
import { EstateLayoutData } from './estateLayout'
import LightingAndSky, { computeLighting } from './LightingAndSky'
import Pedestrians from './Pedestrians'
import { QualityPreference, QualityProfile, QualityTier } from './quality'
import TreesAndLights from './TreesAndLights'
import Vehicles from './Vehicles'

const LazyPostEffects = lazy(() => import('./PostEffects'))

declare global {
  interface Window {
    __SHOWROOM_RENDERER_INFO__?: () => {
      calls: number
      triangles: number
      geometries: number
      textures: number
    }
  }
}

function RendererStatsReporter() {
  const gl = useThree((state) => state.gl)
  useEffect(() => {
    window.__SHOWROOM_RENDERER_INFO__ = () => ({
      calls: gl.info.render.calls,
      triangles: gl.info.render.triangles,
      geometries: gl.info.memory.geometries,
      textures: gl.info.memory.textures,
    })
    return () => {
      delete window.__SHOWROOM_RENDERER_INFO__
    }
  }, [gl])
  return null
}

export interface SceneLayers {
  buildings: boolean
  landscape: boolean
  vehicles: boolean
  roads: boolean
  pedestrians: boolean
}

interface DevelopmentSceneProps {
  layout: EstateLayoutData
  projectName: string
  logoUrl: string
  posterUrl?: string
  contact: ContactConfig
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
  qualityPref: QualityPreference
  qualityProfile: QualityProfile
  onAutoTierChange: (tier: QualityTier) => void
  walkInputRef: React.MutableRefObject<WalkInput>
  onSelectBuilding?: (id: string) => void
  onSelectUnit?: (unit: UnitConfig) => void
  onZoneChange?: (zone: string) => void
  onPointerLockChange?: (locked: boolean) => void
}

function checkWebGLSupport(): boolean {
  if (typeof document === 'undefined') return true
  try {
    const canvas = document.createElement('canvas')
    return Boolean(
      window.WebGLRenderingContext &&
        (canvas.getContext('webgl2') || canvas.getContext('webgl')),
    )
  } catch {
    return false
  }
}

interface FallbackProps {
  projectName: string
  posterUrl?: string
  contact: ContactConfig
  reason?: string
}

function WebGLFallback({ projectName, posterUrl, contact, reason }: FallbackProps) {
  return (
    <div className="scene-fallback">
      {posterUrl && (
        <img
          src={posterUrl}
          alt={`${projectName} architectural preview`}
          className="scene-fallback-poster"
        />
      )}
      <div className="scene-fallback-content">
        <h2>Interactive 3D viewport unavailable</h2>
        <p>
          {reason
            ? `Your browser could not initialize WebGL (${reason}).`
            : 'Your device or browser does not currently support WebGL 3D rendering.'}{' '}
          Contact our sales team directly for floor plans and a private tour.
        </p>
        <div className="scene-fallback-actions">
          <a
            className="btn-whatsapp"
            href={buildWhatsAppUrl(contact.whatsapp, projectName)}
            target="_blank"
            rel="noopener noreferrer"
          >
            Chat on WhatsApp
          </a>
          <a className="btn-primary" href={`mailto:${contact.email}`}>
            Email sales team
          </a>
        </div>
      </div>
    </div>
  )
}

interface ErrorBoundaryState {
  hasError: boolean
  message: string
}

class SceneErrorBoundary extends Component<
  {
    projectName: string
    posterUrl?: string
    contact: ContactConfig
    children: React.ReactNode
  },
  ErrorBoundaryState
> {
  state: ErrorBoundaryState = { hasError: false, message: '' }

  static getDerivedStateFromError(error: Error): ErrorBoundaryState {
    return { hasError: true, message: error.message }
  }

  render() {
    if (this.state.hasError) {
      return (
        <WebGLFallback
          projectName={this.props.projectName}
          posterUrl={this.props.posterUrl}
          contact={this.props.contact}
          reason={this.state.message}
        />
      )
    }
    return this.props.children
  }
}

export default function DevelopmentScene({
  layout,
  projectName,
  logoUrl,
  posterUrl,
  contact,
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
  qualityPref,
  qualityProfile,
  onAutoTierChange,
  walkInputRef,
  onSelectBuilding,
  onSelectUnit,
  onZoneChange,
  onPointerLockChange,
}: DevelopmentSceneProps) {
  const { nightFactor } = useMemo(() => computeLighting(hour), [hour])
  const [webglSupported] = useState(() => checkWebGLSupport())

  if (!webglSupported) {
    return (
      <WebGLFallback
        projectName={projectName}
        posterUrl={posterUrl}
        contact={contact}
      />
    )
  }

  return (
    <SceneErrorBoundary
      projectName={projectName}
      posterUrl={posterUrl}
      contact={contact}
    >
      <Canvas
        shadows
        dpr={qualityProfile.dpr}
        gl={{
          antialias: !qualityProfile.enableSMAA,
          toneMapping: THREE.ACESFilmicToneMapping,
          toneMappingExposure: 1.02,
          powerPreference: 'high-performance',
        }}
      >
        {qualityPref === 'auto' && (
          <PerformanceMonitor
            onDecline={() => {
              if (qualityProfile.tier === 'high') onAutoTierChange('medium')
              else if (qualityProfile.tier === 'medium') onAutoTierChange('low')
            }}
            onIncline={() => {
              if (qualityProfile.tier === 'low') onAutoTierChange('medium')
              else if (qualityProfile.tier === 'medium') onAutoTierChange('high')
            }}
          />
        )}

        <PerspectiveCamera
          makeDefault
          position={layout.aerialViewpoint.position}
          fov={45}
          near={0.18}
          far={460}
        />

        <Suspense fallback={null}>
          <LightingAndSky
            hour={hour}
            shadowMapSize={qualityProfile.shadowMapSize}
            envResolution={qualityProfile.envResolution}
          />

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
              enableReflector={qualityProfile.enableReflector}
              selectedBuildingId={
                navMode === 'inspect' || selectedUnitId ? selectedBuildingId : null
              }
              onSelectBuilding={onSelectBuilding}
              onSelectUnit={onSelectUnit}
            />
          )}

          <TreesAndLights
            layout={layout}
            nightFactor={nightFactor}
            showLandscape={layers.landscape}
          />

          {layers.vehicles && (
            <Vehicles
              layout={layout}
              nightFactor={nightFactor}
              maxVehicles={qualityProfile.maxVehicles}
            />
          )}

          {layers.pedestrians && (
            <Pedestrians
              layout={layout}
              maxPedestrians={qualityProfile.maxPedestrians}
            />
          )}

          {qualityProfile.enablePostprocessing && (
            <LazyPostEffects profile={qualityProfile} />
          )}
        </Suspense>

        <RendererStatsReporter />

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
      <LoadingOverlay projectName={projectName} logoUrl={logoUrl} />
    </SceneErrorBoundary>
  )
}
