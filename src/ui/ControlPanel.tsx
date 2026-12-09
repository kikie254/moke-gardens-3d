import {
  Building2,
  CarFront,
  Compass,
  DoorOpen,
  Eye,
  Footprints,
  Home,
  Moon,
  Orbit,
  Play,
  RotateCcw,
  Route,
  Sun,
  Sunrise,
  Sunset,
  Trees,
  User,
  X,
} from 'lucide-react'
import { InteriorSpot, NavMode, ViewpointPreset } from '../scene/CameraController'
import { SceneLayers } from '../scene/DevelopmentScene'
import { BuildingSpec } from '../scene/estateLayout'
import { LightingState } from '../scene/LightingAndSky'
import { QualityPreference, QualityTier } from '../scene/quality'
import { NavSection } from '../state/showroomStore'

const TIME_PRESETS = [
  { label: 'Early morning', hour: 6.25, icon: Sunrise },
  { label: 'Midday', hour: 12.5, icon: Sun },
  { label: 'Golden hour', hour: 17.25, icon: Sun },
  { label: 'Sunset', hour: 18.4, icon: Sunset },
  { label: 'Night', hour: 21.5, icon: Moon },
] as const

const PHASE_LABELS: Record<LightingState['phaseLabel'], string> = {
  NIGHT: 'Night',
  'EARLY MORNING': 'Early morning',
  MIDDAY: 'Midday',
  'GOLDEN HOUR': 'Golden hour',
  SUNSET: 'Sunset',
}

const QUALITY_OPTIONS: Array<{ value: QualityPreference; label: string }> = [
  { value: 'auto', label: 'Auto' },
  { value: 'low', label: 'Low' },
  { value: 'medium', label: 'Medium' },
  { value: 'high', label: 'High' },
]

function formatHour(hour: number): string {
  const h = Math.floor(hour)
  const m = Math.round((hour - h) * 60)
  return `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}`
}

interface ControlPanelProps {
  activeSection: NavSection
  hour: number
  lighting: LightingState
  navMode: NavMode
  isWalkMode: boolean
  pointerLocked: boolean
  mouseSensitivity: number
  buildings: BuildingSpec[]
  selectedBuildingId: string
  layers: SceneLayers
  tourCount: number
  tourActive: boolean
  qualityPref: QualityPreference
  activeTier: QualityTier
  prefersReducedMotion: boolean
  onSelectSection: (section: NavSection) => void
  onSelectMode: (mode: NavMode) => void
  onChangeHour: (hour: number) => void
  onJumpViewpoint: (preset: ViewpointPreset) => void
  onEnterInterior: (buildingId: string, spot: InteriorSpot) => void
  onSelectBuilding: (id: string) => void
  onOpenUnitsForBuilding: (id: string) => void
  onToggleTour: () => void
  onResetView: () => void
  onChangeSensitivity: (value: number) => void
  onToggleLayer: (key: keyof SceneLayers) => void
  onChangeQuality: (pref: QualityPreference) => void
  onToggleReducedMotion: () => void
  onClose?: () => void
}

const SECTION_META: Record<
  Exclude<NavSection, 'overview'>,
  { eyebrow: string; title: string }
> = {
  buildings: { eyebrow: 'Residential blocks', title: 'Buildings' },
  interiors: { eyebrow: 'Walkable show homes', title: 'Explore Interiors' },
  environment: { eyebrow: 'Sky & sunlight', title: 'Environment' },
  settings: { eyebrow: 'Graphics & layers', title: 'Advanced Settings' },
}

