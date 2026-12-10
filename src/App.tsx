import { Suspense, lazy, useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { Compass, Footprints, MapPin, Palette, User } from 'lucide-react'
import type { FinishPreset } from './scene/finishPresets'
import FinishStudio from './ui/FinishStudio'
import type { SceneLayers } from './scene/DevelopmentScene'
import { computeLighting } from './scene/LightingAndSky'
import { getQualityProfile } from './scene/quality'
import { useProject } from './config/ProjectContext'
import { UnitConfig } from './config/schema'
import {
  InteriorSpot,
  NavMode,
  ViewpointPreset,
  WalkInput,
} from './scene/CameraController'
import { track } from './services/analytics'
import {
  NavSection,
  getShowroomState,
  setShowroomState,
  useShowroomStore,
} from './state/showroomStore'
import { buildHashState, parseHashState } from './utils/deepLinks'
import ControlPanel from './ui/ControlPanel'
import LeadForm from './ui/LeadForm'
import AnalyticsConsent from './ui/AnalyticsConsent'
import Splash from './ui/Splash'
import TopBar from './ui/TopBar'
import TourOverlay from './ui/TourOverlay'
import UnitPanel from './ui/UnitPanel'
import VirtualJoystick from './ui/VirtualJoystick'
import ExperienceDock from './ui/ExperienceDock'
import InteriorVisitOverlay from './ui/InteriorVisitOverlay'

const LazyDevelopmentScene = lazy(() => import('./scene/DevelopmentScene'))

const VALID_VIEW_PRESETS = new Set<ViewpointPreset>([
  'aerial',
  'courtyard',
  'entrance',
  'jacaranda-lobby',
  'unit-101',
  'balcony',
])

const ROOM_QUICK_LINKS: Array<{ spot: InteriorSpot; label: string; zone: string }> = [
  { spot: 'lobby', label: 'Lobby', zone: 'Ground Lobby' },
  { spot: 'corridor', label: 'Corridor', zone: '1st Floor Corridor' },
  { spot: 'living-room', label: 'Living', zone: 'Living Room' },
  { spot: 'dining-area', label: 'Dining (open plan)', zone: 'Dining Area' },
  { spot: 'kitchen', label: 'Kitchenette (open plan)', zone: 'Kitchen' },
  { spot: 'bedroom', label: 'Bedroom', zone: 'Bedroom' },
  { spot: 'bathroom', label: 'Bathroom', zone: 'Bathroom' },
  { spot: 'balcony', label: 'Balcony', zone: 'Balcony' },
]

const CONCEPT_VISIT_STOPS: Array<{ spot: InteriorSpot; label: string; zone: string }> = [
  { spot: 'lobby', label: 'Lobby', zone: 'Ground Lobby' },
  { spot: 'corridor', label: 'Concept floor', zone: 'Floor 1 Concept Layout' },
]

function SceneBootFallback({
  projectName,
  logoUrl,
}: {
  projectName: string
  logoUrl: string
}) {
  return (
    <div className="loading-overlay" role="status" aria-live="polite">
      <div className="loading-card">
        <img src={logoUrl} alt="" className="loading-logo" />
        <strong>{projectName}</strong>
        <span>Initializing 3D engine…</span>
        <div className="loading-bar-track">
          <div className="loading-bar-fill" style={{ width: '35%' }} />
        </div>
      </div>
    </div>
  )
}

export default function App() {
  const { project, layout } = useProject()
  const store = useShowroomStore()
  const [interiorVisitIndex, setInteriorVisitIndex] = useState<number | null>(null)
  const [finishStudioOpen, setFinishStudioOpen] = useState(false)
  const [finishPreset, setFinishPreset] = useState<FinishPreset>('warm-oak')

  // Initialize project-specific showroom state once per loaded project
  useEffect(() => {
    if (getShowroomState().initializedForProject === project.id) return

    const initialHash =
      typeof window !== 'undefined'
        ? parseHashState(window.location.hash)
        : {}
    const initialUnit = initialHash.unitId
      ? project.units.find((u) => u.id === initialHash.unitId) ?? null
      : null
    const firstExplorable = layout.buildings.find((b) => b.hasExplorableInterior)
    const defaultBuildingId =
      initialUnit?.blockId ??
      firstExplorable?.id ??
      layout.buildings[0]?.id ??
      ''

    let initialViewpoint = null
    if (initialUnit) {
      initialViewpoint = {
        customTarget: {
          position: initialUnit.viewpoint.position,
          target: initialUnit.viewpoint.target,
        },
        nonce: 1,
      }
    } else if (
      initialHash.view &&
      VALID_VIEW_PRESETS.has(initialHash.view as ViewpointPreset)
    ) {
      initialViewpoint = {
        preset: initialHash.view as ViewpointPreset,
        nonce: 1,
      }
    }

    setShowroomState({
      initializedForProject: project.id,
      hour: initialHash.time ?? project.defaultHour,
      navMode: 'aerial',
      activeSection: 'overview',
      selectedBuildingId: defaultBuildingId,
      selectedUnitId: initialUnit?.id ?? null,
      unitsOpen: Boolean(initialUnit),
      activePreset: initialHash.view,
      viewpoint: initialViewpoint,
      zoneLabel: `${project.name} Grounds`,
      showSplash: !initialHash.unitId,
    })
  }, [layout.buildings, project])

  const walkInputRef = useRef<WalkInput>({
    moveX: 0,
    moveZ: 0,
    sprint: false,
    jump: false,
  })

  const lighting = useMemo(() => computeLighting(store.hour), [store.hour])
  const isWalkMode =
    store.navMode === 'first-person' || store.navMode === 'third-person'

  const activeTier =
    store.qualityPref === 'auto' ? store.autoTier : store.qualityPref
  const qualityProfile = useMemo(
    () => getQualityProfile(activeTier, store.prefersReducedMotion),
    [activeTier, store.prefersReducedMotion],
  )

  // Sync deep-link state to URL hash
  useEffect(() => {
    if (typeof window === 'undefined' || store.initializedForProject !== project.id) {
      return
    }
    const nextHash = buildHashState({
      unitId: store.selectedUnitId ?? undefined,
      view: store.activePreset,
      time: store.hour,
    })
    if (window.location.hash !== nextHash) {
      window.history.replaceState(
        null,
        '',
        nextHash || window.location.pathname + window.location.search,
      )
    }
  }, [
    project.id,
    store.initializedForProject,
    store.selectedUnitId,
    store.activePreset,
    store.hour,
  ])

  // Keyboard Escape handler for active overlays/panels
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key !== 'Escape') return
      const s = getShowroomState()
      if (s.enquiryModal) setShowroomState({ enquiryModal: null })
      else if (s.panelOpen) setShowroomState({ panelOpen: false })
      else if (s.unitsOpen) setShowroomState({ unitsOpen: false })
    }
    window.addEventListener('keydown', onKeyDown)
    return () => window.removeEventListener('keydown', onKeyDown)
  }, [])

  const applyTourStop = useCallback(
    (idx: number) => {
      const stop = project.tour[idx]
      if (!stop) return
      setShowroomState((prev) => ({
        navMode: 'aerial',
        selectedUnitId: null,
        selectedBuildingId: stop.blockId ?? prev.selectedBuildingId,
        hour: typeof stop.hour === 'number' ? stop.hour : prev.hour,
        viewpoint: {
          customTarget: {
            position: stop.position,
            target: stop.target,
          },
          nonce: (prev.viewpoint?.nonce ?? 0) + 1,
        },
      }))
    },
    [project.tour],
  )

  const startTour = useCallback(() => {
    if (project.tour.length === 0) return
    setInteriorVisitIndex(null)
    setShowroomState({
      tourActive: true,
      tourPaused: false,
      tourIndex: 0,
      panelOpen: false,
      unitsOpen: false,
    })
    applyTourStop(0)
    track('tour_started', { projectId: project.id })
  }, [applyTourStop, project.id, project.tour.length])

  useEffect(() => {
    if (!store.tourActive || store.tourPaused || project.tour.length === 0) {
      return
    }
    const currentStop = project.tour[store.tourIndex]
    const ms = Math.max(2000, (currentStop?.duration ?? 5) * 1000)
    const timer = window.setTimeout(() => {
      const nextIdx = (store.tourIndex + 1) % project.tour.length
      setShowroomState({ tourIndex: nextIdx })
      applyTourStop(nextIdx)
    }, ms)
    return () => window.clearTimeout(timer)
  }, [
    store.tourActive,
    store.tourPaused,
    store.tourIndex,
    project.tour,
    applyTourStop,
  ])

  const toggleLayer = (key: keyof SceneLayers) =>
    setShowroomState((prev) => ({
      layers: { ...prev.layers, [key]: !prev.layers[key] },
    }))

  const handleResetView = useCallback(() => {
    setInteriorVisitIndex(null)
    setFinishStudioOpen(false)
    setShowroomState((prev) => ({
      showSplash: false,
      tourActive: false,
      navMode: 'aerial',
      activeSection: 'overview',
      selectedUnitId: null,
      activePreset: 'aerial',
      panelOpen: false,
      unitsOpen: false,
      settingsOpen: false,
      viewpoint: {
        preset: 'aerial',
        nonce: (prev.viewpoint?.nonce ?? 0) + 1,
      },
    }))
  }, [])

  const handleSelectSection = useCallback((section: NavSection) => {
    setInteriorVisitIndex(null)
    if (section === 'overview') {
      setShowroomState((prev) => ({
        tourActive: false,
        activeSection: 'overview',
        navMode: 'aerial',
        panelOpen: false,
        unitsOpen: false,
        viewpoint:
          prev.navMode !== 'aerial'
            ? { preset: 'aerial', nonce: (prev.viewpoint?.nonce ?? 0) + 1 }
            : prev.viewpoint,
      }))
      return
    }

    setShowroomState((prev) => {
      const togglingSame = prev.panelOpen && prev.activeSection === section
      return {
        activeSection: section,
        panelOpen: !togglingSame,
        unitsOpen: false,
        settingsOpen: false,
      }
    })
  }, [])

  const jumpToViewpoint = useCallback((preset: ViewpointPreset) => {
    setInteriorVisitIndex(null)
    const isNarrow = typeof window !== 'undefined' && window.innerWidth < 768
    setShowroomState((prev) => {
      const nextMode: NavMode =
        preset === 'jacaranda-lobby' ||
        preset === 'unit-101' ||
        preset === 'balcony'
          ? prev.navMode === 'first-person' || prev.navMode === 'third-person'
            ? prev.navMode
            : 'first-person'
          : prev.navMode === 'first-person' ||
              prev.navMode === 'third-person' ||
              prev.navMode === 'aerial'
            ? prev.navMode
            : 'aerial'
      return {
        tourActive: false,
        activePreset: preset,
        navMode: nextMode,
        panelOpen: isNarrow ? false : prev.panelOpen,
        viewpoint: { preset, nonce: (prev.viewpoint?.nonce ?? 0) + 1 },
      }
    })
  }, [])

  const handleEnterInterior = useCallback(
    (buildingId: string, spot: InteriorSpot) => {
      const isNarrow = typeof window !== 'undefined' && window.innerWidth < 768
      setShowroomState((prev) => ({
        showSplash: false,
        tourActive: false,
        selectedBuildingId: buildingId,
        selectedUnitId: null,
        activeSection: 'interiors',
        navMode:
          prev.navMode === 'first-person' || prev.navMode === 'third-person'
            ? prev.navMode
            : 'first-person',
        panelOpen: isNarrow ? false : prev.panelOpen,
        unitsOpen: false,
        viewpoint: {
          buildingId,
          interiorSpot: spot,
          nonce: (prev.viewpoint?.nonce ?? 0) + 1,
        },
      }))
    },
    [],
  )

  const handleSelectBuilding = useCallback((id: string) => {
    setInteriorVisitIndex(null)
    const isNarrow = typeof window !== 'undefined' && window.innerWidth < 768
    setShowroomState((prev) => ({
      tourActive: false,
      selectedBuildingId: id,
      selectedUnitId: null,
      navMode: 'inspect',
      activeSection: 'buildings',
      panelOpen: isNarrow ? false : prev.panelOpen,
      viewpoint:
        prev.viewpoint?.customTarget          ? { nonce: (prev.viewpoint?.nonce ?? 0) + 1 }
          : prev.viewpoint,
    }))
  }, [])

  const handleSelectUnit = useCallback(
    (unit: UnitConfig | null) => {
      setInteriorVisitIndex(null)
      if (!unit) {
        setShowroomState({ tourActive: false, selectedUnitId: null })
        return
      }
      setShowroomState((prev) => ({
        tourActive: false,
        selectedUnitId: unit.id,
        selectedBuildingId: unit.blockId,
        activePreset: unit.viewpoint.preset,
        navMode: 'aerial',
        viewpoint: {
          customTarget: {
            position: unit.viewpoint.position,
            target: unit.viewpoint.target,
          },
          nonce: (prev.viewpoint?.nonce ?? 0) + 1,
        },
      }))
      track('unit_viewed', {
        projectId: project.id,
        unitId: unit.id,
        unitLabel: unit.label,
        price: unit.price,
      })
    },
    [project.id],
  )

  const handleCopyLink = async (): Promise<boolean> => {
    if (typeof navigator === 'undefined' || !navigator.clipboard) return false
    try {
      await navigator.clipboard.writeText(window.location.href)
      return true
    } catch {
      return false
    }
  }

  const shortMark =
    project.brand.shortMark ??
    project.name
      .split(/\s+/)
      .filter(Boolean)
      .slice(0, 2)
      .map((w) => w[0]?.toUpperCase() ?? '')
      .join('')
  const summarySubtitle =
    project.subtitle ??
    `${project.blocks.length} residential blocks · ${project.units.length} featured units`
  const footerLine =
    project.footerText ??
    `${project.name} · Interactive 3D Real-Estate Showroom`
  const firstExplorableId =
    layout.buildings.find(
      (building) => building.hasExplorableInterior && building.subtitle.includes('Show Lobby'),
    )?.id ??
    layout.buildings.find((building) => building.hasExplorableInterior)?.id ??
    ''
  const selectedInteriorBuilding =
    layout.buildings.find((building) => building.id === store.selectedBuildingId) ??
    layout.buildings.find((building) => building.id === firstExplorableId)
  const activeInteriorStops = selectedInteriorBuilding?.subtitle.includes('Show Lobby')
    ? ROOM_QUICK_LINKS
    : CONCEPT_VISIT_STOPS

  const startInteriorVisit = useCallback(() => {
    if (!firstExplorableId || ROOM_QUICK_LINKS.length === 0) return
    setShowroomState({ showSplash: false, tourActive: false })
    setInteriorVisitIndex(0)
    handleEnterInterior(firstExplorableId, ROOM_QUICK_LINKS[0].spot)
    track('interior_visit_started', { projectId: project.id, buildingId: firstExplorableId })
  }, [firstExplorableId, handleEnterInterior, project.id])

  const goToInteriorVisitStop = useCallback((nextIndex: number) => {
    const stop = activeInteriorStops[nextIndex]
    const buildingId = store.selectedBuildingId || firstExplorableId
    if (!stop || !buildingId) return
    setInteriorVisitIndex(nextIndex)
    handleEnterInterior(buildingId, stop.spot)
    track('interior_visit_stop_viewed', { projectId: project.id, room: stop.zone })
  }, [activeInteriorStops, firstExplorableId, handleEnterInterior, project.id, store.selectedBuildingId])

  // Keep walk controls mounted while UI panels/tours are open so opening an
  // overlay does not abruptly discard the current movement input.
  const showJoystick = isWalkMode && !store.showSplash

  return (
    <main
      className="app-shell"
      data-reduced-motion={store.prefersReducedMotion ? 'true' : 'false'}
    >
      <TopBar
        projectName={project.name}
        tagline={project.tagline}
        logoUrl={project.brand.logoUrl}
        shortMark={shortMark}
        activeSection={store.activeSection}
        panelOpen={store.panelOpen}
        unitCount={project.units.length}
        unitsOpen={store.unitsOpen}
        onSelectSection={handleSelectSection}
        onToggleUnits={() =>
          setShowroomState((prev) => ({
            unitsOpen: !prev.unitsOpen,
            panelOpen: false,
            settingsOpen: false,
          }))
        }
        onResetView={handleResetView}
      />

      <section className="viewer">
        <Suspense
          fallback={
            <SceneBootFallback
              projectName={project.name}
              logoUrl={project.brand.logoUrl}
            />
          }
        >
          <LazyDevelopmentScene
            layout={layout}
            projectName={project.name}
            logoUrl={project.brand.logoUrl}
            posterUrl={project.brand.posterUrl}
            contact={project.contact}
            units={project.units}
            showStatusOverlay={store.showStatusOverlay}
            selectedUnitId={store.selectedUnitId}
            hour={store.hour}
            layers={store.layers}
            navMode={store.navMode}
            tourActive={store.tourActive}
            viewpoint={store.viewpoint}
            selectedBuildingId={store.selectedBuildingId}
            mouseSensitivity={store.mouseSensitivity}
            prefersReducedMotion={store.prefersReducedMotion}
            qualityPref={store.qualityPref}
            finishPreset={finishPreset}
            qualityProfile={qualityProfile}
            onAutoTierChange={(autoTier) => setShowroomState({ autoTier })}
            walkInputRef={walkInputRef}
            onSelectBuilding={handleSelectBuilding}
            onSelectUnit={(unit) => {
              setShowroomState({ unitsOpen: true, panelOpen: false })
              handleSelectUnit(unit)
            }}
            onZoneChange={(zoneLabel) => setShowroomState({ zoneLabel })}
            onPointerLockChange={(pointerLocked) =>
              setShowroomState({ pointerLocked })
            }
          />
        </Suspense>

        <div className="scene-title">
          <span className="eyebrow">{project.tagline}</span>
          <h1>{project.name}</h1>
          <p>{summarySubtitle}</p>
          {isWalkMode && (
            <div className="zone-pill" aria-live="polite">
              <MapPin size={12} />
              <span>{store.zoneLabel}</span>
            </div>
          )}
        </div>

        {!store.showSplash &&
          !store.tourActive &&
          !store.unitsOpen &&
          !store.panelOpen &&
          !isWalkMode && (
            <ExperienceDock
              buildingCount={layout.buildings.length}
              unitCount={project.units.length}
              tourCount={project.tour.length}
              hasWalkableInterior={layout.buildings.some(
                (building) => building.hasExplorableInterior,
              )}
              onExploreBuildings={() => handleSelectSection('buildings')}
              onExploreHomes={() => setShowroomState({ unitsOpen: true, panelOpen: false })}
              onWalkInside={startInteriorVisit}
              onStartTour={() => {
                setShowroomState({ showSplash: false })
                startTour()
              }}
            />
          )}

        {isWalkMode && !store.showSplash && (
          <div className="walk-hud-pills" role="group" aria-label="Walk controls">
            <button
              type="button"
              className={store.navMode === 'first-person' ? 'active' : ''}
              onClick={() => setShowroomState({ navMode: 'first-person' })}
            >
              <Footprints size={14} />
              <span>1st Person</span>
            </button>
            <button
              type="button"
              className={store.navMode === 'third-person' ? 'active' : ''}
              onClick={() => setShowroomState({ navMode: 'third-person' })}
            >
              <User size={14} />
              <span>3rd Person</span>
            </button>
            {layout.buildings.some(
              (building) =>
                building.id === store.selectedBuildingId && building.hasExplorableInterior,
            ) && (
              <button
                type="button"
                className={finishStudioOpen ? 'active' : ''}
                onClick={() => setFinishStudioOpen((open) => !open)}
                aria-expanded={finishStudioOpen}
                aria-controls="finish-studio-panel"
              >
                <Palette size={14} />
                <span>Finishes</span>
              </button>
            )}
            <button
              type="button"
              onClick={handleResetView}
              aria-label="Exit walk to Aerial overview"
            >
              <Compass size={14} />
              <span>Aerial</span>
            </button>
          </div>
        )}

        {isWalkMode &&
          !store.showSplash &&
          layout.buildings.some(
            (building) => building.id === store.selectedBuildingId && building.hasExplorableInterior,
          ) && (
            <nav className="room-quick-nav" aria-label="Jump directly to a room">
              <span className="room-quick-nav-label">Explore rooms</span>
              {activeInteriorStops.map(({ spot, label, zone }) => (
                <button
                  key={spot}
                  type="button"
                  className={store.zoneLabel.toLowerCase().includes(zone.toLowerCase()) ? 'active' : ''}
                  aria-label={`Go to ${label}`}
                  aria-current={
                    store.zoneLabel.toLowerCase().includes(zone.toLowerCase())
                      ? 'location'
                      : undefined
                  }
                  onClick={() => {
                    setInteriorVisitIndex(null)
                    handleEnterInterior(store.selectedBuildingId, spot)
                  }}
                >
                  {label}
                </button>
              ))}
            </nav>
          )}

        {finishStudioOpen && isWalkMode && !store.showSplash && (
          <FinishStudio
            activeFinish={finishPreset}
            onChange={setFinishPreset}
            onClose={() => setFinishStudioOpen(false)}
          />
        )}

        {interiorVisitIndex !== null && isWalkMode && !store.showSplash && (
          <InteriorVisitOverlay
            stops={activeInteriorStops}
            currentIndex={interiorVisitIndex}
            onPrevious={() => goToInteriorVisitStop(Math.max(0, interiorVisitIndex - 1))}
            onNext={() => {
              if (interiorVisitIndex === activeInteriorStops.length - 1) {
                setInteriorVisitIndex(null)
              } else {
                goToInteriorVisitStop(interiorVisitIndex + 1)
              }
            }}
            onClose={() => setInteriorVisitIndex(null)}
          />
        )}

        {store.navMode === 'first-person' && (
          <div className="crosshair" aria-hidden="true" />
        )}

        {showJoystick && <VirtualJoystick walkInputRef={walkInputRef} />}

        {store.unitsOpen && (
          <UnitPanel
            projectId={project.id}
            projectName={project.name}
            currency={project.currency}
            locale={project.locale}
            whatsapp={project.contact.whatsapp}
            blocks={project.blocks}
            units={project.units}
            selectedUnitId={store.selectedUnitId}
            showStatusOverlay={store.showStatusOverlay}
            onToggleStatusOverlay={() =>
              setShowroomState((prev) => ({
                showStatusOverlay: !prev.showStatusOverlay,
              }))
            }
            onSelectUnit={handleSelectUnit}
            onOpenEnquiry={(unit, mode) =>
              setShowroomState({ enquiryModal: { unit, mode } })
            }
            onCopyLink={handleCopyLink}
            onClose={() => setShowroomState({ unitsOpen: false })}
          />
        )}

        {store.panelOpen && (
          <ControlPanel
            activeSection={store.activeSection}
            hour={store.hour}
            lighting={lighting}
            navMode={store.navMode}
            isWalkMode={isWalkMode}
            pointerLocked={store.pointerLocked}
            mouseSensitivity={store.mouseSensitivity}
            buildings={layout.buildings}
            selectedBuildingId={store.selectedBuildingId}
            layers={store.layers}
            tourCount={project.tour.length}
            tourActive={store.tourActive}
            qualityPref={store.qualityPref}
            activeTier={activeTier}
            prefersReducedMotion={store.prefersReducedMotion}
            onSelectSection={handleSelectSection}
            onSelectMode={(navMode) => setShowroomState({ navMode })}
            onChangeHour={(hour) => setShowroomState({ hour })}
            onJumpViewpoint={jumpToViewpoint}
            onEnterInterior={handleEnterInterior}
            onSelectBuilding={handleSelectBuilding}
            onOpenUnitsForBuilding={(id) => {
              const firstBlockUnit = project.units.find((u) => u.blockId === id) ?? null
              setShowroomState({
                selectedBuildingId: id,
                unitsOpen: true,
                panelOpen: false,
              })
              if (firstBlockUnit) {
                handleSelectUnit(firstBlockUnit)
              }
            }}
            onToggleTour={() =>
              store.tourActive
                ? setShowroomState({ tourActive: false })
                : startTour()
            }
            onResetView={handleResetView}
            onChangeSensitivity={(mouseSensitivity) =>
              setShowroomState({ mouseSensitivity })
            }
            onToggleLayer={toggleLayer}
            onChangeQuality={(qualityPref) => setShowroomState({ qualityPref })}
            onToggleReducedMotion={() =>
              setShowroomState((prev) => ({
                prefersReducedMotion: !prev.prefersReducedMotion,
              }))
            }
            onClose={() => setShowroomState({ panelOpen: false })}
          />
        )}

        {store.tourActive && (
          <TourOverlay
            stops={project.tour}
            currentIndex={store.tourIndex}
            paused={store.tourPaused}
            onTogglePause={() =>
              setShowroomState((prev) => ({ tourPaused: !prev.tourPaused }))
            }
            onPrev={() => {
              const prevIdx =
                (store.tourIndex - 1 + project.tour.length) %
                project.tour.length
              setShowroomState({ tourIndex: prevIdx })
              applyTourStop(prevIdx)
            }}
            onNext={() => {
              const nextIdx = (store.tourIndex + 1) % project.tour.length
              setShowroomState({ tourIndex: nextIdx })
              applyTourStop(nextIdx)
            }}
            onExit={() => setShowroomState({ tourActive: false })}
          />
        )}

        {store.showSplash && (
          <Splash
            project={project}
            onExploreEstate={() =>
              setShowroomState({
                showSplash: false,
                navMode: 'aerial',
                activeSection: 'overview',
              })
            }
            onViewBuildings={() =>
              setShowroomState({
                showSplash: false,
                navMode: 'inspect',
                activeSection: 'buildings',
                panelOpen: true,
              })
            }
            onExploreInteriors={() => {
              if (firstExplorableId) {
                startInteriorVisit()
              } else {
                setShowroomState({
                  showSplash: false,
                  activeSection: 'interiors',
                  panelOpen: true,
                })
              }
            }}
            onResetView={handleResetView}
            onStartTour={() => {
              setShowroomState({ showSplash: false })
              startTour()
            }}
          />
        )}

        {!store.tourActive && !store.showSplash && (
          <div className="bottom-note">
            {store.navMode === 'aerial'
              ? 'Aerial overview · Drag to orbit · Scroll to zoom · Click any building to inspect'
              : store.navMode === 'inspect'
                ? 'Inspect mode · Drag to rotate around building · Choose another block in Buildings'
                : store.pointerLocked
                  ? 'Mouse locked · Esc release · WASD move · Shift run · Space jump · R recover'
                  : 'Walk mode · Drag right side to look · WASD / joystick to move · R recover'}
          </div>
        )}
      </section>

      {store.enquiryModal && (
        <LeadForm
          projectId={project.id}
          projectName={project.name}
          currency={project.currency}
          locale={project.locale}
          contactEmail={project.contact.email}
          whatsapp={project.contact.whatsapp}
          unit={store.enquiryModal.unit}
          initialMode={store.enquiryModal.mode}
          onClose={() => setShowroomState({ enquiryModal: null })}
        />
      )}

      <footer>{footerLine}</footer>
      <AnalyticsConsent />
    </main>
  )
}