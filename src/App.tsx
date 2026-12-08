import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import {
  Sun,
  Moon,
  Sunset,
  Sunrise,
  Building2,
  Trees,
  CarFront,
  Route,
  Footprints,
  Orbit,
  Compass,
  SlidersHorizontal,
  X,
  User,
  Eye,
  DoorOpen,
  MapPin,
  Home,
  Play,
  Settings,
} from 'lucide-react'
import DevelopmentScene, { SceneLayers } from './scene/DevelopmentScene'
import { computeLighting } from './scene/LightingAndSky'
import {
  QualityPreference,
  QualityTier,
  detectInitialQualityTier,
  getQualityProfile,
} from './scene/quality'
import { useProject } from './config/ProjectContext'
import { UnitConfig } from './config/schema'
import {
  NavMode,
  ViewpointPreset,
  ViewpointRequest,
  WalkInput,
} from './scene/CameraController'
import { track } from './services/analytics'
import { buildHashState, parseHashState } from './utils/deepLinks'
import VirtualJoystick from './ui/VirtualJoystick'
import UnitPanel from './ui/UnitPanel'
import LeadForm from './ui/LeadForm'
import TourOverlay from './ui/TourOverlay'
import Splash from './ui/Splash'
import SettingsMenu from './ui/SettingsMenu'

const TIME_PRESETS = [
  { label: 'Early Morning', hour: 6.25, icon: Sunrise },
  { label: 'Midday', hour: 12.5, icon: Sun },
  { label: 'Golden Hour', hour: 17.25, icon: Sun },
  { label: 'Sunset', hour: 18.4, icon: Sunset },
  { label: 'Night', hour: 21.5, icon: Moon },
] as const

const VALID_VIEW_PRESETS = new Set<ViewpointPreset>([
  'aerial',
  'courtyard',
  'entrance',
  'jacaranda-lobby',
  'unit-101',
  'balcony',
])

function formatHour(hour: number): string {
  const h = Math.floor(hour)
  const m = Math.round((hour - h) * 60)
  return `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}`
}