export default function ControlPanel({
  activeSection,
  hour,
  lighting,
  navMode,
  isWalkMode,
  pointerLocked,
  mouseSensitivity,
  buildings,
  selectedBuildingId,
  layers,
  tourCount,
  tourActive,
  qualityPref,
  activeTier,
  prefersReducedMotion,
  onSelectMode,
  onChangeHour,
  onJumpViewpoint,
  onEnterInterior,
  onSelectBuilding,
  onOpenUnitsForBuilding,
  onToggleTour,
  onResetView,
  onChangeSensitivity,
  onToggleLayer,
  onChangeQuality,
  onToggleReducedMotion,
  onClose,
}: ControlPanelProps) {
  const isNight = lighting.phaseLabel === 'NIGHT'
  const explorableBuildings = buildings.filter((b) => b.hasExplorableInterior)
  const sectionKey = activeSection === 'overview' ? 'buildings' : activeSection
  const meta = SECTION_META[sectionKey]
  const activeBuilding =
    buildings.find((b) => b.id === selectedBuildingId) ?? buildings[0]

  return (
    <aside className="control-panel" aria-label={meta.title}>
      <div className="sheet-handle" aria-hidden="true" />
      <div className="panel-head">
        <div>
          <span className="eyebrow">{meta.eyebrow}</span>
          <h2>{meta.title}</h2>
        </div>
        {onClose && (
          <button
            type="button"
            className="icon-btn"
            onClick={onClose}
            aria-label={`Close ${meta.title}`}
          >
            <X size={16} />
          </button>
        )}
      </div>

      {sectionKey === 'buildings' && (
        <div className="section-stack">
          <p className="section-intro">
            Select any residential block to inspect its architecture, balconies, and available units.
          </p>

          <div className="building-list" role="list">
            {buildings.map((b) => (
              <button
                key={b.id}
                type="button"
                role="listitem"
                className={selectedBuildingId === b.id && navMode === 'inspect' ? 'active' : ''}
                onClick={() => onSelectBuilding(b.id)}
              >
                <div className="building-item-text">
                  <strong>
                    {b.blockNumber} · {b.name}
                  </strong>
                  <small>
                    {b.floors} floors · {b.subtitle}
                  </small>
                </div>
                {b.hasExplorableInterior && (
                  <em>{b.subtitle.includes('Show Lobby') ? 'Show apartment' : 'Concept walkthrough'}</em>
                )}
              </button>
            ))}
          </div>

          {activeBuilding && (
            <div className="section-actions-row">
              <button
                type="button"
                className="btn-secondary"
                onClick={() => onOpenUnitsForBuilding(activeBuilding.id)}
              >
                <Home size={14} />
                <span>View Units</span>
              </button>
              {activeBuilding.hasExplorableInterior && (
                <button
                  type="button"
                  className="btn-primary"
                  onClick={() => onEnterInterior(activeBuilding.id, 'lobby')}
                >
                  <DoorOpen size={14} />
                  <span>Enter Lobby</span>
                </button>
              )}
            </div>
          )}
        </div>
      )}

      {sectionKey === 'interiors' && (
        <div className="section-stack">
          <p className="section-intro">
            Explore the furnished show-apartment rooms where available, or visit the shared lobby and first-floor concept layout in the other blocks. Concept spaces are illustrative and are not approved apartment plans.
          </p>

          <div className="walk-perspective-row" role="group" aria-label="Walk perspective">
            <button
              type="button"
              className={navMode === 'first-person' ? 'active' : ''}
              onClick={() => onSelectMode('first-person')}
            >
              <Footprints size={14} />
              <span>First-person</span>
            </button>
            <button
              type="button"
              className={navMode === 'third-person' ? 'active' : ''}
              onClick={() => onSelectMode('third-person')}
            >
              <User size={14} />
              <span>Third-person</span>
            </button>
          </div>

          {explorableBuildings.map((b) => (
            <div key={b.id} className="interior-block-card">
              <div className="interior-block-head">
                <strong>
                  Block {b.blockNumber} · {b.name}
                </strong>
                <span>{b.subtitle}</span>
              </div>
              <span className="eyebrow">Jump directly to a space</span>
              <div className="viewpoints two-col" role="group" aria-label={`Walkable spaces in ${b.name}`}>
                {b.subtitle.includes('Show Lobby') ? (
                  <>
                    <button type="button" onClick={() => onEnterInterior(b.id, 'lobby')}>
                      <DoorOpen size={13} />
                      <span>Entrance lobby</span>
                    </button>
                    <button type="button" onClick={() => onEnterInterior(b.id, 'corridor')}>
                      <Route size={13} />
                      <span>1st-floor corridor</span>
                    </button>
                    <button type="button" onClick={() => onEnterInterior(b.id, 'living-room')}>
                      <Home size={13} />
                      <span>Living room</span>
                    </button>
                    <button type="button" onClick={() => onEnterInterior(b.id, 'dining-area')}>
                      <Trees size={13} />
                      <span>Dining area</span>
                    </button>
                    <button type="button" onClick={() => onEnterInterior(b.id, 'kitchen')}>
                      <Building2 size={13} />
                      <span>Kitchen</span>
                    </button>
                    <button type="button" onClick={() => onEnterInterior(b.id, 'bedroom')}>
                      <User size={13} />
                      <span>Bedroom</span>
                    </button>
                    <button type="button" onClick={() => onEnterInterior(b.id, 'bathroom')}>
                      <Eye size={13} />
                      <span>Bathroom</span>
                    </button>
                    <button type="button" onClick={() => onEnterInterior(b.id, 'balcony')}>
                      <Sun size={13} />
                      <span>Balcony</span>
                    </button>
                  </>
                ) : (
                  <>
                    <button type="button" onClick={() => onEnterInterior(b.id, 'lobby')}>
                      <DoorOpen size={13} />
                      <span>Ground-floor lobby</span>
                    </button>
                    <button type="button" onClick={() => onEnterInterior(b.id, 'corridor')}>
                      <Route size={13} />
                      <span>1st-floor concept layout</span>
                    </button>
                  </>
                )}
              </div>
            </div>
          ))}

          <span className="eyebrow">Grounds walk points</span>
          <div className="viewpoints two-col">
            <button type="button" onClick={() => onJumpViewpoint('courtyard')}>
              <Trees size={13} />
              <span>Courtyard Walk</span>
            </button>
            <button type="button" onClick={() => onJumpViewpoint('entrance')}>
              <Building2 size={13} />
              <span>Main Gatehouse</span>
            </button>
          </div>

          <p className="hint">
            {pointerLocked
              ? 'Mouse locked · Esc to release · WASD move · Shift run · Space jump'
              : 'Drag screen to look · Use WASD or on-screen Joystick to walk · Space to jump'}
          </p>
        </div>
      )}

      {sectionKey === 'environment' && (
        <div className="section-stack">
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
              {formatHour(hour)} — {PHASE_LABELS[lighting.phaseLabel]}
            </b>
          </div>

          <input
            aria-label="Time of day"
            type="range"
            min="0"
            max="23.5"
            step="0.25"
            value={hour}
            onChange={(e) => onChangeHour(Number(e.target.value))}
          />

          <div className="presets">
            {TIME_PRESETS.map(({ label, hour: presetHour, icon: Icon }) => {
              const active = Math.abs(hour - presetHour) < 0.35
              return (
                <button
                  key={label}
                  type="button"
                  className={active ? 'active' : ''}
                  onClick={() => onChangeHour(presetHour)}
                >
                  <Icon size={13} />
                  <span>{label}</span>
                </button>
              )
            })}
          </div>

          <hr />

          <span className="eyebrow">Estate viewpoints</span>
          <div className="viewpoints">
            <button type="button" onClick={() => onJumpViewpoint('aerial')}>
              <Compass size={13} />
              <span>Aerial</span>
            </button>
            <button type="button" onClick={() => onJumpViewpoint('courtyard')}>
              <Trees size={13} />
              <span>Courtyard</span>
            </button>
            <button type="button" onClick={() => onJumpViewpoint('entrance')}>
              <Building2 size={13} />
              <span>Gatehouse</span>
            </button>
          </div>

          {tourCount > 0 && (
            <button
              type="button"
              className={`btn-secondary full-width-btn ${tourActive ? 'active' : ''}`}
              onClick={onToggleTour}
            >
              <Play size={14} />
              <span>{tourActive ? 'Stop guided tour' : 'Start guided tour'}</span>
            </button>
          )}
        </div>
      )}

      {sectionKey === 'settings' && (
        <div className="section-stack">
          <span className="eyebrow">Camera mode</span>
          <div className="presets">
            <button
              type="button"
              className={navMode === 'aerial' ? 'active' : ''}
              onClick={() => onSelectMode('aerial')}
            >
              <Orbit size={13} />
              <span>Aerial</span>
            </button>
            <button
              type="button"
              className={navMode === 'inspect' ? 'active' : ''}
              onClick={() => onSelectMode('inspect')}
            >
              <Eye size={13} />
              <span>Inspect</span>
            </button>
            <button
              type="button"
              className={navMode === 'first-person' ? 'active' : ''}
              onClick={() => onSelectMode('first-person')}
            >
              <Footprints size={13} />
              <span>First-person</span>
            </button>
            <button
              type="button"
              className={navMode === 'third-person' ? 'active' : ''}
              onClick={() => onSelectMode('third-person')}
            >
              <User size={13} />
              <span>Third-person</span>
            </button>
            <button type="button" onClick={onResetView}>
              <RotateCcw size={13} />
              <span>Reset View</span>
            </button>
          </div>

          <hr />

          <div className="settings-group">
            <span className="settings-label">
              Graphics quality {qualityPref === 'auto' ? `(Auto: ${activeTier})` : ''}
            </span>
            <div className="quality-pills" role="radiogroup" aria-label="Render quality">
              {QUALITY_OPTIONS.map((opt) => (
                <button
                  key={opt.value}
                  type="button"
                  role="radio"
                  aria-checked={qualityPref === opt.value}
                  className={qualityPref === opt.value ? 'active' : ''}
                  onClick={() => onChangeQuality(opt.value)}
                >
                  {opt.label}
                </button>
              ))}
            </div>
          </div>

          <label className="settings-toggle">
            <span>
              <strong>Reduce motion</strong>
              <small>Disables camera flythroughs and bloom</small>
            </span>
            <input
              type="checkbox"
              checked={prefersReducedMotion}
              onChange={onToggleReducedMotion}
            />
          </label>

          {isWalkMode && (
            <>
              <hr />
              <div className="sens-row">
                <label htmlFor="look-sens-slider" className="eyebrow">
                  Look sensitivity
                </label>
                <span>{mouseSensitivity.toFixed(1)}x</span>
              </div>
              <input
                id="look-sens-slider"
                aria-label="Mouse sensitivity"
                type="range"
                min="0.4"
                max="2.2"
                step="0.1"
                value={mouseSensitivity}
                onChange={(e) => onChangeSensitivity(Number(e.target.value))}
              />
            </>
          )}

          <hr />

          <span className="eyebrow">Scene layers</span>
          <div>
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
                aria-pressed={layers[key]}
                onClick={() => onToggleLayer(key)}
              >
                <Icon size={15} />
                {label}
                <span className={layers[key] ? 'on' : 'off'}>
                  {layers[key] ? 'On' : 'Off'}
                </span>
              </button>
            ))}
          </div>
        </div>
      )}
    </aside>
  )
}
