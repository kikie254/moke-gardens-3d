import { useCallback, useEffect, useMemo, useRef } from 'react'
import { MapPin } from 'lucide-react'
import DevelopmentScene, { SceneLayers } from './scene/DevelopmentScene'
import { computeLighting } from './scene/LightingAndSky'
import { getQualityProfile } from './scene/quality'
import { useProject } from './config/ProjectContext'
import { UnitConfig } from './config/schema'
import {
  NavMode,
  ViewpointPreset,
  WalkInput,
} from './scene/CameraController'
import { track } from './services/analytics'
import {
  getShowroomState,
  setShowroomState,
  useShowroomStore,
} from './state/showroomStore'
import { buildHashState, parseHashState } from './utils/deepLinks'
import ControlPanel from './ui/ControlPanel'
import LeadForm from './ui/LeadForm'
import SettingsMenu from './ui/SettingsMenu'
import Splash from './ui/Splash'
import TopBar from './ui/TopBar'
import TourOverlay from './ui/TourOverlay'
import UnitPanel from './ui/UnitPanel'
import VirtualJoystick from './ui/VirtualJoystick'

const VALID_VIEW_PRESETS = new Set<ViewpointPreset>([
  'aerial',
  'courtyard',
  'entrance',
  'jacaranda-lobby',
  'unit-101',
  'balcony',
])

export default function App() {
  const { project, layout } = useProject()
  const store = useShowroomStore()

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

  const lighting = computeLighting(store.hour)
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
      else if (s.settingsOpen) setShowroomState({ settingsOpen: false })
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
    setShowroomState({
      tourActive: true,
      tourPaused: false,
      tourIndex: 0,
      panelOpen: false,
      unitsOpen: false,
      settingsOpen: false,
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

  const jumpToViewpoint = (preset: ViewpointPreset) => {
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
        viewpoint: { preset, nonce: (prev.viewpoint?.nonce ?? 0) + 1 },
      }
    })
  }

  const handleSelectBuilding = (id: string) => {
    setShowroomState((prev) => ({
      tourActive: false,
      selectedBuildingId: id,
      navMode: prev.navMode === 'aerial' ? 'inspect' : prev.navMode,
    }))
  }

  const handleSelectUnit = (unit: UnitConfig | null) => {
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
  }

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
        navMode={store.navMode}
        tourCount={project.tour.length}
        tourActive={store.tourActive}
        unitCount={project.units.length}
        unitsOpen={store.unitsOpen}
        panelOpen={store.panelOpen}
        settingsOpen={store.settingsOpen}
        onSelectMode={(navMode) => setShowroomState({ navMode })}
        onToggleTour={() =>
          store.tourActive
            ? setShowroomState({ tourActive: false })
            : startTour()
        }
        onToggleUnits={() =>
          setShowroomState((prev) => ({
            unitsOpen: !prev.unitsOpen,
            panelOpen: false,
            settingsOpen: false,
          }))
        }
        onTogglePanel={() =>
          setShowroomState((prev) => ({
            panelOpen: !prev.panelOpen,
            unitsOpen: false,
            settingsOpen: false,
          }))
        }
        onToggleSettings={() =>
          setShowroomState((prev) => ({ settingsOpen: !prev.settingsOpen }))
        }
      />

      <section className="viewer">
        <DevelopmentScene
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
          viewpoint={store.viewpoint}
          selectedBuildingId={store.selectedBuildingId}
          mouseSensitivity={store.mouseSensitivity}
          prefersReducedMotion={store.prefersReducedMotion}
          qualityPref={store.qualityPref}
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

        {store.navMode === 'first-person' && (
          <div className="crosshair" aria-hidden="true" />
        )}

        {isWalkMode && <VirtualJoystick walkInputRef={walkInputRef} />}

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
            hour={store.hour}
            lighting={lighting}
            navMode={store.navMode}
            isWalkMode={isWalkMode}
            pointerLocked={store.pointerLocked}
            mouseSensitivity={store.mouseSensitivity}
            buildings={layout.buildings}
            selectedBuildingId={store.selectedBuildingId}
            layers={store.layers}
            onChangeHour={(hour) => setShowroomState({ hour })}
            onJumpViewpoint={jumpToViewpoint}
            onSelectBuilding={(selectedBuildingId) =>
              setShowroomState({ selectedBuildingId })
            }
            onChangeSensitivity={(mouseSensitivity) =>
              setShowroomState({ mouseSensitivity })
            }
            onToggleLayer={toggleLayer}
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

        {store.settingsOpen && (
          <SettingsMenu
            qualityPref={store.qualityPref}
            activeTier={activeTier}
            prefersReducedMotion={store.prefersReducedMotion}
            onChangeQuality={(qualityPref) => setShowroomState({ qualityPref })}
            onToggleReducedMotion={() =>
              setShowroomState((prev) => ({
                prefersReducedMotion: !prev.prefersReducedMotion,
              }))
            }
            onClose={() => setShowroomState({ settingsOpen: false })}
          />
        )}

        {store.showSplash && (
          <Splash
            project={project}
            onStartTour={() => {
              setShowroomState({ showSplash: false })
              startTour()
            }}
            onExploreFreely={() => setShowroomState({ showSplash: false })}
          />
        )}

        {!store.tourActive && (
          <div className="bottom-note">
            {store.navMode === 'aerial'
              ? 'Aerial mode · Drag to orbit · Scroll to zoom · Click any building to inspect'
              : store.navMode === 'inspect'
                ? 'Inspect mode · Examine facades, balconies, and rooftop arrays'
                : store.pointerLocked
                  ? 'Mouse locked · Esc to release · WASD move · Shift run · Space jump'
                  : 'Free-roam · Click for pointer lock or drag to look · WASD / Joystick to move'}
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
    </main>
  )
}
