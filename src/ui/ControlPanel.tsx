import {
  Building2,
  CarFront,
  Compass,
  DoorOpen,
  Eye,
  Footprints,
  Moon,
  Route,
  Sun,
  Sunrise,
  Sunset,
  Trees,
  X,
} from 'lucide-react'
import { NavMode, ViewpointPreset } from '../scene/CameraController'
import { SceneLayers } from '../scene/DevelopmentScene'
import { BuildingSpec } from '../scene/estateLayout'
import { LightingState } from '../scene/LightingAndSky'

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

function formatHour(hour: number): string {
  const h = Math.floor(hour)
  const m = Math.round((hour - h) * 60)
  return `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}`
}

interface ControlPanelProps {
  hour: number
  lighting: LightingState
  navMode: NavMode
  isWalkMode: boolean
  pointerLocked: boolean
  mouseSensitivity: number
  buildings: BuildingSpec[]
  selectedBuildingId: string
  layers: SceneLayers
  onChangeHour: (hour: number) => void
  onJumpViewpoint: (preset: ViewpointPreset) => void
  onSelectBuilding: (id: string) => void
  onChangeSensitivity: (value: number) => void
  onToggleLayer: (key: keyof SceneLayers) => void
  onClose?: () => void
}

export default function ControlPanel({
  hour,
  lighting,
  navMode,
  isWalkMode,
  pointerLocked,
  mouseSensitivity,
  buildings,
  selectedBuildingId,
  layers,
  onChangeHour,
  onJumpViewpoint,
  onSelectBuilding,
  onChangeSensitivity,
  onToggleLayer,
  onClose,
}: ControlPanelProps) {
  const isNight = lighting.phaseLabel === 'NIGHT'
  const hasExplorable = buildings.some((b) => b.hasExplorableInterior)

  return (
    <aside className="control-panel" aria-label="Scene controls">
      <div className="sheet-handle" aria-hidden="true" />
      <div className="panel-head">
        <div>
          <span className="eyebrow">Environment lighting</span>
          <h2>Time of day</h2>
        </div>
        {onClose && (
          <button
            type="button"
            className="icon-btn"
            onClick={onClose}
            aria-label="Close scene controls"
          >
            <X size={16} />
          </button>
        )}
      </div>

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

      <span className="eyebrow">Explore locations</span>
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
        {hasExplorable && (
          <>
            <button
              type="button"
              onClick={() => onJumpViewpoint('jacaranda-lobby')}
            >
              <DoorOpen size={13} />
              <span>Lobby 02</span>
            </button>
            <button type="button" onClick={() => onJumpViewpoint('unit-101')}>
              <Building2 size={13} />
              <span>Unit 101</span>
            </button>
            <button type="button" onClick={() => onJumpViewpoint('balcony')}>
              <Eye size={13} />
              <span>Balcony</span>
            </button>
          </>
        )}
      </div>

      {navMode === 'inspect' && (
        <>
          <hr />
          <span className="eyebrow">Architectural inspection</span>
          <div className="building-list">
            {buildings.map((b) => (
              <button
                key={b.id}
                type="button"
                className={selectedBuildingId === b.id ? 'active' : ''}
                onClick={() => onSelectBuilding(b.id)}
              >
                <span>
                  {b.blockNumber} · {b.name}
                </span>
                {b.hasExplorableInterior && <em>Open</em>}
              </button>
            ))}
          </div>
        </>
      )}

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

      <span className="eyebrow">Visible elements</span>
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

      <p className="hint">
        {navMode === 'aerial' || navMode === 'inspect'
          ? 'Drag to orbit · Scroll to zoom · Right-drag to pan · Click a building to inspect'
          : pointerLocked
            ? 'Pointer locked · Esc to release · WASD to walk · Shift run · Space jump'
            : 'Click view for Pointer Lock or drag to look · WASD / Joystick to move · Shift run · Space jump'}
      </p>
    </aside>
  )
}