export default function App() {
  const { project, layout } = useProject()
  const initialHash = useMemo(
    () =>
      typeof window !== 'undefined'
        ? parseHashState(window.location.hash)
        : {},
    [],
  )

  const initialUnit = useMemo(
    () =>
      initialHash.unitId
        ? project.units.find((u) => u.id === initialHash.unitId) ?? null
        : null,
    [initialHash.unitId, project.units],
  )

  const firstExplorableBlock = layout.buildings.find((b) => b.hasExplorableInterior)
  const defaultBuildingId =
    initialUnit?.blockId ??
    firstExplorableBlock?.id ??
    layout.buildings[0]?.id ??
    ''

  const [hour, setHour] = useState(initialHash.time ?? project.defaultHour)
  const [navMode, setNavMode] = useState<NavMode>('aerial')
  const [selectedBuildingId, setSelectedBuildingId] = useState(defaultBuildingId)
  const [selectedUnitId, setSelectedUnitId] = useState<string | null>(
    initialUnit?.id ?? null,
  )
  const [showStatusOverlay, setShowStatusOverlay] = useState(false)
  const [mouseSensitivity, setMouseSensitivity] = useState(1.0)
  const [panelOpen, setPanelOpen] = useState(false)
  const [unitsOpen, setUnitsOpen] = useState(Boolean(initialUnit))
  const [activePreset, setActivePreset] = useState<string | undefined>(
    initialHash.view,
  )
  const [viewpoint, setViewpoint] = useState<ViewpointRequest | null>(() => {
    if (initialUnit) {
      return {
        customTarget: {
          position: initialUnit.viewpoint.position,
          target: initialUnit.viewpoint.target,
        },
        nonce: 1,
      }
    }
    if (
      initialHash.view &&
      VALID_VIEW_PRESETS.has(initialHash.view as ViewpointPreset)
    ) {
      return { preset: initialHash.view as ViewpointPreset, nonce: 1 }
    }
    return null
  })

  const [zoneLabel, setZoneLabel] = useState(`${project.name} Grounds`)
  const [pointerLocked, setPointerLocked] = useState(false)
  const [layers, setLayers] = useState<SceneLayers>({
    buildings: true,
    landscape: true,
    vehicles: true,
    roads: true,
    pedestrians: true,
  })

  // Guided tour state
  const [tourActive, setTourActive] = useState(false)
  const [tourIndex, setTourIndex] = useState(0)
  const [tourPaused, setTourPaused] = useState(false)

  // Enquiry / Reservation modal state
  const [enquiryModal, setEnquiryModal] = useState<{
    unit: UnitConfig | null
    mode: 'enquiry' | 'reserve'
  } | null>(null)

  // Phase 4: Branded splash, quality tiering & reduced-motion
  const [showSplash, setShowSplash] = useState(!initialHash.unitId)
  const [settingsOpen, setSettingsOpen] = useState(false)
  const [qualityPref, setQualityPref] = useState<QualityPreference>('auto')
  const [autoTier, setAutoTier] = useState<QualityTier>(() => detectInitialQualityTier())
  const [prefersReducedMotion, setPrefersReducedMotion] = useState(() =>
    typeof window !== 'undefined' &&
    window.matchMedia?.('(prefers-reduced-motion: reduce)').matches,
  )

  const activeTier = qualityPref === 'auto' ? autoTier : qualityPref
  const qualityProfile = useMemo(
    () => getQualityProfile(activeTier, prefersReducedMotion),
    [activeTier, prefersReducedMotion],
  )

  const walkInputRef = useRef<WalkInput>({
    moveX: 0,
    moveZ: 0,
    sprint: false,
    jump: false,
  })

  const lighting = computeLighting(hour)
  const isNight = lighting.phaseLabel === 'NIGHT'
  const isWalkMode = navMode === 'first-person' || navMode === 'third-person'

  // Sync deep-link state to URL hash
  useEffect(() => {
    if (typeof window === 'undefined') return
    const nextHash = buildHashState({
      unitId: selectedUnitId ?? undefined,
      view: activePreset,
      time: hour,
    })
    if (window.location.hash !== nextHash) {
      window.history.replaceState(null, '', nextHash || window.location.pathname + window.location.search)
    }
  }, [selectedUnitId, activePreset, hour])

  const applyTourStop = useCallback(
    (idx: number) => {
      const stop = project.tour[idx]
      if (!stop) return
      setNavMode('aerial')
      setSelectedUnitId(null)
      if (stop.blockId) setSelectedBuildingId(stop.blockId)
      if (typeof stop.hour === 'number') setHour(stop.hour)
      setViewpoint((prev) => ({
        customTarget: {
          position: stop.position,
          target: stop.target,
        },
        nonce: (prev?.nonce ?? 0) + 1,
      }))
    },
    [project.tour],
  )

  const startTour = useCallback(() => {
    if (project.tour.length === 0) return
    setTourActive(true)
    setTourPaused(false)
    setTourIndex(0)
    setPanelOpen(false)
    setUnitsOpen(false)
    applyTourStop(0)
    track('tour_started', { projectId: project.id })
  }, [applyTourStop, project.id, project.tour.length])

  useEffect(() => {
    if (!tourActive || tourPaused || project.tour.length === 0) return
    const currentStop = project.tour[tourIndex]
    const ms = Math.max(2000, (currentStop?.duration ?? 5) * 1000)
    const timer = window.setTimeout(() => {
      const nextIdx = (tourIndex + 1) % project.tour.length
      setTourIndex(nextIdx)
      applyTourStop(nextIdx)
    }, ms)
    return () => window.clearTimeout(timer)
  }, [tourActive, tourPaused, tourIndex, project.tour, applyTourStop])

  const toggleLayer = (key: keyof SceneLayers) =>
    setLayers((prev) => ({ ...prev, [key]: !prev[key] }))

  const jumpToViewpoint = (preset: ViewpointPreset) => {
    setTourActive(false)
    setActivePreset(preset)
    if (
      preset === 'jacaranda-lobby' ||
      preset === 'unit-101' ||
      preset === 'balcony'
    ) {
      if (!isWalkMode) setNavMode('first-person')
    } else if (!isWalkMode && navMode !== 'aerial') {
      setNavMode('aerial')
    }
    setViewpoint((prev) => ({ preset, nonce: (prev?.nonce ?? 0) + 1 }))
  }

  const handleSelectBuilding = (id: string) => {
    setTourActive(false)
    setSelectedBuildingId(id)
    if (navMode === 'aerial') {
      setNavMode('inspect')
    }
  }

  const handleSelectUnit = (unit: UnitConfig | null) => {
    setTourActive(false)
    if (!unit) {
      setSelectedUnitId(null)
      return
    }
    setSelectedUnitId(unit.id)
    setSelectedBuildingId(unit.blockId)
    setActivePreset(unit.viewpoint.preset)
    setNavMode('aerial')
    setViewpoint((prev) => ({
      customTarget: {
        position: unit.viewpoint.position,
        target: unit.viewpoint.target,
      },
      nonce: (prev?.nonce ?? 0) + 1,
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
    `${project.blocks.length} Residential Blocks · ${project.units.length} Featured Units`
  const footerLine =
    project.footerText ??
    `${project.name} · Interactive 3D Real-Estate Showroom`

  return (
    <main className="app-shell">
      <header className="topbar">
        <div className="brand">
          <b>{shortMark}</b>
          <div>
            <strong>{project.name.toUpperCase()}</strong>
            <span>{project.tagline.toUpperCase()}</span>
          </div>
        </div>

        <div className="topbar-actions">
          <div className="mode-switch" role="group" aria-label="Camera mode">
            <button
              type="button"
              className={navMode === 'aerial' ? 'active' : ''}
              onClick={() => setNavMode('aerial')}
            >
              <Orbit size={14} />
              <span>Aerial</span>
            </button>
            <button
              type="button"
              className={navMode === 'first-person' ? 'active' : ''}
              onClick={() => setNavMode('first-person')}
            >
              <Footprints size={14} />
              <span>First-Person</span>
            </button>
            <button
              type="button"
              className={navMode === 'third-person' ? 'active' : ''}
              onClick={() => setNavMode('third-person')}
            >
              <User size={14} />
              <span>Third-Person</span>
            </button>
            <button
              type="button"
              className={navMode === 'inspect' ? 'active' : ''}
              onClick={() => setNavMode('inspect')}
            >
              <Eye size={14} />
              <span>Inspect</span>
            </button>
          </div>

          {project.tour.length > 0 && (
            <button
              type="button"
              className={`panel-toggle ${tourActive ? 'active' : ''}`}
              onClick={() => (tourActive ? setTourActive(false) : startTour())}
              aria-pressed={tourActive}
            >
              <Play size={14} />
              <span>{tourActive ? 'Stop tour' : 'Tour'}</span>
            </button>
          )}

          <button
            type="button"
            className={`panel-toggle ${unitsOpen ? 'active' : ''}`}
            onClick={() => {
              setUnitsOpen((v) => !v)
              setPanelOpen(false)
            }}
            aria-expanded={unitsOpen}
          >
            <Home size={15} />
            <span>Units ({project.units.length})</span>
          </button>

          <button
            type="button"
            className={`panel-toggle ${panelOpen ? 'active' : ''}`}
            onClick={() => {
              setPanelOpen((v) => !v)
              setUnitsOpen(false)
              setSettingsOpen(false)
            }}
            aria-label={panelOpen ? 'Hide scene controls' : 'Show scene controls'}
          >
            {panelOpen ? <X size={15} /> : <SlidersHorizontal size={15} />}
            <span>{panelOpen ? 'Hide' : 'Controls'}</span>
          </button>

          <button
            type="button"
            className={`panel-toggle ${settingsOpen ? 'active' : ''}`}
            onClick={() => {
              setSettingsOpen((v) => !v)
            }}
            aria-label="Graphics and motion settings"
            aria-expanded={settingsOpen}
          >
            <Settings size={15} />
          </button>
        </div>
      </header>

      <section className="viewer">
        <DevelopmentScene
          layout={layout}
          projectName={project.name}
          logoUrl={project.brand.logoUrl}
          posterUrl={project.brand.posterUrl}
          contact={project.contact}
          units={project.units}
          showStatusOverlay={showStatusOverlay}
          selectedUnitId={selectedUnitId}
          hour={hour}
          layers={layers}
          navMode={navMode}
          viewpoint={viewpoint}
          selectedBuildingId={selectedBuildingId}
          mouseSensitivity={mouseSensitivity}
          prefersReducedMotion={prefersReducedMotion}
          qualityPref={qualityPref}
          qualityProfile={qualityProfile}
          onAutoTierChange={setAutoTier}
          walkInputRef={walkInputRef}
          onSelectBuilding={handleSelectBuilding}
          onSelectUnit={(unit) => {
            setUnitsOpen(true)
            setPanelOpen(false)
            handleSelectUnit(unit)
          }}
          onZoneChange={setZoneLabel}
          onPointerLockChange={setPointerLocked}
        />

        <div className="scene-title">
          <small>{project.tagline.toUpperCase()}</small>
          <h1>{project.name}</h1>
          <p>{summarySubtitle}</p>
          {isWalkMode && (
            <div className="zone-pill" aria-live="polite">
              <MapPin size={12} />
              <span>{zoneLabel}</span>
            </div>
          )}
        </div>

        {navMode === 'first-person' && (
          <div className="crosshair" aria-hidden="true" />
        )}

        {isWalkMode && <VirtualJoystick walkInputRef={walkInputRef} />}

        {unitsOpen && (
          <UnitPanel
            projectId={project.id}
            projectName={project.name}
            currency={project.currency}
            locale={project.locale}
            whatsapp={project.contact.whatsapp}
            blocks={project.blocks}
            units={project.units}
            selectedUnitId={selectedUnitId}
            showStatusOverlay={showStatusOverlay}
            onToggleStatusOverlay={() => setShowStatusOverlay((v) => !v)}
            onSelectUnit={handleSelectUnit}
            onOpenEnquiry={(unit, mode) => setEnquiryModal({ unit, mode })}
            onCopyLink={handleCopyLink}
            onClose={() => setUnitsOpen(false)}
          />
        )}

        {panelOpen && (
          <aside className="control-panel">
            <small>ENVIRONMENT LIGHTING</small>
            <h2>Time of Day</h2>

            <div className="time-row">
              {isNight ? (
                <Moon size={16} />
              ) : lighting.phaseLabel === 'SUNSET' ||
                lighting.phaseLabel === 'GOLDEN HOUR' ? (
                <Sunset size={16} />
              ) : (
                <Sun size={16} />
              )}
              <b>
                {formatHour(hour)} — {lighting.phaseLabel}
              </b>
            </div>

            <input
              aria-label="Time of day"
              type="range"
              min="0"
              max="23.5"
              step="0.25"
              value={hour}
              onChange={(e) => setHour(Number(e.target.value))}
            />

            <div className="presets">
              {TIME_PRESETS.map(({ label, hour: presetHour, icon: Icon }) => {
                const active = Math.abs(hour - presetHour) < 0.35
                return (
                  <button
                    key={label}
                    type="button"
                    className={active ? 'active' : ''}
                    onClick={() => setHour(presetHour)}
                  >
                    <Icon size={12} />
                    <span>{label}</span>
                  </button>
                )
              })}
            </div>

            <hr />

            <small>EXPLORE LOCATIONS</small>
            <div className="viewpoints">
              <button type="button" onClick={() => jumpToViewpoint('aerial')}>
                <Compass size={13} />
                <span>Aerial</span>
              </button>
              <button type="button" onClick={() => jumpToViewpoint('courtyard')}>
                <Trees size={13} />
                <span>Courtyard</span>
              </button>
              <button type="button" onClick={() => jumpToViewpoint('entrance')}>
                <Building2 size={13} />
                <span>Gatehouse</span>
              </button>
              <button
                type="button"
                onClick={() => jumpToViewpoint('jacaranda-lobby')}
              >
                <DoorOpen size={13} />
                <span>Lobby 02</span>
              </button>
              <button type="button" onClick={() => jumpToViewpoint('unit-101')}>
                <Building2 size={13} />
                <span>Unit 101</span>
              </button>
              <button type="button" onClick={() => jumpToViewpoint('balcony')}>
                <Eye size={13} />
                <span>Balcony</span>
              </button>
            </div>

            {navMode === 'inspect' && (
              <>
                <hr />
                <small>ARCHITECTURAL INSPECTION</small>
                <div className="building-list">
                  {layout.buildings.map((b) => (
                    <button
                      key={b.id}
                      type="button"
                      className={
                        selectedBuildingId === b.id ? 'active' : ''
                      }
                      onClick={() => setSelectedBuildingId(b.id)}
                    >
                      <span>
                        {b.blockNumber} · {b.name}
                      </span>
                      {b.hasExplorableInterior && <em>OPEN</em>}
                    </button>
                  ))}
                </div>
              </>
            )}

            {isWalkMode && (
              <>
                <hr />
                <div className="sens-row">
                  <small>LOOK SENSITIVITY</small>
                  <span>{mouseSensitivity.toFixed(1)}x</span>
                </div>
                <input
                  aria-label="Mouse sensitivity"
                  type="range"
                  min="0.4"
                  max="2.2"
                  step="0.1"
                  value={mouseSensitivity}
                  onChange={(e) => setMouseSensitivity(Number(e.target.value))}
                />
              </>
            )}

            <hr />

            <small>VISIBLE ELEMENTS</small>
            {(
              [
                ['buildings', 'Buildings & interiors', Building2],
                ['landscape', 'Landscape & trees', Trees],
                ['vehicles', 'Vehicles & parking', CarFront],
                ['roads', 'Roads & crosswalks', Route],
                ['pedestrians', 'Pedestrians', Footprints],
              ] as const
            ).map(([key, label, Icon]) => (
              <button
                type="button"
                className="layer"
                key={key}
                onClick={() => toggleLayer(key)}
              >
                <Icon size={15} />
                {label}
                <span className={layers[key] ? 'on' : 'off'}>
                  {layers[key] ? 'ON' : 'OFF'}
                </span>
              </button>
            ))}

            <p className="hint">
              {navMode === 'aerial' || navMode === 'inspect'
                ? 'Drag to orbit · Scroll to zoom · Right-drag to pan · Click a building to inspect'
                : pointerLocked
                  ? 'Pointer locked · Esc to release · WASD to walk · Shift run · Space jump'
                  : 'Click view for Pointer Lock or drag to look · WASD / Joystick to move · Shift run · Space jump'}
            </p>
          </aside>
        )}

        {tourActive && (
          <TourOverlay
            stops={project.tour}
            currentIndex={tourIndex}
            paused={tourPaused}
            onTogglePause={() => setTourPaused((v) => !v)}
            onPrev={() => {
              const prevIdx =
                (tourIndex - 1 + project.tour.length) % project.tour.length
              setTourIndex(prevIdx)
              applyTourStop(prevIdx)
            }}
            onNext={() => {
              const nextIdx = (tourIndex + 1) % project.tour.length
              setTourIndex(nextIdx)
              applyTourStop(nextIdx)
            }}
            onExit={() => setTourActive(false)}
          />
        )}

        {settingsOpen && (
          <SettingsMenu
            qualityPref={qualityPref}
            activeTier={activeTier}
            prefersReducedMotion={prefersReducedMotion}
            onChangeQuality={setQualityPref}
            onToggleReducedMotion={() => setPrefersReducedMotion((v) => !v)}
            onClose={() => setSettingsOpen(false)}
          />
        )}

        {showSplash && (
          <Splash
            project={project}
            onStartTour={() => {
              setShowSplash(false)
              startTour()
            }}
            onExploreFreely={() => setShowSplash(false)}
          />
        )}

        {!tourActive && (
          <div className="bottom-note">
            {navMode === 'aerial'
              ? 'AERIAL MODE · DRAG TO ORBIT · SCROLL TO ZOOM · CLICK BUILDING TO INSPECT'
              : navMode === 'inspect'
                ? 'INSPECT MODE · SELECT ANY BLOCK TO EXAMINE FACADES, BALCONIES & ROOFTOP'
                : pointerLocked
                  ? 'MOUSE LOCKED · ESC TO RELEASE · WASD MOVE · SHIFT RUN · SPACE JUMP'
                  : 'FREE-ROAM · CLICK FOR POINTER LOCK OR DRAG VIEW · WASD / JOYSTICK MOVE · WALK INSIDE LOBBY 02 & 05'}
          </div>
        )}
      </section>

      {enquiryModal && (
        <LeadForm
          projectId={project.id}
          projectName={project.name}
          currency={project.currency}
          locale={project.locale}
          contactEmail={project.contact.email}
          whatsapp={project.contact.whatsapp}
          unit={enquiryModal.unit}
          initialMode={enquiryModal.mode}
          onClose={() => setEnquiryModal(null)}
        />
      )}

      <footer>{footerLine}</footer>
    </main>
  )
}
