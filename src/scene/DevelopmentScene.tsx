import React, { Component, Suspense, lazy, useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { Canvas, useFrame, useThree } from '@react-three/fiber'
import { PerformanceMonitor, PerspectiveCamera } from '@react-three/drei'
import * as THREE from 'three'
import { RefreshCw } from 'lucide-react'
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
import type { FinishPreset } from './finishPresets'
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

function SceneLifecycleBridge({
  onFirstFrame,
  onContextLost,
  onContextRestored,
  invalidateDeps,
}: {
  onFirstFrame: () => void
  onContextLost: () => void
  onContextRestored: () => void
  invalidateDeps: unknown[]
}) {
  const { gl, invalidate } = useThree()
  const signaledRef = useRef(false)

  useFrame(() => {
    if (!signaledRef.current) {
      signaledRef.current = true
      onFirstFrame()
    }
  })

  useEffect(() => {
    invalidate()
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, invalidateDeps)

  useEffect(() => {
    window.__SHOWROOM_RENDERER_INFO__ = () => ({
      calls: gl.info.render.calls,
      triangles: gl.info.render.triangles,
      geometries: gl.info.memory.geometries,
      textures: gl.info.memory.textures,
    })

    const canvas = gl.domElement
    const handleLost = (e: Event) => {
      e.preventDefault()
      onContextLost()
    }
    const handleRestored = () => {
      onContextRestored()
      invalidate()
    }
    canvas.addEventListener('webglcontextlost', handleLost)
    canvas.addEventListener('webglcontextrestored', handleRestored)

    return () => {
      delete window.__SHOWROOM_RENDERER_INFO__
      canvas.removeEventListener('webglcontextlost', handleLost)
      canvas.removeEventListener('webglcontextrestored', handleRestored)
    }
  }, [gl, invalidate, onContextLost, onContextRestored])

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
  tourActive?: boolean
  viewpoint: ViewpointRequest | null
  selectedBuildingId: string
  mouseSensitivity: number
  prefersReducedMotion?: boolean
  qualityPref: QualityPreference
  finishPreset: FinishPreset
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
  onRetry?: () => void
}

function WebGLFallback({ projectName, posterUrl, contact, reason, onRetry }: FallbackProps) {
  return (
    <div className="scene-fallback" role="alert">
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
          You can still browse units, inspect floor plans, or contact our team directly.
        </p>
        <div className="scene-fallback-actions">
          {onRetry && (
            <button type="button" className="btn-secondary" onClick={onRetry}>
              <RefreshCw size={15} />
              <span>Retry 3D view</span>
            </button>
          )}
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
    onRetry: () => void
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
          onRetry={() => {
            this.setState({ hasError: false, message: '' })
            this.props.onRetry()
          }}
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
  tourActive = false,
  viewpoint,
  selectedBuildingId,
  mouseSensitivity,
  prefersReducedMotion = false,
  qualityPref,
  finishPreset,
  qualityProfile,
  onAutoTierChange,
  walkInputRef,
  onSelectBuilding,
  onSelectUnit,
  onZoneChange,
  onPointerLockChange,
}: DevelopmentSceneProps) {
  const { nightFactor } = useMemo(() => computeLighting(hour), [hour])
  const [webglSupported, setWebglSupported] = useState(() => checkWebGLSupport())
  const [sceneReady, setSceneReady] = useState(false)
  const [contextLost, setContextLost] = useState(false)
  const [retryNonce, setRetryNonce] = useState(0)
  const [flyActive, setFlyActive] = useState(false)
  const [pageVisible, setPageVisible] = useState(() =>
    typeof document === 'undefined' ? true : document.visibilityState !== 'hidden',
  )

  useEffect(() => {
    const onVisChange = () => {
      setPageVisible(document.visibilityState !== 'hidden')
    }
    document.addEventListener('visibilitychange', onVisChange)
    return () => document.removeEventListener('visibilitychange', onVisChange)
  }, [])

  const handleRetry = useCallback(() => {
    setWebglSupported(checkWebGLSupport())
    setContextLost(false)
    setSceneReady(false)
    setRetryNonce((n) => n + 1)
  }, [])

  const handleFirstFrame = useCallback(() => {
    setSceneReady(true)
  }, [])

  const handleContextLost = useCallback(() => {
    setContextLost(true)
  }, [])

  const handleContextRestored = useCallback(() => {
    setContextLost(false)
  }, [])

  if (!webglSupported) {
    return (
      <WebGLFallback
        projectName={projectName}
        posterUrl={posterUrl}
        contact={contact}
        onRetry={handleRetry}
      />
    )
  }

  if (contextLost) {
    return (
      <WebGLFallback
        projectName={projectName}
        posterUrl={posterUrl}
        contact={contact}
        reason="WebGL graphics context was interrupted"
        onRetry={handleRetry}
      />
    )
  }

  const isWalkOrInspect =
    navMode === 'first-person' || navMode === 'third-person' || navMode === 'inspect'
  const needsContinuousLoop =
    pageVisible &&
    (navMode === 'first-person' ||
      navMode === 'third-person' ||
      tourActive ||
      flyActive ||
      layers.vehicles ||
      layers.pedestrians)

  return (
    <SceneErrorBoundary
      projectName={projectName}
      posterUrl={posterUrl}
      contact={contact}
      onRetry={handleRetry}
    >
      <Canvas
        key={retryNonce}
        shadows
        frameloop={needsContinuousLoop ? 'always' : 'demand'}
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
            lowPower={qualityProfile.tier === 'low'}
          />

          <EnvironmentAndRoads
            layout={layout}
            nightFactor={nightFactor}
            showRoads={layers.roads}
            showLandscape={layers.landscape}
            textureSize={qualityProfile.textureSize}
            anisotropy={qualityProfile.anisotropy}
            castDetailShadows={qualityProfile.castDetailShadows}
          />

          {layers.buildings && (
            <Buildings
              layout={layout}
              units={units}
              showStatusOverlay={showStatusOverlay}
              selectedUnitId={selectedUnitId}
              nightFactor={nightFactor}
              enableReflector={qualityProfile.enableReflector}
              enableInteriorLights={isWalkOrInspect}
              maxInteriorLights={qualityProfile.maxInteriorLights}
              castDetailShadows={qualityProfile.castDetailShadows}
              usePhysicalGlass={qualityProfile.usePhysicalGlass}
              textureSize={qualityProfile.textureSize}
              anisotropy={qualityProfile.anisotropy}
              finishPreset={finishPreset}
              selectedBuildingId={selectedBuildingId}
              onSelectBuilding={onSelectBuilding}
              onSelectUnit={onSelectUnit}
            />
          )}

          <TreesAndLights
            layout={layout}
            nightFactor={nightFactor}
            showLandscape={layers.landscape}
            castDetailShadows={qualityProfile.castDetailShadows}
            maxPointLights={qualityProfile.maxPointLights}
          />

          {layers.vehicles && (
            <Vehicles
              layout={layout}
              nightFactor={nightFactor}
              maxVehicles={qualityProfile.maxVehicles}
              castDetailShadows={qualityProfile.castDetailShadows}
              usePhysicalGlass={qualityProfile.usePhysicalGlass}
            />
          )}

          {layers.pedestrians && (
            <Pedestrians
              layout={layout}
              maxPedestrians={qualityProfile.maxPedestrians}
              castDetailShadows={qualityProfile.castDetailShadows}
            />
          )}

          {qualityProfile.enablePostprocessing && (
            <LazyPostEffects profile={qualityProfile} />
          )}
        </Suspense>

        <SceneLifecycleBridge
          onFirstFrame={handleFirstFrame}
          onContextLost={handleContextLost}
          onContextRestored={handleContextRestored}
          invalidateDeps={[
            hour,
            layers,
            navMode,
            selectedBuildingId,
            selectedUnitId,
            showStatusOverlay,
            qualityProfile,
            viewpoint,
          ]}
        />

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
          onFlyActiveChange={setFlyActive}
        />
      </Canvas>
      <LoadingOverlay
        projectName={projectName}
        logoUrl={logoUrl}
        sceneReady={sceneReady}
      />
    </SceneErrorBoundary>
  )
}
