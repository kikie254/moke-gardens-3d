import { useRef, useState } from 'react'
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
} from 'lucide-react'
import DevelopmentScene, { SceneLayers } from './scene/DevelopmentScene'
import { computeLighting } from './scene/LightingAndSky'
import { useProject } from './config/ProjectContext'
import {
  NavMode,
  ViewpointPreset,
  ViewpointRequest,
  WalkInput,
} from './scene/CameraController'
import VirtualJoystick from './ui/VirtualJoystick'

const TIME_PRESETS = [
  { label: 'Early Morning', hour: 6.25, icon: Sunrise },
  { label: 'Midday', hour: 12.5, icon: Sun },
  { label: 'Golden Hour', hour: 17.25, icon: Sun },
  { label: 'Sunset', hour: 18.4, icon: Sunset },
  { label: 'Night', hour: 21.5, icon: Moon },
] as const

function formatHour(hour: number): string {
  const h = Math.floor(hour)
  const m = Math.round((hour - h) * 60)
  return `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}`
}

export default function App() {
  const { project, layout } = useProject()
  const firstExplorableBlock = layout.buildings.find((b) => b.hasExplorableInterior)
  const defaultBuildingId =
    firstExplorableBlock?.id ?? layout.buildings[0]?.id ?? ''

  const [hour, setHour] = useState(project.defaultHour)
  const [navMode, setNavMode] = useState<NavMode>('aerial')
  const [selectedBuildingId, setSelectedBuildingId] = useState(defaultBuildingId)
  const [mouseSensitivity, setMouseSensitivity] = useState(1.0)
  const [panelOpen, setPanelOpen] = useState(true)
  const [viewpoint, setViewpoint] = useState<ViewpointRequest | null>(null)
  const [zoneLabel, setZoneLabel] = useState(`${project.name} Grounds`)
  const [pointerLocked, setPointerLocked] = useState(false)
  const [layers, setLayers] = useState<SceneLayers>({
    buildings: true,
    landscape: true,
    vehicles: true,
    roads: true,
    pedestrians: true,
  })

  const walkInputRef = useRef<WalkInput>({
    moveX: 0,
    moveZ: 0,
    sprint: false,
    jump: false,
  })

  const lighting = computeLighting(hour)
  const isNight = lighting.phaseLabel === 'NIGHT'
  const isWalkMode = navMode === 'first-person' || navMode === 'third-person'

  const toggleLayer = (key: keyof SceneLayers) =>
    setLayers((prev) => ({ ...prev, [key]: !prev[key] }))

  const jumpToViewpoint = (preset: ViewpointPreset) => {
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
    setSelectedBuildingId(id)
    if (navMode === 'aerial') {
      setNavMode('inspect')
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

          <button
            type="button"
            className="panel-toggle"
            onClick={() => setPanelOpen((v) => !v)}
            aria-label={panelOpen ? 'Hide scene controls' : 'Show scene controls'}
          >
            {panelOpen ? <X size={15} /> : <SlidersHorizontal size={15} />}
            <span>{panelOpen ? 'Hide' : 'Controls'}</span>
          </button>
        </div>
      </header>

      <section className="viewer">
        <DevelopmentScene
          layout={layout}
          hour={hour}
          layers={layers}
          navMode={navMode}
          viewpoint={viewpoint}
          selectedBuildingId={selectedBuildingId}
          mouseSensitivity={mouseSensitivity}
          walkInputRef={walkInputRef}
          onSelectBuilding={handleSelectBuilding}
          onZoneChange={setZoneLabel}
          onPointerLockChange={setPointerLocked}
        />

        <div className="scene-title">
          <small>{project.tagline.toUpperCase()}</small>
          <h1>{project.name}</h1>
          <p>{summarySubtitle}</p>
          {isWalkMode && (
            <div className="zone-pill">
              <MapPin size={12} />
              <span>{zoneLabel}</span>
            </div>
          )}
        </div>

        {navMode === 'first-person' && (
          <div className="crosshair" aria-hidden="true" />
        )}

        {isWalkMode && <VirtualJoystick walkInputRef={walkInputRef} />}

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

        <div className="bottom-note">
          {navMode === 'aerial'
            ? 'AERIAL MODE · DRAG TO ORBIT · SCROLL TO ZOOM · CLICK BUILDING TO INSPECT'
            : navMode === 'inspect'
              ? 'INSPECT MODE · SELECT ANY BLOCK TO EXAMINE FACADES, BALCONIES & ROOFTOP'
              : pointerLocked
                ? 'MOUSE LOCKED · ESC TO RELEASE · WASD MOVE · SHIFT RUN · SPACE JUMP'
                : 'FREE-ROAM · CLICK FOR POINTER LOCK OR DRAG VIEW · WASD / JOYSTICK MOVE · WALK INSIDE LOBBY 02 & 05'}
        </div>
      </section>

      <footer>{footerLine}</footer>
    </main>
  )
}
